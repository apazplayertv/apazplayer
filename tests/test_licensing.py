"""Tests unitaires pour licensing.py (Ed25519 hors-ligne, essai 30j, grâce 72h)."""
from __future__ import annotations

import io
import json
import subprocess
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

from licensing import LicenseManager, canonical_json, verify_certificate, verify_ed25519


class FakeResponse:
    def __init__(self, body: dict):
        self._raw = json.dumps(body).encode("utf-8")

    def read(self):
        return self._raw

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


def _node_sign_cert(payload: dict) -> tuple[str, dict]:
    script = r"""
    const crypto = require('node:crypto');
    const payload = JSON.parse(process.argv[1]);
    const canonical = (o) => {
      if (o === null || typeof o !== 'object') return JSON.stringify(o);
      if (Array.isArray(o)) return '[' + o.map(canonical).join(',') + ']';
      return '{' + Object.entries(o).sort(([a],[b]) => a.localeCompare(b)).map(([k,v]) => JSON.stringify(k) + ':' + canonical(v)).join(',') + '}';
    };
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519', {
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    const sig = crypto.sign(null, Buffer.from(canonical(payload), 'utf8'), privateKey).toString('base64');
    process.stdout.write(JSON.stringify({ publicKey, cert: { alg: 'Ed25519', payload, signature_b64: sig } }));
    """
    out = subprocess.check_output(["node", "-e", script, json.dumps(payload)], text=True)
    parsed = json.loads(out)
    return parsed["publicKey"], parsed["cert"]


class LicensingTests(unittest.TestCase):
    def test_unconfigured_mode_is_non_blocking(self):
        with tempfile.TemporaryDirectory() as tmp:
            mgr = LicenseManager(Path(tmp), panel_url="", public_key_pem="")
            st = mgr.status()
            self.assertFalse(st["configured"])
            self.assertTrue(st["usable"])

    def test_ed25519_cross_verification_node_to_python(self):
        now = datetime.now(timezone.utc)
        payload = {
            "app_id": "apazplayer",
            "device_id": "dev-123",
            "mac_address": "A2:7F:2C:91:0B:E3",
            "status": "trial",
            "usable": True,
            "days_remaining": 30,
            "trial_ends_at": (now + timedelta(days=30)).isoformat(),
            "license_expires_at": None,
            "server_time": now.isoformat(),
            "grace_until": (now + timedelta(hours=72)).isoformat(),
            "playlists_version": 1,
        }
        pub_pem, cert = _node_sign_cert(payload)
        self.assertTrue(verify_certificate(cert, pub_pem))

        # Modification frauduleuse du statut -> rejet immédiat
        forged = json.loads(json.dumps(cert))
        forged["payload"]["status"] = "active_lifetime"
        self.assertFalse(verify_certificate(forged, pub_pem))

    def test_handshake_cache_and_offline_grace_window(self):
        now = datetime.now(timezone.utc)
        payload = {
            "app_id": "apazplayer",
            "device_id": "dev-456",
            "mac_address": "A2:11:22:33:44:55",
            "status": "trial",
            "usable": True,
            "days_remaining": 29,
            "trial_ends_at": (now + timedelta(days=29)).isoformat(),
            "license_expires_at": None,
            "server_time": now.isoformat(),
            "grace_until": (now + timedelta(hours=72)).isoformat(),
            "playlists_version": 2,
        }
        pub_pem, cert = _node_sign_cert(payload)

        calls = {"fail": False}

        def opener(req, timeout=12):
            if calls["fail"]:
                raise OSError("Network down")
            return FakeResponse(
                {
                    "mac_address": "A2:11:22:33:44:55",
                    "device_key": "654321",
                    "device_token": "tok-123",
                    "portal_url": "https://panel.apazplayer.com/portal",
                    "qr_url": "https://panel.apazplayer.com/portal?mac=A2:11:22:33:44:55&key=654321",
                    "certificate": cert,
                }
            )

        with tempfile.TemporaryDirectory() as tmp:
            mgr = LicenseManager(
                Path(tmp),
                panel_url="https://panel.apazplayer.com",
                public_key_pem=pub_pem,
                opener=opener,
            )
            st = mgr.refresh()
            self.assertTrue(st["usable"])
            self.assertEqual(st["mac_address"], "A2:11:22:33:44:55")
            self.assertEqual(st["device_key"], "654321")
            self.assertEqual(st["device_token"], "tok-123")
            self.assertEqual(mgr.get_device_token(), "tok-123")
            self.assertFalse(st["offline"])

            # Serveur hors-ligne -> la grâce 72h maintient l'accès
            calls["fail"] = True
            offline_st = mgr.refresh()
            self.assertTrue(offline_st["usable"])
            self.assertTrue(offline_st["offline"])
            self.assertFalse(offline_st["offline_expired"])


if __name__ == "__main__":
    unittest.main()
