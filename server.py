"""Serveur local ApazPlayer : import M3U/Xtream et catalogue, sans relais vidéo."""
from __future__ import annotations

import argparse
import base64
import ctypes
import gzip
import hashlib
import hmac
import io
import json
import os
import re
import socket
import ssl
import sys
import threading
import time
import uuid
from collections import Counter
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from http.cookies import SimpleCookie
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, quote, urlencode, urljoin, urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener, HTTPSHandler
from catalogues import Libraries
from playback import Playback
from guide import Guide
from licensing import LicenseManager

ROOT = Path(__file__).resolve().parent
if sys.platform in ('darwin', 'linux') and getattr(sys, 'frozen', False):
    # Bundled CA certificates ensure HTTPS works across customer machines.
    import certifi
    os.environ['SSL_CERT_FILE'] = certifi.where()
MAX_BYTES = 192 * 1024 * 1024
MAX_ITEMS = 150_000


class SourceError(Exception):
    def __init__(self, message, code="invalid_source", status=400):
        super().__init__(message)
        self.code, self.status = code, status


def checked_url(value):
    value = str(value or "").strip()
    if not value or len(value) > 16_384 or any(ord(c) < 32 for c in value):
        raise SourceError("Indique une adresse HTTP ou HTTPS valide.")
    try:
        parts = urlsplit(value)
        if parts.scheme not in ("http", "https") or not parts.hostname or parts.username or parts.password:
            raise ValueError()
        _ = parts.port
        if " " in parts.netloc:
            raise ValueError()
    except ValueError:
        raise SourceError("L’adresse doit commencer par http:// ou https://, sans identifiants dans le nom du serveur.") from None
    return urlunsplit((parts.scheme, parts.netloc, parts.path or "/", parts.query, ""))


class CheckedRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return super().redirect_request(req, fp, code, msg, headers, checked_url(newurl))


def download(url, deadline=None, limit=None):
    limit = MAX_BYTES if limit is None else limit
    url = checked_url(url)
    timeout = min(20, (deadline - time.monotonic()) if deadline else 20)
    if timeout <= 0:
        raise SourceError("Le fournisseur met trop de temps à répondre. Réessaie dans un instant.", "timeout", 504)
    request = Request(url, headers={"User-Agent": "ApazPlayer/0.2", "Accept": "application/json, audio/x-mpegurl, text/plain, */*", "Accept-Encoding": "gzip"})
    try:
        opener = build_opener(CheckedRedirect(), HTTPSHandler(context=ssl.create_default_context()))
        with opener.open(request, timeout=timeout) as response:
            stream = gzip.GzipFile(fileobj=response) if response.headers.get("Content-Encoding", "").lower() == "gzip" else response
            chunks, size = [], 0
            while True:
                if deadline and time.monotonic() >= deadline:
                    raise SourceError("Le chargement a dépassé le délai prévu. Réessaie.", "timeout", 504)
                chunk = stream.read(min(256 * 1024, limit + 1 - size))
                if not chunk:
                    break
                size += len(chunk)
                if size > limit:
                    raise SourceError("Cette liste dépasse la limite d’import de 64 Mo.", "too_large", 413)
                chunks.append(chunk)
            return b"".join(chunks), response.geturl(), response.headers.get_content_charset()
    except SourceError:
        raise
    except HTTPError as exc:
        message = {401: "Le fournisseur refuse les identifiants ou le lien (HTTP 401).", 403: "Le fournisseur refuse l’accès (HTTP 403). Vérifie le lien et les restrictions de ton compte.", 404: "Adresse introuvable chez le fournisseur (HTTP 404). Vérifie le lien et le port."}.get(exc.code, f"Le fournisseur renvoie une erreur HTTP {exc.code}. Réessaie plus tard.")
        raise SourceError(message, "provider_http", 502) from None
    except (TimeoutError, socket.timeout):
        raise SourceError("Le fournisseur ne répond pas dans le délai prévu. Vérifie l’adresse et réessaie.", "timeout", 504) from None
    except (URLError, ssl.SSLError, OSError, ValueError, EOFError):
        raise SourceError("Connexion au fournisseur impossible. Vérifie l’adresse, le port, ta connexion et le certificat HTTPS du serveur.", "network", 502) from None


def decode_text(data, charset=None):
    for encoding in (charset, "utf-8-sig", "cp1252"):
        if not encoding:
            continue
        try:
            return data.decode(encoding)
        except (UnicodeDecodeError, LookupError):
            pass
    return data.decode("utf-8", "replace")


