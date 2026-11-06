import json
import shutil
import subprocess
import tempfile
import threading
import time
import unittest
from unittest.mock import patch,Mock
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from urllib.request import urlopen
from server import SourceError
from playback import Playback,duration


class PlaybackTests(unittest.TestCase):
    def test_duration(self):
        self.assertEqual(duration({'duration':'01:02:03'}),3723)
        self.assertEqual(duration({'duration_secs':'80'}),80)
        self.assertIsNone(duration({'duration_secs':'nan'}))

    def test_media_duration_overrides_incorrect_provider_metadata(self):
        with tempfile.TemporaryDirectory() as folder:
            player=Playback(None,None,folder,SourceError)
            with patch('playback.shutil.which',return_value='ffprobe'),patch('playback.subprocess.run',return_value=Mock(returncode=0,stdout=b'{"format":{"duration":"5358.0585"}}')):
                self.assertAlmostEqual(player.media_duration('http://example.test/video',86),5358.0585)
            with patch('playback.subprocess.run',side_effect=subprocess.TimeoutExpired('ffprobe',20)):
                self.assertEqual(player.media_duration('http://example.test/video',86),86)

    def test_failed_encoder_is_error_even_after_manifest_created(self):
        with tempfile.TemporaryDirectory() as folder:
            folder=Path(folder);(folder/'index.m3u8').write_text('#EXTM3U')
            player=Playback(None,None,folder,SourceError)
            player.sessions['test']={'folder':folder,'process':Mock(poll=Mock(return_value=1)),'created':time.monotonic()}
            self.assertEqual(player.status('test')['state'],'error')

    def test_invalid_seek_and_kind(self):
        with tempfile.TemporaryDirectory() as folder:
            p=Playback(None,None,Path(folder)/'runtime',SourceError)
            with self.assertRaises(SourceError):p.start({'offset':float('nan')})

    def test_start_waits_for_reserve_and_accepts_short_complete_video(self):
        with tempfile.TemporaryDirectory() as folder:
            folder=Path(folder);player=Playback(None,None,folder,SourceError)
            player.sessions['test']={'folder':folder,'process':Mock(poll=Mock(return_value=None)),'created':time.monotonic(),'live':False}
            manifest=folder/'index.m3u8'
            manifest.write_text('#EXTM3U\n'+('#EXTINF:2.0,\nseg.ts\n'*4))
            self.assertEqual(player.status('test')['state'],'preparing')
            manifest.write_text('#EXTM3U\n'+('#EXTINF:2.0,\nseg.ts\n'*5))
            self.assertEqual(player.status('test')['state'],'ready')
            player.sessions['test']['live']=True
            self.assertEqual(player.status('test')['state'],'preparing')
            manifest.write_text('#EXTM3U\n'+('#EXTINF:2.0,\nseg.ts\n'*6))
            self.assertEqual(player.status('test')['state'],'ready')
            manifest.write_text('#EXTM3U\n#EXTINF:2.0,\nseg.ts\n#EXT-X-ENDLIST')
            self.assertEqual(player.status('test')['state'],'ready')

    @unittest.skipUnless(shutil.which('ffmpeg'),'FFmpeg requis')
    def test_actual_hls_encoding_stop_and_session_replacement(self):
        with tempfile.TemporaryDirectory() as folder:
            folder=Path(folder)
            subprocess.run([shutil.which('ffmpeg'),'-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc=size=160x90:rate=12','-f','lavfi','-i','sine=frequency=440:sample_rate=44100','-t','7','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart',str(folder/'sample.mp4')],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,creationflags=subprocess.CREATE_NO_WINDOW if __import__('os').name=='nt' else 0)
            class Fixture(SimpleHTTPRequestHandler):
                def __init__(self,*a,**kw):super().__init__(*a,directory=str(folder),**kw)
                def log_message(self,*a):pass
            server=ThreadingHTTPServer(('127.0.0.1',0),Fixture)
            threading.Thread(target=server.serve_forever,daemon=True).start()
            player=Playback(None,None,folder/'runtime',SourceError)
            player.resolve=lambda _: (f'http://127.0.0.1:{server.server_port}/sample.mp4','Vidéo de test',False,7)
            try:
                result=player.start({})
                deadline=time.monotonic()+15
                while player.status(result['token'])['state']=='preparing' and time.monotonic()<deadline:time.sleep(.1)
                self.assertEqual(player.status(result['token'])['state'],'ready')
                session=player.get(result['token'])
                self.assertAlmostEqual(result['duration'],7,delta=.3)
                manifest=(session['folder']/'index.m3u8').read_text()
                self.assertIn('#EXTM3U',manifest)
                self.assertNotIn('http',manifest)
                self.assertTrue(list(session['folder'].glob('seg*.ts')))
                second=player.start({'offset':2})
                self.assertIsNotNone(session['process'].poll())
                self.assertFalse(session['folder'].exists())
                self.assertEqual(second['offset'],2)
                player.stop(second['token'])
                self.assertFalse(player.sessions)
            finally:player.stop_all();server.shutdown();server.server_close()
