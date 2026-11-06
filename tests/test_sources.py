import gzip
import json
import os
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlsplit
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from server import LocalServer, SourceError, SourceStore, dpapi, load_source, parse_m3u, xtream_base

PLAYLIST = '\ufeff#EXTM3U\n#EXTINF:-1 tvg-id="test1" group-title="Infos, France",Chaîne de test & culture\nhttp://example.invalid/live/one\n#EXTINF:-1 group-title="Cinéma",Film <test>\nhttp://example.invalid/live/two\n'


class Provider(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        parts = urlsplit(self.path)
        query = parse_qs(parts.query)
        status, kind = 200, "application/json"
        if parts.path in ("/playlist.m3u", "/compressed.m3u"):
            data, kind = PLAYLIST.encode("utf-8"), "audio/x-mpegurl"
        elif parts.path == "/relative.m3u":
            data, kind = b'#EXTM3U\n#EXTINF:-1,Relative\nlive/relative.ts\n', "text/plain"
        elif parts.path == "/invalid":
            data, kind = b'<html>Login required</html>', "text/html"
        elif parts.path == "/hls.m3u8":
            data, kind = b'#EXTM3U\n#EXT-X-TARGETDURATION:10\n#EXTINF:10,\nsegment.ts\n', "text/plain"
        elif parts.path == "/xtream/player_api.php":
            password = query.get("password", [""])[0]
            action = query.get("action", [""])[0]
            if not action:
                payload = {"user_info": {"auth": 0 if password == "wrong" else 1, "status": "Expired" if password == "expired" else "Active", "exp_date": "4102444800"}}
            elif action == "get_live_categories":
                payload = [{"category_id": "1", "category_name": "Découverte"}, {"category_id": "2", "category_name": "Cinéma"}]
            elif action == "get_live_streams":
                payload = [{"stream_id": i, "name": f"Chaîne test {i:03d}", "category_id": str(1 + i % 2)} for i in range(130)]
            else:
                payload = []
            data = json.dumps(payload).encode("utf-8")
        else:
            status, data = 404, b'not found'
        self.send_response(status)
        self.send_header("Content-Type", kind)
        if parts.path == "/compressed.m3u":
            self.send_header("Content-Encoding", "gzip")
            data = gzip.compress(data)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


class ParsingTests(unittest.TestCase):
    def test_m3u_quotes_unicode_and_duplicate(self):
        entries = parse_m3u(PLAYLIST + '#EXTINF:-1,Duplicate\nhttp://example.invalid/live/one\n')
        self.assertEqual(len(entries), 2)
        self.assertEqual(entries[0]["category"], "Infos, France")
        self.assertEqual(entries[0]["name"], "Chaîne de test & culture")

    def test_relative_url_and_extgrp(self):
        entries = parse_m3u('#EXTM3U\n#EXTINF:-1 tvg-name="Name"\n#EXTGRP:Local\n../a.ts\n', 'https://provider.invalid/lists/file.m3u')
        self.assertEqual(entries[0]["url"], 'https://provider.invalid/a.ts')
        self.assertEqual(entries[0]["category"], 'Local')

    def test_invalid_html_empty_and_hls(self):
        for content in ('<html>error</html>', '#EXTM3U\n', '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1\nvideo.m3u8'):
            with self.subTest(content=content), self.assertRaises(SourceError):
                parse_m3u(content)

    def test_non_http_entries_skipped(self):
        entries = parse_m3u('#EXTM3U\n#EXTINF:-1,Unsafe\njavascript:alert(1)\n#EXTINF:-1,Valid\nhttps://a.invalid/channel\n')
        self.assertEqual(len(entries), 1)

    def test_xtream_paths(self):
        self.assertEqual(xtream_base('example.invalid:8080/xtream/player_api.php?username=x'), 'http://example.invalid:8080/xtream/')

    @unittest.skipUnless(os.name == 'nt', 'Windows DPAPI')
    def test_windows_encryption_roundtrip(self):
        secret = 'secret-password-é'.encode('utf-8')
        encrypted = dpapi(secret)
        self.assertNotIn(secret, encrypted)
        self.assertEqual(dpapi(encrypted, decrypt=True), secret)


class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.provider = ThreadingHTTPServer(('127.0.0.1', 0), Provider)
        threading.Thread(target=cls.provider.serve_forever, daemon=True).start()
        cls.provider_url = f'http://127.0.0.1:{cls.provider.server_port}'

    @classmethod
    def tearDownClass(cls):
        cls.provider.shutdown()
        cls.provider.server_close()

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / 'sources.bin'
        self.store = SourceStore(self.path)
        self.app = LocalServer(('127.0.0.1', 0), self.store)
        threading.Thread(target=self.app.serve_forever, daemon=True).start()
        self.base = f'http://127.0.0.1:{self.app.server_port}'

    def tearDown(self):
        self.app.shutdown()
        self.app.server_close()
        self.temp.cleanup()

    def call(self, path='/api/sources', payload=None, headers=None):
        request = Request(self.base + path, data=json.dumps(payload).encode() if payload is not None else None, headers={'Content-Type':'application/json', **(headers or {})})
        try:
            with urlopen(request, timeout=10) as response:
                return response.status, json.load(response)
        except HTTPError as error:
            return error.code, json.load(error)

    def m3u(self, path='/playlist.m3u'):
        return {'name':'Test M3U', 'type':'m3u', 'url':self.provider_url + path}

    def xtream(self, password='test p&ss+#'):
        return {'name':'Test Xtream', 'type':'xtream', 'server':self.provider_url+'/xtream', 'username':'test user&', 'password':password}

    def test_m3u_import_store_redaction_and_restart(self):
        status, body = self.call(payload=self.m3u())
        self.assertEqual(status, 201, body)
        source_id = body['source']['id']
        self.assertEqual(body['source']['channelCount'], 2)
        _, channels = self.call(f'/api/sources/{source_id}/channels')
        self.assertEqual(channels['items'][1]['name'], 'Film <test>')
        self.assertNotIn('url', json.dumps(channels))
        self.assertNotIn('credentials', json.dumps(self.call()[1]))
        self.assertNotIn(b'example.invalid', self.path.read_bytes())
        restored = SourceStore(self.path)
        self.assertEqual(restored.get(source_id)['channels'][0]['name'], 'Chaîne de test & culture')

    def test_gzip_and_relative(self):
        for path in ('/compressed.m3u', '/relative.m3u'):
            status, body = self.call(payload=self.m3u(path))
            self.assertEqual(status, 201, body)

    def test_local_file(self):
        status, body = self.call(payload={'type':'m3u','name':'Fichier local','text':PLAYLIST})
        self.assertEqual(status, 201, body)
        self.assertEqual(body['source']['host'], 'Fichier local')

    def test_xtream_pagination_search_and_category(self):
        status, body = self.call(payload=self.xtream())
        self.assertEqual(status, 201, body)
        self.assertEqual(body['source']['channelCount'], 130)
        source_id = body['source']['id']
        _, page = self.call(f'/api/sources/{source_id}/channels?page=3')
        self.assertEqual(len(page['items']), 30)
        _, page = self.call(f'/api/sources/{source_id}/channels?q=129')
        self.assertEqual(page['total'], 1)
        self.assertEqual(page['items'][0]['name'], 'Chaîne test 129')
        from urllib.parse import urlencode
        _, page = self.call(f'/api/sources/{source_id}/channels?'+urlencode({'category':'Cinéma'}))
        self.assertEqual(page['total'], 65)
        self.assertNotIn('test p&ss+#', json.dumps(body))
        self.assertNotIn(b'test p&ss+#', self.path.read_bytes())

    def test_auth_failure_and_expired_do_not_persist(self):
        for password in ('wrong', 'expired'):
            status, body = self.call(payload=self.xtream(password))
            self.assertIn(status, (401,403), body)
        self.assertEqual(self.call()[1]['sources'], [])
        self.assertFalse(self.path.exists())

    def test_invalid_playlist_does_not_replace_existing(self):
        self.call(payload=self.m3u())
        original = self.path.read_bytes()
        for path in ('/invalid','/hls.m3u8','/not-found'):
            status, body = self.call(payload=self.m3u(path))
            self.assertGreaterEqual(status, 400, body)
        self.assertEqual(original, self.path.read_bytes())

    def test_refresh_duplicate_and_remove(self):
        _, body = self.call(payload=self.m3u())
        source_id = body['source']['id']
        self.call(payload=self.m3u())
        self.assertEqual(len(self.call()[1]['sources']), 1)
        _, refreshed = self.call(f'/api/sources/{source_id}/refresh', {})
        self.assertEqual(refreshed['source']['id'], source_id)
        status, result = self.call(f'/api/sources/{source_id}/remove', {})
        self.assertEqual(status, 200, result)
        self.assertEqual(self.call()[1]['sources'], [])

    def test_cross_origin_and_invalid_payload(self):
        self.assertEqual(self.call(payload=self.m3u(), headers={'Origin':'https://evil.invalid'})[0], 403)
        self.assertEqual(self.call(payload=self.m3u(), headers={'Host':'evil.invalid'})[0], 403)
        self.assertEqual(self.call(payload=self.m3u(), headers={'Content-Type':'text/plain'})[0], 415)
        self.assertEqual(self.call(payload=[])[0], 400)


if __name__ == '__main__':
    unittest.main()