def parse_m3u(text, base_url=""):
    text = text.lstrip("\ufeff \t\r\n")
    if not text.upper().startswith("#EXTM3U"):
        raise SourceError("Le lien ne renvoie pas une playlist M3U. Il peut s’agir d’une page web, d’une erreur ou d’un lien expiré.", "not_m3u")
    if re.search(r"^#EXT-X-(?:TARGETDURATION|STREAM-INF|MEDIA-SEQUENCE|I-FRAME-STREAM-INF):", text, re.M | re.I):
        raise SourceError("Ce lien est un flux vidéo HLS (.m3u8), pas une liste de chaînes. Ajoute l’URL de ta playlist M3U complète.", "hls_not_playlist")
    items, seen, pending = [], set(), None
    for raw in text.splitlines():
        line = raw.strip()
        if line.upper().startswith("#EXTINF:"):
            # Split at the first comma outside quotes: names and attributes can contain commas.
            quote, split = None, -1
            for index, char in enumerate(line):
                if char in ('"', "'"):
                    quote = None if quote == char else (char if quote is None else quote)
                elif char == "," and quote is None:
                    split = index
                    break
            attributes = line[:split] if split >= 0 else line
            attrs = {m.group(1).lower(): next(v for v in m.groups()[1:] if v is not None) for m in re.finditer(r'([\w-]+)=(?:"([^"]*)"|\x27([^\x27]*)\x27|([^\s]+))', attributes)}
            pending = {"name": (line[split + 1:].strip() if split >= 0 else "") or attrs.get("tvg-name", "Sans titre"), "category": attrs.get("group-title", "Autres"), "epgId": attrs.get("tvg-id", ""), "logo": attrs.get("tvg-logo", "")}
        elif line.upper().startswith("#EXTGRP:") and pending:
            pending["category"] = line[8:].strip() or "Autres"
        elif line and not line.startswith("#") and pending:
            candidate = urljoin(base_url, line) if base_url else line
            try:
                candidate = checked_url(candidate)
            except SourceError:
                pending = None
                continue
            if candidate not in seen:
                seen.add(candidate)
                pending["url"] = candidate
                items.append(pending)
                if len(items) > MAX_ITEMS:
                    raise SourceError("Cette liste contient trop d’entrées pour cette version (150 000 maximum).", "too_large", 413)
            pending = None
    if not items:
        raise SourceError("La playlist est vide ou ne contient aucune entrée vidéo HTTP/HTTPS exploitable.", "empty_playlist")
    return items


def xtream_base(value):
    value = str(value or "").strip()
    if value and "://" not in value:
        value = "http://" + value
    parts = urlsplit(checked_url(value))
    path = parts.path.rstrip("/")
    if path.rsplit("/", 1)[-1].lower() in ("player_api.php", "get.php", "xmltv.php"):
        path = path.rsplit("/", 1)[0]
    return urlunsplit((parts.scheme, parts.netloc, path + "/", "", ""))


