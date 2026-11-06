import http.client
import tempfile
import threading
import unittest
from pathlib import Path
from server import LocalServer,SourceStore
from mobile_access import MobileAccess


class MobileTests(unittest.TestCase):
    def setUp(self):
        self.folder=tempfile.TemporaryDirectory()
        self.server=LocalServer(('127.0.0.1',0),SourceStore(Path(self.folder.name)/'sources.bin'), '192.168.1.20')
        parent=self.server.RequestHandlerClass
        class Phone(parent):
            def __init__(self,request,address,server):super().__init__(request,('192.168.1.21',address[1]),server)
        self.server.RequestHandlerClass=Phone
        threading.Thread(target=self.server.serve_forever,daemon=True).start()

    def tearDown(self):
        self.server.shutdown();self.server.server_close();self.folder.cleanup()

    def call(self,path='/',method='GET',body=None,headers=None):
        connection=http.client.HTTPConnection('127.0.0.1',self.server.server_port,timeout=5)
        connection.request(method,path,body,{'Host':f'192.168.1.20:{self.server.server_port}',**(headers or {})})
        r=connection.getresponse();result=(r.status,dict(r.getheaders()),r.read());connection.close();return result

    def test_pair_cookie_and_guards(self):
        self.assertEqual(self.call()[0],200)
        self.assertEqual(self.call()[1]['Referrer-Policy'],'same-origin')
        self.assertEqual(self.call('/api/sources')[0],401)
        self.assertEqual(self.call('/index.html','HEAD')[0],401)
        self.assertEqual(self.call('/mobile-pair')[0],403)
        status,headers,_=self.call('/pair','POST','code='+self.server.mobile.code,{'Content-Type':'application/x-www-form-urlencoded'})
        self.assertEqual(status,303)
        self.assertIn('HttpOnly',headers['Set-Cookie']);self.assertIn('SameSite=Strict',headers['Set-Cookie'])
        cookie=headers['Set-Cookie'].split(';')[0]
        self.assertEqual(self.call('/api/sources',headers={'Cookie':cookie})[0],200)
        self.assertEqual(self.call('/api/sources',headers={'Cookie':cookie,'Host':'evil.invalid'})[0],403)
        self.assertEqual(self.call('/api/sources',headers={'Cookie':cookie,'Origin':'http://evil.invalid'})[0],403)
        self.assertEqual(self.call('/api/sources',headers={'Cookie':cookie,'Origin':'null'})[0],403)
        self.assertEqual(self.call('/api/shutdown','POST','{}',{'Cookie':cookie,'Content-Type':'application/json'})[0],403)

    def test_code_expiry_rate_limit_and_session_expiry(self):
        access=self.server.mobile
        access.code_expires=0
        self.assertFalse(access.pair('phone',access.code))
        access.renew()
        for _ in range(5):self.assertFalse(access.pair('other','incorrect'))
        self.assertFalse(access.pair('other',access.code))
        self.assertTrue(access.authenticated('apaz_mobile='+access.token))
        access.expires=0
        self.assertFalse(access.authenticated('apaz_mobile='+access.token))
        access.renew()
        self.assertTrue(access.pair('new',access.code))

    def test_only_explicit_private_addresses(self):
        for host in ['0.0.0.0','127.0.0.1','8.8.8.8','169.254.1.2','::1']:
            with self.assertRaises(ValueError):MobileAccess(host)
