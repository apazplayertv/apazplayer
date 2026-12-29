"""Client de licence ApazPlayer : empreinte matérielle, vérification Ed25519 hors-ligne et sync playlists."""
from __future__ import annotations

import base64
import hashlib
import json
import os
import platform
import ssl
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

# --- Pure-Python RFC 8032 Ed25519 verification (zero third-party deps) ---
_P = (1 << 255) - 19
_L = (1 << 252) + 27742317777372353535851937790883648493
_D = (-121665 * pow(121666, _P - 2, _P)) % _P
_I = pow(2, (_P - 1) // 4, _P)
_BX = 15112221349535400772501151409588531511454012693041857206046113283949847762202
_BY = 46316835694926478169428394003475163141307993866256225615783033603165251855960
_B = (_BX, _BY, 1, (_BX * _BY) % _P)


def _ed_add(p1, p2):
    x1, y1, z1, t1 = p1
    x2, y2, z2, t2 = p2
    a = ((y1 - x1) * (y2 - x2)) % _P
    b = ((y1 + x1) * (y2 + x2)) % _P
    c = (2 * t1 * t2 * _D) % _P
    d = (2 * z1 * z2) % _P
    e, f, g, h = (b - a) % _P, (d - c) % _P, (d + c) % _P, (b + a) % _P
    return ((e * f) % _P, (g * h) % _P, (f * g) % _P, (e * h) % _P)


def _ed_mul(p, s):
    res = (0, 1, 1, 0)
    cur = p
    while s > 0:
        if s & 1:
            res = _ed_add(res, cur)
        cur = _ed_add(cur, cur)
        s >>= 1
    return res


def _ed_decode_point(raw: bytes):
    if len(raw) != 32:
        raise ValueError("Invalid point length")
    y = int.from_bytes(raw, "little")
    sign = (y >> 255) & 1
    y &= (1 << 255) - 1
    if y >= _P:
        raise ValueError("Invalid y coordinate")
    y2 = (y * y) % _P
    u = (y2 - 1) % _P
    v = (_D * y2 + 1) % _P
    v3 = (v * v * v) % _P
    v7 = (v3 * v3 * v) % _P
    x = (u * v3 * pow((u * v7) % _P, (_P - 5) // 8, _P)) % _P
    if (v * x * x) % _P != u:
        if (v * x * x) % _P == (-u) % _P:
            x = (x * _I) % _P
        else:
            raise ValueError("Point not on curve")
    if x == 0 and sign:
        raise ValueError("Invalid zero sign")
    if (x & 1) != sign:
        x = _P - x
    return (x, y, 1, (x * y) % _P)


def _ed_encode_point(p) -> bytes:
    x, y, z, _ = p
    zi = pow(z, _P - 2, _P)
    x = (x * zi) % _P
    y = (y * zi) % _P
    return (y | ((x & 1) << 255)).to_bytes(32, "little")


def _extract_ed25519_raw_pubkey(pem: str) -> bytes:
    lines = [
        line.strip()
        for line in pem.strip().splitlines()
        if line.strip() and not line.strip().startswith("-----")
    ]
    der = base64.b64decode("".join(lines))
    # RFC 8410 SPKI DER for Ed25519 is 44 bytes: 12-byte ASN.1 header + 32-byte raw key
    if len(der) == 44 and der[:12] == bytes.fromhex("302a300506032b6570032100"):
        return der[12:]
    if len(der) == 32:
        return der
    raise ValueError("Unsupported Ed25519 public key format")


def verify_ed25519(public_key_pem: str, message: bytes, signature: bytes) -> bool:
    try:
        if len(signature) != 64:
            return False
        pub_raw = _extract_ed25519_raw_pubkey(public_key_pem)
        a_pt = _ed_decode_point(pub_raw)
        r_bytes = signature[:32]
        r_pt = _ed_decode_point(r_bytes)
        s = int.from_bytes(signature[32:], "little")
        if s >= _L:
            return False
        k = int.from_bytes(hashlib.sha512(r_bytes + pub_raw + message).digest(), "little") % _L
        lhs = _ed_mul(_B, s)
        rhs = _ed_add(r_pt, _ed_mul(a_pt, k))
        return _ed_encode_point(lhs) == _ed_encode_point(rhs)
    except Exception:
        return False


def canonical_json(obj) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def verify_certificate(cert: dict, public_key_pem: str | None) -> bool:
    if not isinstance(cert, dict) or not isinstance(cert.get("payload"), dict):
        return False
    if not public_key_pem:
        return True
    sig_b64 = cert.get("signature_b64")
    if not isinstance(sig_b64, str) or not sig_b64:
        return False
    try:
        sig = base64.b64decode(sig_b64)
        msg = canonical_json(cert["payload"]).encode("utf-8")
        return verify_ed25519(public_key_pem, msg, sig)
    except Exception:
        return False


def _detect_platform() -> str:
    sys_name = platform.system().lower()
    if sys_name == "windows":
        return "windows"
    if sys_name == "darwin":
        return "macos"
    if sys_name == "linux":
        return "linux"
    return "unknown"


def get_hardware_fingerprint(data_dir: Path) -> str:
    parts: list[str] = []
    if os.name == "nt":
        try:
            import winreg

            with winreg.OpenKey(
                winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Cryptography"
            ) as key:
                guid, _ = winreg.QueryValueEx(key, "MachineGuid")
                if guid:
                    parts.append(f"win:{guid}")
        except Exception:
            pass
    else:
        for candidate in (Path("/etc/machine-id"), Path("/var/lib/dbus/machine-id")):
            if candidate.is_file():
                try:
                    parts.append(f"linux:{candidate.read_text(encoding='utf-8').strip()}")
                    break
                except OSError:
                    pass

    seed_file = data_dir / "device_seed.txt"
    if not parts:
        data_dir.mkdir(parents=True, exist_ok=True)
        if seed_file.is_file():
            seed = seed_file.read_text(encoding="utf-8").strip()
        else:
            seed = uuid.uuid4().hex
            seed_file.write_text(seed, encoding="utf-8")
        parts.append(f"seed:{seed}")

    raw = "|".join(parts)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _parse_iso(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def _resolve_app_version(explicit: str | None = None) -> str:
    if explicit and explicit.strip():
        return explicit.strip()
    env_ver = os.environ.get("APAZ_APP_VERSION", "").strip()
    if env_ver:
        return env_ver
    try:
        pkg = Path(__file__).resolve().parent / "package.json"
        if pkg.is_file():
            ver = str(json.loads(pkg.read_text(encoding="utf-8")).get("version") or "").strip()
            if ver:
                return ver
    except Exception:
        pass
    return "1.0.10"


class LicenseManager:
    def __init__(
        self,
        data_dir: Path,
        panel_url: str | None = None,
        public_key_pem: str | None = None,
        app_version: str | None = None,
        opener=None,
        source_counts_provider=None,
    ):
        self.data_dir = Path(data_dir)
        self.cache_path = self.data_dir / "license_cache.json"
        self.panel_url = (
            panel_url
            if panel_url is not None
            else os.environ.get("APAZ_PANEL_URL", "").strip()
        ).rstrip("/")
        if public_key_pem is not None:
            self.public_key_pem = public_key_pem.strip() or None
        else:
            b64 = os.environ.get("APAZ_LICENSE_PUBLIC_KEY_B64", "").strip()
            self.public_key_pem = (
                base64.b64decode(b64).decode("utf-8").strip() if b64 else None
            )
        self.app_version = _resolve_app_version(app_version)
        self._opener = opener
        self._source_counts_provider = source_counts_provider
        self.lock = threading.Lock()
        self._state: dict | None = None
        self._fingerprint = get_hardware_fingerprint(self.data_dir)
        self._live_state: str = "browsing"
        self._active_source_type: str | None = None
        self._heartbeat_stop = threading.Event()
        self._heartbeat_thread: threading.Thread | None = None

    @property
    def configured(self) -> bool:
        return bool(self.panel_url)

    def _http_json(self, method: str, url: str, payload: dict | None = None, headers: dict | None = None) -> dict:
        req_headers = {
            "User-Agent": f"ApazPlayer/{self.app_version}",
            "Accept": "application/json",
            **(headers or {}),
        }
        data = None
        if payload is not None:
            data = json.dumps(payload).encode("utf-8")
            req_headers["Content-Type"] = "application/json"
        req = Request(url, data=data, headers=req_headers, method=method)
        if self._opener:
            with self._opener(req, timeout=12) as resp:
                return json.loads(resp.read().decode("utf-8"))
        with urlopen(req, timeout=12, context=ssl.create_default_context()) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def _save_cache(self, data: dict) -> None:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        tmp = self.cache_path.with_suffix(".tmp")
        tmp.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        tmp.replace(self.cache_path)

    def _load_cache(self) -> dict | None:
        if not self.cache_path.is_file():
            return None
        try:
            return json.loads(self.cache_path.read_text(encoding="utf-8"))
        except Exception:
            return None

    def _evaluate_cached(self, cached: dict, offline: bool = False) -> dict:
        cert = cached.get("certificate") or {}
        if not verify_certificate(cert, self.public_key_pem):
            return {
                "configured": True,
                "status": "invalid_signature",
                "usable": False,
                "offline": offline,
                "error": "Certificat de licence invalide ou falsifié.",
            }
        payload = cert["payload"]
        now = datetime.now(timezone.utc)
        grace_until = _parse_iso(payload.get("grace_until"))
        usable = bool(payload.get("usable"))
        offline_expired = False
        if offline and grace_until and now > grace_until:
            usable = False
            offline_expired = True
        return {
            "configured": True,
            "mac_address": cached.get("mac_address") or payload.get("mac_address"),
            "device_key": cached.get("device_key"),
            "member_code": cached.get("member_code"),
            "member_qr_url": cached.get("member_qr_url"),
            "member_qr_data_url": cached.get("member_qr_data_url"),
            "device_token": cached.get("device_token"),
            "app_version": self.app_version,
            "portal_url": cached.get("portal_url"),
            "qr_url": cached.get("qr_url"),
            "qr_data_url": cached.get("qr_data_url"),
            "status": payload.get("status", "expired"),
            "usable": usable,
            "days_remaining": payload.get("days_remaining"),
            "trial_ends_at": payload.get("trial_ends_at"),
            "license_expires_at": payload.get("license_expires_at"),
            "playlists_version": payload.get("playlists_version", 1),
            "grace_until": payload.get("grace_until"),
            "offline": offline,
            "offline_expired": offline_expired,
        }

    def refresh(self, lang: str | None = None, reason: str | None = None) -> dict:
        if not self.configured:
            return {
                "configured": False,
                "status": "local_unconfigured",
                "usable": True,
            }
        with self.lock:
            cached = self._load_cache()
            req_body = {
                "app_id": "apazplayer",
                "hardware_fingerprint": self._fingerprint,
                "platform": _detect_platform(),
                "app_version": self.app_version,
            }
            if isinstance(lang, str) and lang.strip():
                req_body["lang"] = lang.strip().lower()[:8]
            if reason in ("startup", "refresh", "sources"):
                req_body["reason"] = reason
            if cached and cached.get("mac_address"):
                req_body["mac_address"] = cached["mac_address"]
            if self._source_counts_provider:
                try:
                    counts = self._source_counts_provider()
                    if isinstance(counts, dict):
                        for key in ("local_sources_count", "local_xtream_count", "local_m3u_count"):
                            val = counts.get(key)
                            if isinstance(val, int) and val >= 0:
                                req_body[key] = val
                except Exception:
                    pass

            try:
                resp = self._http_json(
                    "POST", f"{self.panel_url}/api/v1/device/handshake", payload=req_body
                )
                cert = resp.get("certificate")
                if not verify_certificate(cert, self.public_key_pem):
                    return {
                        "configured": True,
                        "status": "invalid_signature",
                        "usable": False,
                        "error": "Signature Ed25519 du serveur invalide.",
                    }
                self._save_cache(resp)
                self._state = resp
                return self._evaluate_cached(resp, offline=False)
            except (URLError, HTTPError, OSError, ValueError) as exc:
                if cached:
                    self._state = cached
                    res = self._evaluate_cached(cached, offline=True)
                    res["warning"] = "Serveur d'activation temporairement injoignable (mode grâce 72h)."
                    return res
                return {
                    "configured": True,
                    "status": "offline_unregistered",
                    "usable": False,
                    "offline": True,
                    "error": f"Impossible de contacter le serveur d'activation : {exc}",
                }

    def status(self) -> dict:
        if not self.configured:
            return {"configured": False, "status": "local_unconfigured", "usable": True}
        if self._state is not None:
            return self._evaluate_cached(self._state, offline=False)
        return self.refresh()

    def notify_sources_changed(self) -> None:
        if not self.configured:
            return
        threading.Thread(
            target=self.refresh, kwargs={"reason": "sources"}, daemon=True
        ).start()

    def set_live_state(self, state: str | None, source_type: str | None = None) -> None:
        allowed_states = {"idle", "browsing", "playing_live", "playing_vod", "playing_series"}
        next_state = state if state in allowed_states else "browsing"
        next_source = source_type if source_type in ("xtream", "m3u", "portal") else None
        changed = next_state != self._live_state or next_source != self._active_source_type
        self._live_state = next_state
        self._active_source_type = next_source
        if changed and self.configured and not self._heartbeat_stop.is_set():
            threading.Thread(target=self.send_heartbeat, daemon=True).start()

    def send_heartbeat(self) -> bool:
        if not self.configured:
            return False
        state = self._state or self._load_cache()
        token = state.get("device_token") if isinstance(state, dict) else None
        if not token:
            return False
        body: dict = {
            "state": self._live_state,
            "source_type": self._active_source_type,
            "platform": _detect_platform(),
            "app_version": self.app_version,
        }
        if self._source_counts_provider:
            try:
                counts = self._source_counts_provider()
                if isinstance(counts, dict):
                    for key in ("local_sources_count", "local_xtream_count", "local_m3u_count"):
                        val = counts.get(key)
                        if isinstance(val, int) and val >= 0:
                            body[key] = val
            except Exception:
                pass
        try:
            self._http_json(
                "POST",
                f"{self.panel_url}/api/v1/device/heartbeat",
                payload=body,
                headers={"Authorization": f"Bearer {token}"},
            )
            return True
        except Exception:
            return False

    def start_heartbeat_loop(self, interval_sec: float = 60.0) -> None:
        if not self.configured:
            return
        if self._heartbeat_thread is not None and self._heartbeat_thread.is_alive():
            return
        self._heartbeat_stop.clear()

        def _loop() -> None:
            if self._heartbeat_stop.wait(4.0):
                return
            while not self._heartbeat_stop.is_set():
                self.send_heartbeat()
                if self._heartbeat_stop.wait(max(30.0, float(interval_sec))):
                    break

        t = threading.Thread(target=_loop, name="apaz-heartbeat", daemon=True)
        self._heartbeat_thread = t
        t.start()

    def stop_heartbeat_loop(self) -> None:
        self._heartbeat_stop.set()

    def get_device_token(self) -> str:
        if not self.configured:
            return ""
        state = self._state or self._load_cache()
        if isinstance(state, dict):
            return str(state.get("device_token") or "").strip()
        return ""

    def fetch_remote_playlists(self) -> list[dict]:
        if not self.configured:
            return []
        state = self._state or self._load_cache()
        if not state or not state.get("device_token"):
            self.refresh()
            state = self._state
        if not state or not state.get("device_token"):
            return []
        try:
            resp = self._http_json(
                "GET",
                f"{self.panel_url}/api/v1/device/playlists",
                headers={"Authorization": f"Bearer {state['device_token']}"},
            )
            return resp.get("playlists") or []
        except (URLError, HTTPError, OSError, ValueError):
            return []