def load_source(config, downloader=download):
    if os.environ.get('APAZ_DESKTOP_TOKEN') and config.get('type')=='m3u' and config.get('url'):
        parts=urlsplit(checked_url(config['url']));query=parse_qs(parts.query)
        if parts.path.rstrip('/').lower().endswith('/get.php') and query.get('username') and query.get('password'):
            config={**config,'type':'xtream','server':urlunsplit((parts.scheme,parts.netloc,parts.path.rsplit('/',1)[0]+'/', '', '')),'username':query['username'][0],'password':query['password'][0]}
    deadline = time.monotonic() + 65
    kind = config.get("type")
    name = str(config.get("name", "")).strip()
    if not name or len(name) > 80:
        raise SourceError("Donne un nom à ta source (80 caractères maximum).")
    credentials, account, warnings = {}, {}, []
    if kind == "m3u":
        if "text" in config:
            text = str(config["text"])
            if len(text.encode("utf-8")) > MAX_BYTES:
                raise SourceError("Le fichier dépasse 64 Mo.", "too_large", 413)
            credentials = {"text": text, "filename": str(config.get("filename", "playlist.m3u"))[:180]}
            items = parse_m3u(text)
            host = "Fichier local"
        else:
            link = checked_url(config.get("url"))
            data, final_url, charset = downloader(link, deadline)
            items = parse_m3u(decode_text(data, charset), final_url)
            credentials = {"url": link}
            host = urlsplit(link).hostname
    elif kind == "xtream":
        base = xtream_base(config.get("server"))
        username, password = str(config.get("username", "")).strip(), str(config.get("password", ""))
        if not username or not password or max(len(username), len(password)) > 2048:
            raise SourceError("Renseigne ton nom d’utilisateur et ton mot de passe Xtream.")
        credentials = {"server": base, "username": username, "password": password}

        def api(action=None):
            query = {"username": username, "password": password}
            if action:
                query["action"] = action
            data, _, charset = downloader(base + "player_api.php?" + urlencode(query), deadline)
            try:
                return json.loads(decode_text(data, charset))
            except (ValueError, TypeError):
                raise SourceError("Le serveur ne renvoie pas une réponse Xtream valide. Vérifie son adresse et son port.", "not_xtream") from None

        auth = api()
        info = auth.get("user_info") if isinstance(auth, dict) else None
        if not isinstance(info, dict) or info.get("auth", 0) not in (1, "1", True):
            raise SourceError("Connexion Xtream refusée. Vérifie le nom d’utilisateur et le mot de passe.", "authentication", 401)
        status = str(info.get("status", "Active"))
        if status.lower() not in ("active", "enabled"):
            raise SourceError("Le compte fournisseur n’est pas actif (expiré, suspendu ou désactivé).", "inactive_account", 403)
        expires = str(info.get("exp_date") or "")
        if expires.isdigit() and 0 < int(expires) < time.time():
            raise SourceError("Le compte fournisseur a expiré. Vérifie son abonnement.", "expired_account", 403)
        account = {"status": "Actif", "expiresAt": int(expires) if expires.isdigit() else None}
        streams = api("get_live_streams")
        if not isinstance(streams, list):
            raise SourceError("Le serveur a accepté le compte mais n’a pas renvoyé une liste de chaînes valide.", "invalid_catalogue")
        if len(streams) > MAX_ITEMS:
            raise SourceError("Le catalogue dépasse 150 000 chaînes.", "too_large", 413)
        categories = {}
        try:
            values = api("get_live_categories")
            if isinstance(values, list):
                categories = {str(c.get("category_id")): str(c.get("category_name") or "Autres") for c in values if isinstance(c, dict)}
        except SourceError:
            warnings.append("Les catégories du fournisseur n’ont pas pu être chargées.")
        items = []
        for stream in streams:
            if not isinstance(stream, dict) or stream.get("stream_id") is None:
                continue
            stream_id = str(stream["stream_id"])
            # URLs stay in encrypted local storage; no provider credentials are returned to the browser.
            archive_flag = bool(int(stream.get("tv_archive") or 0)) if str(stream.get("tv_archive") or "0").isdigit() else False
            archive_days = int(stream.get("tv_archive_duration") or 0) if str(stream.get("tv_archive_duration") or "0").isdigit() else 0
            items.append({"name": str(stream.get("name") or "Sans titre"), "category": categories.get(str(stream.get("category_id")), "Autres"), "epgId": str(stream.get("epg_channel_id") or ""), "logo": str(stream.get("stream_icon") or ""), "url": base + "live/" + "/".join(quote(v, safe="") for v in (username, password, stream_id + ".ts")), "providerId": stream_id, "archive": archive_flag, "archiveDays": archive_days})
        host = urlsplit(base).hostname
        if not items:
            warnings.append("Compte connecté, mais aucune chaîne en direct n’a été renvoyée.")
    else:
        raise SourceError("Choisis une source M3U ou Xtream.")
    if time.monotonic() > deadline:
        raise SourceError("Le chargement du fournisseur a dépassé le délai prévu. Réessaie.", "timeout", 504)
    return {"name": name, "type": kind, "host": host, "credentials": credentials, "account": account, "channels": items, "warnings": warnings}


def dpapi(data, decrypt=False):
    if sys.platform in ('darwin', 'linux'):
        endpoint = os.environ.get('APAZ_STORAGE_URL', '')
        label = 'macOS' if sys.platform == 'darwin' else 'Linux'
        if not re.fullmatch(r'http://127\.0\.0\.1:[0-9]+', endpoint):
            raise SourceError(f'Le trousseau {label} est indisponible.', 'storage', 500)
        request = Request(endpoint + ('/decrypt' if decrypt else '/encrypt'), data=data,
                          headers={'X-Apaz-Desktop': os.environ.get('APAZ_DESKTOP_TOKEN', '')}, method='POST')
        try:
            # Ignore machine proxy configuration for this local capability service.
            from urllib.request import ProxyHandler
            with build_opener(ProxyHandler({})).open(request, timeout=120) as response:
                return response.read()
        except Exception:
            raise SourceError(f'Impossible d’accéder au stockage chiffré {label}.', 'storage', 500) from None
    if os.name != "nt":
        raise SourceError("La sauvegarde chiffrée de cette version nécessite Windows.", "storage", 500)

    class Blob(ctypes.Structure):
        _fields_ = [("size", ctypes.c_uint32), ("data", ctypes.POINTER(ctypes.c_ubyte))]

    buffer = ctypes.create_string_buffer(data)
    source = Blob(len(data), ctypes.cast(buffer, ctypes.POINTER(ctypes.c_ubyte)))
    target = Blob()
    crypt = ctypes.WinDLL("crypt32", use_last_error=True)
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.LocalFree.argtypes = [ctypes.c_void_p]
    kernel.LocalFree.restype = ctypes.c_void_p
    fn = crypt.CryptUnprotectData if decrypt else crypt.CryptProtectData
    fn.argtypes = [ctypes.POINTER(Blob), ctypes.c_void_p if decrypt else ctypes.c_wchar_p, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_uint32, ctypes.POINTER(Blob)]
    fn.restype = ctypes.c_int
    ok = fn(ctypes.byref(source), None if decrypt else "ApazPlayer local sources", None, None, None, 1, ctypes.byref(target))
    if not ok:
        raise SourceError("Le stockage Windows des sources est indisponible. Les données existantes sont conservées.", "storage", 500)
    try:
        return ctypes.string_at(target.data, target.size)
    finally:
        kernel.LocalFree(target.data)


