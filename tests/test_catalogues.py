import json
import tempfile
import unittest
import threading
import gzip
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest.mock import patch
from urllib.parse import urlsplit, parse_qs
from pathlib import Path
from test_sources import SourceStore, SourceError
from server import decode_text
from catalogues import Libraries


class CatalogueTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.store = SourceStore(Path(self.tmp.name)/'sources.bin')
        self.meta = self.store.add({'type':'xtream','name':'Test','host':'test','credentials':{'server':'http://provider.invalid/','username':'private','password':'secret'},'channels':[],'warnings':[]})
        self.calls = []
        def download(url):
            from urllib.parse import parse_qs, urlsplit
            action = parse_qs(urlsplit(url).query)['action'][0]
            self.calls.append(action)
            if action in ('get_vod_categories','get_series_categories'):
                result = [{'category_id':'1','category_name':'Cinéma'}]
            elif action in ('get_vod_streams','get_series'):
                result = [{'stream_id':i,'series_id':i,'name':f'Été <test> {i:03d}','category_id':'1','stream_icon':'http://private.invalid/image.jpg','year':'2025'} for i in range(80)]
            elif action == 'get_vod_info':
                result = {'info':{'plot':'Synopsis <test>','cast':'Acteur','duration':'1 h'},'movie_data':{'direct_source':'SECRET'}}
            else:
                result = {'info':{'plot':'Série'},'episodes':{'2':[{'id':3,'episode_num':2,'title':'Final','direct_source':'SECRET'}],'1':[{'id':2,'episode_num':2,'title':'Suite'},{'id':1,'episode_num':1,'title':'Début'}]}}
            return json.dumps(result).encode(), url, 'utf-8'
        self.libraries = Libraries(self.store, download, decode_text, SourceError)
        self.sid = self.meta['id']

    def tearDown(self):
        self.tmp.cleanup()

    def test_page_search_cache_persistence_and_redaction(self):
        page = self.libraries.page(self.sid,'movies',{})
        self.assertEqual(page['total'],80)
        self.assertEqual(len(page['items']),36)
        self.assertEqual(len(self.libraries.page(self.sid,'movies',{'page':['3']})['items']),8)
        self.assertEqual(self.libraries.page(self.sid,'movies',{'q':['ete <test> 079']})['total'],1)
        self.assertEqual(self.calls.count('get_vod_streams'),1)
        self.assertNotIn('private',json.dumps(page))
        self.assertNotIn('providerId',json.dumps(page))
        self.assertEqual(len(SourceStore(self.store.path).get(self.sid)['libraries']['movies']['items']),80)

    def test_movie_details_only_safe_fields(self):
        item = self.libraries.page(self.sid,'movies',{})['items'][0]
        detail = self.libraries.detail(self.sid,'movies',item['id'])
        self.assertEqual(detail['plot'],'Synopsis <test>')
        self.assertNotIn('SECRET',json.dumps(detail))

    def test_series_order_and_episodes(self):
        item=self.libraries.page(self.sid,'series',{})['items'][0]
        detail=self.libraries.detail(self.sid,'series',item['id'])
        self.assertEqual([s['number'] for s in detail['seasons']],['1','2'])
        self.assertEqual(detail['seasons'][0]['episodes'][0]['title'],'Début')
        self.assertNotIn('SECRET',json.dumps(detail))
        self.libraries.detail(self.sid,'series',item['id'])
        self.assertEqual(self.calls.count('get_series_info'),1)

    def test_invalid_provider_data_not_committed(self):
        self.libraries.api=lambda *a,**kw: {'error':'invalid'}
        with self.assertRaises(SourceError):self.libraries.page(self.sid,'movies',{})
        self.assertNotIn('libraries', self.store.get(self.sid))

    def test_invalid_page_and_unknown_title(self):
        with self.assertRaises(SourceError):self.libraries.page(self.sid,'movies',{'page':['abc']})
        with self.assertRaises(SourceError):self.libraries.detail(self.sid,'movies','unknown')

    def wait_import(self, libraries=None):
        libraries = libraries or self.libraries
        thread = libraries.jobs.get((self.sid, 'movies'))
        if thread:
            thread.join(5)
            self.assertFalse(thread.is_alive(), 'Background import did not finish')

    def test_real_gzip_download_over_limit_falls_back_to_small_category_requests(self):
        calls=[]
        class Provider(BaseHTTPRequestHandler):
            def log_message(self,*args):
                pass
            def do_GET(self):
                query=parse_qs(urlsplit(self.path).query)
                action=query['action'][0]
                category=query.get('category_id',[None])[0]
                calls.append((action,category))
                if action=='get_vod_categories':
                    value=[{'category_id':'1','category_name':'Action'},{'category_id':'2','category_name':'Drame'}]
                elif category:
                    value=[{'stream_id':category,'name':'Film '+category,'category_id':category}]
                else:
                    value=[{'stream_id':'1','name':'Film 1','plot':'x'*4096}]
                data=gzip.compress(json.dumps(value).encode())
                self.send_response(200)
                self.send_header('Content-Encoding','gzip')
                self.send_header('Content-Type','application/json')
                self.end_headers()
                self.wfile.write(data)
        provider=ThreadingHTTPServer(('127.0.0.1',0),Provider)
        thread=threading.Thread(target=provider.serve_forever,daemon=True)
        thread.start()
        source=self.store.get(self.sid)
        self.store.commit([{**source,'credentials':{**source['credentials'],'server':f'http://127.0.0.1:{provider.server_port}/'}}])
        from server import download
        self.libraries.download=download
        try:
            with patch('server.MAX_BYTES',1024):
                self.libraries.page(self.sid,'movies',{})
                self.wait_import()
                page=self.libraries.page(self.sid,'movies',{})
                self.assertEqual(page['total'],2)
                self.assertEqual(page['import']['status'],'complete')
                self.assertIn(('get_vod_streams','1'),calls)
                self.assertIn(('get_vod_streams','2'),calls)
        finally:
            provider.shutdown()
            provider.server_close()
            thread.join(3)

    def large_api(self, failures=None, block=None):
        calls = []
        failures = failures or set()
        def api(source, action, **extra):
            calls.append((action, extra.get('category_id')))
            if action == 'get_vod_categories':
                return [{'category_id':'1','category_name':'Action'},{'category_id':'2','category_name':'Comédie'}]
            if action == 'get_vod_streams':
                category = extra.get('category_id')
                if category is None:
                    raise SourceError('Over 64 MiB', 'too_large', 413)
                if category == '2' and block:
                    block[0].set()
                    block[1].wait(5)
                if category in failures:
                    raise SourceError('Provider temporarily unavailable', 'provider_http', 502)
                return [{'stream_id':int(category),'name':'Film '+category,'category_id':category,'stream_icon':'http://private.invalid/poster.jpg'}, {'stream_id':1,'name':'Film 1','category_id':'1'}]
            raise AssertionError(action)
        return api, calls

    def test_large_catalogue_becomes_browsable_before_import_finishes(self):
        entered, release = threading.Event(), threading.Event()
        api, calls = self.large_api(block=(entered,release))
        self.libraries.api = api
        try:
            self.libraries.page(self.sid,'movies',{})
            self.assertTrue(entered.wait(3))
            partial = self.libraries.page(self.sid,'movies',{})
            self.assertEqual(partial['import']['status'],'loading')
            self.assertEqual(partial['import']['processed'],1)
            self.assertEqual(partial['total'],1)
            self.assertEqual(partial['items'][0]['name'],'Film 1')
            self.assertNotIn('credentials',json.dumps(partial))
            self.assertNotIn('private.invalid',json.dumps(partial))
        finally:
            release.set()
            self.wait_import()
        complete = self.libraries.page(self.sid,'movies',{})
        self.assertEqual(complete['import']['status'],'complete')
        self.assertEqual(complete['total'],2)
        self.assertEqual(len({i['id'] for i in complete['items']}),2)
        self.assertEqual(calls.count(('get_vod_streams',None)),1)
        self.assertEqual(len(SourceStore(self.store.path).get(self.sid)['libraries']['movies']['items']),2)

    def test_failed_categories_keep_received_titles_and_retry_only_missing_categories(self):
        api, calls = self.large_api(failures={'2'})
        self.libraries.api = api
        self.libraries.page(self.sid,'movies',{})
        self.wait_import()
        partial = self.libraries.page(self.sid,'movies',{})
        self.assertEqual(partial['total'],1)
        self.assertEqual(partial['import']['status'],'partial')
        self.assertEqual(partial['import']['failedCount'],1)
        original_id=partial['items'][0]['id']
        working, retry_calls = self.large_api()
        self.libraries.api = working
        self.libraries.page(self.sid,'movies',{'retry':['1']})
        self.wait_import()
        complete=self.libraries.page(self.sid,'movies',{})
        self.assertEqual(complete['total'],2)
        self.assertEqual(complete['import']['status'],'complete')
        self.assertIn(original_id,[i['id'] for i in complete['items']])
        self.assertEqual(retry_calls,[('get_vod_streams','2')])

    def test_restart_resumes_from_checkpoint_and_stale_import_cannot_overwrite_refresh(self):
        api, calls = self.large_api()
        self.libraries.api = api
        self.libraries.page(self.sid,'movies',{})
        self.wait_import()
        source=self.store.get(self.sid)
        library=source['libraries']['movies']
        checkpoint={**library,'items':library['items'][:1],'import':{**library['import'],'status':'loading','next':1,'processed':1}}
        self.store.commit([{**source,'libraries':{'movies':checkpoint}}])
        restarted=Libraries(SourceStore(self.store.path),None,decode_text,SourceError)
        restarted.api=api
        calls.clear()
        restarted.page(self.sid,'movies',{})
        self.wait_import(restarted)
        self.assertEqual(restarted.page(self.sid,'movies',{})['total'],2)
        self.assertEqual(calls,[('get_vod_streams','2')])

        entered, release=threading.Event(), threading.Event()
        self.libraries.api,_=self.large_api(block=(entered,release))
        self.store.commit([{**source,'libraries':{}}])
        try:
            self.libraries.page(self.sid,'movies',{})
            self.assertTrue(entered.wait(3))
            self.store.commit([{**source,'libraries':{}}])
        finally:
            release.set()
            self.wait_import()
        self.assertEqual(self.store.get(self.sid)['libraries'],{})
