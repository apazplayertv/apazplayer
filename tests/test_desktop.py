import json
import os
import unittest
from email.message import Message
from types import SimpleNamespace
from unittest.mock import patch
from server import Handler, SourceError, load_source


class DesktopTests(unittest.TestCase):
    def handler(self, **headers):
        handler = Handler.__new__(Handler)
        handler.server = SimpleNamespace(server_port=43123, mobile=None)
        handler.headers = Message()
        handler.headers['Host'] = '127.0.0.1:43123'
        for name, value in headers.items():
            handler.headers[name.replace('_', '-')] = value
        return handler

    def test_private_desktop_api_requires_its_session_secret(self):
        with patch.dict(os.environ, {'APAZ_DESKTOP_TOKEN': 'private-test-token'}):
            for headers in [{}, {'X_Apaz_Desktop': 'incorrect'}, {'Cookie': 'apaz-desktop=incorrect'}]:
                with self.subTest(headers=headers), self.assertRaises(SourceError):
                    self.handler(**headers).guard()
            self.handler(X_Apaz_Desktop='private-test-token').guard()
            self.handler(Cookie='apaz-desktop=private-test-token').guard()
            with self.assertRaises(SourceError):
                self.handler(X_Apaz_Desktop='private-test-token', Origin='https://untrusted.example').guard()

    def test_xtream_playlist_link_imports_catalogues_without_get_php(self):
        requests = []

        def download(url, deadline=None):
            requests.append(url)
            if 'action=get_live_streams' in url:
                result = [{'stream_id': 17, 'name': 'Test channel'}]
            elif 'action=get_live_categories' in url:
                result = []
            else:
                result = {'user_info': {'auth': 1, 'status': 'Active'}}
            return json.dumps(result).encode(), url, 'utf-8'

        with patch.dict(os.environ, {'APAZ_DESKTOP_TOKEN': 'private-test-token'}):
            source = load_source({'type': 'm3u', 'name': 'Test', 'url': 'http://provider.example/get.php?username=user&password=a%26b&type=m3u_plus&output=ts'}, download)
        self.assertEqual(source['type'], 'xtream')
        self.assertEqual(source['credentials']['password'], 'a&b')
        self.assertEqual(len(source['channels']), 1)
        self.assertTrue(all('/player_api.php?' in url for url in requests))


if __name__ == '__main__':
    unittest.main()