class SourceStore:
    def __init__(self, path, codec=dpapi):
        self.path, self.codec, self.lock = Path(path), codec, threading.RLock()
        self.sources = []
        if self.path.exists():
            try:
                document = json.loads(codec(self.path.read_bytes(), decrypt=True))
                self.sources = document["sources"]
                if not isinstance(self.sources, list):
                    raise ValueError()
            except Exception:
                raise SourceError("Impossible de lire les sources sauvegardées avec ce compte sur cet ordinateur. Le fichier n’a pas été modifié.", "storage", 500) from None

    def commit(self, sources):
        data = self.codec(json.dumps({"version": 1, "sources": sources}, ensure_ascii=False).encode("utf-8"))
        self.path.parent.mkdir(parents=True, exist_ok=True)
        temporary = self.path.with_suffix(".tmp")
        try:
            temporary.write_bytes(data)
            temporary.replace(self.path)
        except OSError:
            raise SourceError("Impossible de sauvegarder la source sur cet ordinateur. Vérifie l’espace disque et les droits du dossier.", "storage", 500) from None
        self.sources = sources

    def add(self, candidate, existing_id=None):
        fingerprint = hashlib.sha256(json.dumps([candidate["type"], candidate["credentials"]], sort_keys=True).encode()).hexdigest()
        with self.lock:
            previous = next((s for s in self.sources if s["id"] == existing_id or s.get("fingerprint") == fingerprint), None)
            if existing_id and previous is None:
                raise SourceError("Cette source a été retirée pendant l’actualisation.", "not_found", 404)
            candidate.update(id=previous["id"] if previous else canonical_source_id(candidate["type"], candidate["credentials"]), fingerprint=fingerprint, updatedAt=datetime.now(timezone.utc).isoformat())
            for ch in candidate["channels"]:
                ch["id"] = hashlib.sha256((candidate["id"] + "\0" + str(ch.get("providerId") or ch["url"])).encode()).hexdigest()[:24]
            self.commit([s for s in self.sources if s["id"] != candidate["id"]] + [candidate])
            return metadata(candidate)

    def get(self, source_id):
        with self.lock:
            source = next((s for s in self.sources if s["id"] == source_id), None)
            if source is None:
                raise SourceError("Cette source n’existe plus. Actualise la liste.", "not_found", 404)
            return source


def canonical_source_id(source_type, credentials):
    if source_type == "xtream":
        server = str(credentials.get("server") or "").strip().lower()
        if server and not server.endswith("/"):
            server += "/"
        username = str(credentials.get("username") or "").strip()
        password = str(credentials.get("password") or "")
        key = f"apaz-src:xtream|{server}|{username}|{password}"
    elif source_type == "m3u":
        url = str(credentials.get("url") or "").strip()
        if url:
            key = f"apaz-src:m3u|{url}"
        else:
            text_hash = hashlib.sha256(str(credentials.get("text") or "").encode("utf-8")).hexdigest()
            key = f"apaz-src:m3u-file|{text_hash}"
    else:
        key = "apaz-src:other|" + json.dumps([source_type, credentials], sort_keys=True)
    return hashlib.sha256(key.encode("utf-8")).hexdigest()[:32]


def metadata(source):
    groups = Counter(c["category"] for c in source["channels"])
    return {k: source.get(k) for k in ("id", "name", "type", "host", "account", "updatedAt", "warnings")} | {"channelCount": len(source["channels"]), "movieCount": len(source['libraries']['movies']['items']) if 'movies' in source.get('libraries', {}) else None, "seriesCount": len(source['libraries']['series']['items']) if 'series' in source.get('libraries', {}) else None, "categories": [{"name": name, "count": count} for name, count in sorted(groups.items(), key=lambda x: x[0].casefold())]}


IMAGE_MAX_BYTES = 5 * 1024 * 1024


def detect_image_mime(data):
    if data.startswith(b'\xff\xd8\xff'):
        return 'image/jpeg'
    if data.startswith(b'\x89PNG'):
        return 'image/png'
    if data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        return 'image/webp'
    return None


