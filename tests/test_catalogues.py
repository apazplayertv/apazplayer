import json
import tempfile
import unittest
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
