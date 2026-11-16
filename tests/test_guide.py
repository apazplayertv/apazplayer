import base64
import unittest
from types import SimpleNamespace
from guide import Guide, programmes, text


class GuideTest(unittest.TestCase):
    def test_programmes_use_real_timestamps_and_decode_provider_text(self):
        title = base64.b64encode("Journal du soir".encode()).decode()
        current, following = programmes([
            {"title": "Futur", "start_timestamp": 200, "stop_timestamp": 300},
            {"title": title, "start_timestamp": 100, "stop_timestamp": 200},
            {"title": "Sans heure", "start": "2026-11-07 12:00:00"}], 150)
        self.assertEqual(current["title"], "Journal du soir")
        self.assertEqual(following["title"], "Futur")
        self.assertEqual(text("Une émission"), "Une émission")
        self.assertEqual(programmes([], 150), (None, None))

    def test_empty_guide_is_cached_and_no_credentials_or_urls_are_returned(self):
        source = {"id": "source", "type": "xtream", "credentials": {"password": "secret"},
                  "channels": [{"id": "channel", "name": "TF1", "providerId": "123", "url": "http://secret"}]}
        calls = []
        def api(*args, **kwargs):
            calls.append(kwargs)
            return {"epg_listings": []}
        guide = Guide(SimpleNamespace(get=lambda _: source), SimpleNamespace(api=api), Exception)
        result = guide.get("source", "channel")
        self.assertFalse(result["available"])
        self.assertEqual(result["channel"], "TF1")
        self.assertNotIn("secret", str(result))
        self.assertEqual(result, guide.get("source", "channel"))
        self.assertEqual(len(calls), 1)
        self.assertEqual(calls[0], {"stream_id": "123", "limit": 4})

    def test_m3u_without_guide_does_not_call_xtream_api(self):
        source = {"type": "m3u", "channels": [{"id": "channel", "name": "M6"}]}
        guide = Guide(SimpleNamespace(get=lambda _: source), None, Exception)
        self.assertFalse(guide.get("source", "channel")["available"])