class ImageCache:
    """Bounded disk cache for provider logos and posters (LRU by mtime)."""
    def __init__(self, directory, max_bytes=128 * 1024 * 1024, max_files=2000, ttl=86400):
        self.directory = Path(directory)
        self.max_bytes = max_bytes
        self.max_files = max_files
        self.ttl = ttl
        self.lock = threading.Lock()
        self._writes = 0

    def _path(self, url):
        return self.directory / (hashlib.sha256(url.encode('utf-8')).hexdigest()[:32] + '.img')

    def get(self, url, downloader=download):
        if not url:
            return None, None
        path = self._path(url)
        try:
            stat = path.stat()
            if time.time() - stat.st_mtime <= self.ttl and 0 < stat.st_size <= IMAGE_MAX_BYTES:
                data = path.read_bytes()
                mime = detect_image_mime(data)
                if mime:
                    try:
                        os.utime(path, None)
                    except OSError:
                        pass
                    return data, mime
        except OSError:
            pass
        image, _, _ = downloader(url, limit=IMAGE_MAX_BYTES)
        mime = detect_image_mime(image)
        if not mime or len(image) > IMAGE_MAX_BYTES:
            return None, None
        try:
            with self.lock:
                self.directory.mkdir(parents=True, exist_ok=True)
                tmp = path.with_suffix(f'.{threading.get_ident()}.tmp')
                tmp.write_bytes(image)
                tmp.replace(path)
                self._writes += 1
                if self._writes % 50 == 0:
                    self._prune()
        except OSError:
            pass
        return image, mime

    def _prune(self):
        try:
            entries = []
            total = 0
            for entry in self.directory.iterdir():
                if not entry.is_file() or entry.suffix != '.img':
                    continue
                try:
                    st = entry.stat()
                    entries.append((st.st_mtime, st.st_size, entry))
                    total += st.st_size
                except OSError:
                    continue
            if total <= self.max_bytes and len(entries) <= self.max_files:
                return
            entries.sort(key=lambda item: item[0])
            count = len(entries)
            for _, size, entry in entries:
                if total <= self.max_bytes and count <= self.max_files:
                    break
                try:
                    entry.unlink()
                    total -= size
                    count -= 1
                except OSError:
                    pass
        except OSError:
            pass


class LocalServer(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 64
    allow_reuse_address = os.name != "nt"

    def server_bind(self):
        if os.name == "nt":
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()

    def __init__(self, address, store, mobile_host=None):
        from mobile_access import MobileAccess, mobile_handler
        self.mobile=MobileAccess(mobile_host) if mobile_host else None
        super().__init__(address, mobile_handler(Handler,SourceError) if self.mobile else Handler)
        self.store = store
        self.import_lock = threading.Lock()
        self.libraries = Libraries(store, download, decode_text, SourceError)
        self.guide = Guide(store, self.libraries, SourceError)
        self.playback = Playback(store, self.libraries, store.path.parent / 'playback', SourceError)
        self.image_cache = ImageCache(store.path.parent / 'image-cache')
        self.licensing = LicenseManager(
            store.path.parent,
            source_counts_provider=self._local_source_counts,
        )
        self.licensing.start_heartbeat_loop(60.0)

    def _source_type_for_id(self, source_id):
        if not source_id:
            return None
        with self.store.lock:
            for s in self.store.sources:
                if s.get("id") == source_id:
                    t = s.get("type")
                    return t if t in ("xtream", "m3u") else None
        return None

    def _local_source_counts(self):
        with self.store.lock:
            total = len(self.store.sources)
            xtream = sum(1 for s in self.store.sources if s.get("type") == "xtream")
            m3u = sum(1 for s in self.store.sources if s.get("type") == "m3u")
        return {
            "local_sources_count": total,
            "local_xtream_count": xtream,
            "local_m3u_count": m3u,
        }


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "design"), **kwargs)

    def log_message(self, *args):
        pass  # Provider links, passwords and payloads must never appear in request logs.

    def guard(self):
        port = self.server.server_port
        host = self.headers.get("Host", "")
        allowed = {f"127.0.0.1:{port}", f"localhost:{port}"}
        if self.server.mobile:allowed.add(f'{self.server.mobile.host}:{port}')
        origin = self.headers.get("Origin")
        if host not in allowed or (origin and origin != "http://" + host) or self.headers.get("Sec-Fetch-Site") == "cross-site":
            raise SourceError("Cette API est réservée à l’application locale ApazPlayer.", "origin", 403)
        secret = os.environ.get('APAZ_DESKTOP_TOKEN')
        if secret:
            cookie=SimpleCookie();cookie.load(self.headers.get('Cookie',''))
            supplied=self.headers.get('X-Apaz-Desktop') or (cookie['apaz-desktop'].value if 'apaz-desktop' in cookie else '')
            if not hmac.compare_digest(secret,supplied):raise SourceError('Accès réservé à ApazPlayer Windows.','desktop_session',403)

    def send_json(self, payload, status=200):
        encoded = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        try:
            self.wfile.write(encoded)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def end_headers(self):
        self.send_header("Referrer-Policy", getattr(self,"referrer_policy","no-referrer"))
        self.send_header("X-Frame-Options", "DENY")
        super().end_headers()

    def error(self, exc):
        if isinstance(exc, SourceError):
            self.send_json({"error": str(exc), "code": exc.code}, exc.status)
        else:
            self.send_json({"error": "Une erreur locale a interrompu l’opération. Les sources déjà sauvegardées sont conservées.", "code": "internal"}, 500)

    def send_image(self, url, not_found_message):
        image, mime = self.server.image_cache.get(url, downloader=download)
        if not mime or not image:
            raise SourceError(not_found_message, 'image', 404)
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(image)))
        self.send_header('Cache-Control', 'private, max-age=3600')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        try:
            self.wfile.write(image)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_GET(self):
        try:
            self.guard()
            parts = urlsplit(self.path)
            if parts.path == "/api/health":
                return self.send_json({"application": "ApazPlayer", "version": "1.0.0", "status": "ready", "mobile":bool(self.server.mobile)})
            if parts.path == "/api/license":
                return self.send_json(self.server.licensing.status())
            playback_match = re.fullmatch(r'/api/playback/([a-f0-9]{32})/(status|index.m3u8|seg[0-9]+\.ts)', parts.path)
            if playback_match:
                token, name = playback_match.groups()
                if name == 'status':return self.send_json(self.server.playback.status(token))
                session = self.server.playback.get(token)
                path = session['folder'] / name
                if not path.is_file():raise SourceError('Segment vidéo indisponible.', 'segment', 404)
                data = path.read_bytes()
                self.send_response(200)
                self.send_header('Content-Type', 'application/vnd.apple.mpegurl' if name.endswith('m3u8') else 'video/mp2t')
                self.send_header('Content-Length', str(len(data)))
                self.send_header('Cache-Control', 'no-store')
                self.end_headers()
                try:self.wfile.write(data)
                except (BrokenPipeError, ConnectionResetError):pass
                return
            if parts.path == "/api/sources":
                with self.server.store.lock:
                    return self.send_json({"sources": [metadata(s) for s in self.server.store.sources], "storage": "windows-dpapi"})
            channel_extra = re.fullmatch(r"/api/sources/([a-f0-9]{32})/channels/([a-f0-9]{24})/(epg|logo)", parts.path)
            if channel_extra:
                source_id, item_id, action = channel_extra.groups()
                if action == "epg":
                    return self.send_json(self.server.guide.get(source_id, item_id))
                _, channel = self.server.guide.channel(source_id, item_id)
                self.send_image(channel.get("logo", ""), 'Logo indisponible.')
                return
            library_match = re.fullmatch(r"/api/sources/([a-f0-9]{32})/(movies|series)(?:/([a-f0-9]{24})(/poster)?)?", parts.path)
            if library_match:
                source_id, kind, item_id, poster = library_match.groups()
                if poster:
                    item = self.server.libraries.entry(source_id, kind, item_id)
                    self.send_image(item.get('poster', ''), 'Affiche indisponible.')
                    return
                if item_id:
                    return self.send_json(self.server.libraries.detail(source_id, kind, item_id))
                return self.send_json(self.server.libraries.page(source_id, kind, parse_qs(parts.query)))
            match = re.fullmatch(r"/api/sources/([a-f0-9]{32})/channels", parts.path)
            if match:
                source = self.server.store.get(match[1])
                query = parse_qs(parts.query)
                term = query.get("q", [""])[0].strip().casefold()
                group = query.get("category", [""])[0]
                quality = query.get("quality", [""])[0].strip().casefold()
                try:
                    page = max(1, min(1_000_000, int(query.get("page", [1])[0])))
                except ValueError:
                    raise SourceError("Numéro de page invalide.") from None
                def matches_quality(name):
                    if not quality:
                        return True
                    low = name.casefold()
                    is_4k = bool(re.search(r"\b(?:4k|uhd|2160p?|8k)\b", low))
                    is_fhd = bool(re.search(r"\b(?:fhd|full\s*hd|1080p?)\b", low))
                    is_hevc = bool(re.search(r"\b(?:hevc|h\.?\s*265|x265)\b", low))
                    is_raw = bool(re.search(r"\braw\b", low))
                    is_hd = bool(re.search(r"\b(?:hd|720p?)\b", low)) and not is_4k and not is_fhd
                    if quality == "4k":
                        return is_4k
                    if quality == "fhd":
                        return is_fhd
                    if quality == "hd":
                        return is_hd
                    if quality == "hevc":
                        return is_hevc
                    if quality == "raw":
                        return is_raw
                    if quality == "sd":
                        return bool(re.search(r"\b(?:sd|480p?|576p?|low)\b", low)) or not (is_4k or is_fhd or is_hd or is_hevc or is_raw)
                    return True
                items = [c for c in source["channels"] if (not term or term in c["name"].casefold()) and (not group or c["category"] == group) and matches_quality(c["name"])]
                if query.get("sort", [""])[0] == "name":
                    items = sorted(items, key=lambda c: c["name"].casefold())
                total = len(items)
                page = min(page, max(1, (total + 49) // 50))
                return self.send_json({"items": [({k: c[k] for k in ("id", "name", "category")} | {"hasLogo": bool(c.get("logo")), "archive": bool(c.get("archive")), "archiveDays": int(c.get("archiveDays") or 0)}) for c in items[(page - 1) * 50:page * 50]], "total": total, "page": page, "pageSize": 50})
            if parts.path.startswith("/api/"):
                raise SourceError("Action inconnue.", "not_found", 404)
            return super().do_GET()
        except Exception as exc:
            self.error(exc)

    def do_POST(self):
        try:
            try:
                self.guard()
            except SourceError as denied:
                # Drain small rejected bodies so Windows does not reset the socket
                # before the client receives the explicit 403 response.
                try:
                    length = int(self.headers.get('Content-Length', '0'))
                    if 0 < length <= 1024 * 1024:
                        self.connection.settimeout(1)
                        self.rfile.read(length)
                except (ValueError, OSError):
                    pass
                self.close_connection = True
                return self.error(denied)
            if self.headers.get("Content-Type", "").split(";")[0].strip() != "application/json":
                raise SourceError("Le formulaire doit être envoyé au format JSON.", "content_type", 415)
            try:
                length = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                raise SourceError("Taille du formulaire invalide.") from None
            if length <= 0 or length > MAX_BYTES + 1024 * 1024:
                raise SourceError("Le formulaire est vide ou trop volumineux.", "too_large", 413)
            self.connection.settimeout(30)
            try:
                payload = json.loads(self.rfile.read(length))
            except (ValueError, UnicodeDecodeError):
                raise SourceError("Formulaire invalide.") from None
            if not isinstance(payload, dict):
                raise SourceError("Formulaire invalide.")
            route = urlsplit(self.path).path
            if route=='/api/shutdown':
                if self.client_address[0]!='127.0.0.1':raise SourceError('Action réservée au PC.','origin',403)
                self.send_json({'stopping':True})
                threading.Thread(target=self.server.shutdown,daemon=True).start()
                return
            if route == '/api/playback/resolve' and os.environ.get('APAZ_DESKTOP_TOKEN'):
                url,title,live,total=self.server.playback.resolve(payload)
                kind = str(payload.get('kind') or '')
                live_state = 'playing_live' if live or kind == 'channels' else ('playing_series' if kind == 'series' else 'playing_vod')
                self.server.licensing.set_live_state(live_state, self.server._source_type_for_id(payload.get('source')))
                return self.send_json({'url':url,'title':title,'live':live,'duration':total})
            if route == '/api/playback/start':
                result = self.server.playback.start(payload)
                kind = str(payload.get('kind') or '')
                live_state = 'playing_live' if kind == 'channels' else ('playing_series' if kind == 'series' else 'playing_vod')
                self.server.licensing.set_live_state(live_state, self.server._source_type_for_id(payload.get('source')))
                return self.send_json(result)
            if route == '/api/license/refresh':
                lic = self.server.licensing.refresh(
                    lang=payload.get('lang') if isinstance(payload, dict) else None,
                    reason=(payload.get('reason') if isinstance(payload, dict) else None) or 'refresh',
                )
                synced = 0
                if payload.get('sync_playlists') and lic.get('usable'):
                    for remote in self.server.licensing.fetch_remote_playlists():
                        try:
                            pl_type = remote.get('type')
                            src_payload = {'name': remote.get('name', 'Playlist distante'), 'type': pl_type}
                            if pl_type == 'm3u':
                                src_payload['url'] = remote.get('url', '')
                            elif pl_type == 'xtream':
                                src_payload['server'] = remote.get('server', '')
                                src_payload['username'] = remote.get('username', '')
                                src_payload['password'] = remote.get('password', '')
                            else:
                                continue
                            candidate = load_source(src_payload)
                            existing = next((s['id'] for s in self.server.store.sources if s['name'] == candidate['name'] and s['type'] == candidate['type']), None)
                            self.server.store.add(candidate, existing)
                            synced += 1
                        except Exception:
                            pass
                    if synced > 0:
                        self.server.licensing.notify_sources_changed()
                return self.send_json({'license': lic, 'synced_playlists': synced})
            if route == '/api/playback/stop':
                self.server.playback.stop(str(payload.get('token','')))
                return self.send_json({'stopped':True})
            epg_batch = re.fullmatch(r"/api/sources/([a-f0-9]{32})/epg/batch", route)
            if epg_batch:
                ids = payload.get("ids") if isinstance(payload.get("ids"), list) else []
                return self.send_json({"items": self.server.guide.batch(epg_batch[1], [str(x) for x in ids[:24]])})
            push_cloud = re.fullmatch(r"/api/sources/([a-f0-9]{32})/push-cloud", route)
            if push_cloud:
                device_token = str(payload.get("device_token") or "").strip()
                if not device_token and getattr(self.server, "licensing", None):
                    device_token = self.server.licensing.get_device_token()
                if not device_token:
                    raise SourceError("Appareil non authentifié auprès du portail.", "unauthorized", 401)
                source = self.server.store.get(push_cloud[1])
                creds = source.get("credentials") or {}
                body = {"name": source.get("name") or "Playlist", "type": source.get("type")}
                if body["type"] == "xtream":
                    body["server"] = str(creds.get("server") or "").strip()
                    body["username"] = str(creds.get("username") or "").strip()
                    body["password"] = str(creds.get("password") or "")
                elif body["type"] == "m3u":
                    url = str(creds.get("url") or "").strip()
                    if not url:
                        raise SourceError("Les fichiers M3U locaux sans URL ne peuvent pas être envoyés vers le cloud.", "unsupported", 400)
                    body["url"] = url
                else:
                    raise SourceError("Type de source non pris en charge pour le cloud.", "unsupported", 400)
                panel_url = (os.environ.get("APAZ_PANEL_URL") or "https://panel.apazplayer.com").rstrip("/")
                req = urllib.request.Request(
                    f"{panel_url}/api/v1/device/playlists",
                    data=json.dumps(body).encode("utf-8"),
                    headers={
                        "Content-Type": "application/json",
                        "Accept": "application/json",
                        "Authorization": f"Bearer {device_token}",
                    },
                    method="POST",
                )
                try:
                    with urllib.request.urlopen(req, timeout=12) as resp:
                        data = json.loads(resp.read().decode("utf-8") or "{}")
                        return self.send_json(data, 200)
                except urllib.error.HTTPError as exc:
                    try:
                        err_body = json.loads(exc.read().decode("utf-8") or "{}")
                        msg = err_body.get("error") or f"Erreur cloud (HTTP {exc.code})."
                    except Exception:
                        msg = f"Erreur cloud (HTTP {exc.code})."
                    raise SourceError(msg, "cloud_error", exc.code if 400 <= exc.code < 600 else 502)
                except Exception:
                    raise SourceError("Impossible de joindre le cloud ApazPlayer.", "cloud_unreachable", 502)
            match = re.fullmatch(r"/api/sources/([a-f0-9]{32})/(refresh|remove)", route)
            if match and match[2] == "remove":
                with self.server.store.lock:
                    self.server.store.get(match[1])
                    self.server.store.commit([s for s in self.server.store.sources if s["id"] != match[1]])
                self.server.licensing.notify_sources_changed()
                return self.send_json({"removed": True})
            if route != "/api/sources" and not match:
                raise SourceError("Action inconnue.", "not_found", 404)
            if not self.server.import_lock.acquire(blocking=False):
                raise SourceError("Un import est déjà en cours. Patiente quelques instants.", "busy", 409)
            try:
                existing_id = match[1] if match else None
                if existing_id:
                    source = self.server.store.get(existing_id)
                    payload = {"name": source["name"], "type": source["type"], **source["credentials"]}
                candidate = load_source(payload)
                saved = self.server.store.add(candidate, existing_id)
                with self.server.libraries.lock:
                    self.server.libraries.details = {key: value for key, value in self.server.libraries.details.items() if key[0] != saved['id']}
                if not existing_id:
                    self.server.licensing.notify_sources_changed()
                return self.send_json({"source": saved}, 200 if existing_id else 201)
            finally:
                self.server.import_lock.release()
        except Exception as exc:
            self.error(exc)


def _pid_alive(pid):
    if pid <= 0:
        return True
    if os.name == 'nt':
        PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
        STILL_ACTIVE = 259
        kernel = ctypes.WinDLL('kernel32', use_last_error=True)
        handle = kernel.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
        if not handle:
            return False
        try:
            code = ctypes.c_uint32()
            return bool(kernel.GetExitCodeProcess(handle, ctypes.byref(code))) and code.value == STILL_ACTIVE
        finally:
            kernel.CloseHandle(handle)
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=4174)
    parser.add_argument("--data-dir", type=Path, default=ROOT / ".local")
    parser.add_argument('--mobile-host',help='Adresse IPv4 privée autorisée en mode Wi-Fi')
    parser.add_argument('--parent-pid', type=int, default=0, help=argparse.SUPPRESS)
    args = parser.parse_args()
    try:
        store = SourceStore(args.data_dir / "sources.bin")
        server = LocalServer(("0.0.0.0" if args.mobile_host else "127.0.0.1", args.port), store,args.mobile_host)
    except (SourceError, OSError, ValueError) as exc:
        parser.exit(1, f"Démarrage impossible : {exc}\n")
    if args.parent_pid > 0:
        def watch_parent():
            while _pid_alive(args.parent_pid):
                time.sleep(2)
            server.shutdown()
        threading.Thread(target=watch_parent, daemon=True).start()
    print(f"ApazPlayer : http://127.0.0.1:{server.server_port} (sources chiffrées, usage local)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.playback.stop_all()
        server.server_close()


if __name__ == "__main__":
    main()
