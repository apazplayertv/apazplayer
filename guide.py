"""Guide ponctuel Xtream, sans téléchargement massif ni adresse publique de flux."""
import base64
import time
import threading
from collections import OrderedDict
from datetime import datetime


def text(value):
    value = str(value or "")
    try:
        decoded = base64.b64decode(value, validate=True).decode("utf-8")
        return decoded if decoded and all(c.isprintable() or c in "\n\r\t" for c in decoded) else value
    except (ValueError, UnicodeError):
        return value


def timestamp(value):
    try:
        return int(float(value))
    except (ValueError, TypeError):
        try:
            # Sans fuseau, une date du fournisseur est ambiguë : ne pas inventer l'heure.
            date = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
            return int(date.timestamp()) if date.tzinfo else 0
        except ValueError:
            return 0


def programmes(rows, now):
    entries = []
    for row in rows if isinstance(rows, list) else []:
        if not isinstance(row, dict):
            continue
        start = timestamp(row.get("start_timestamp") or row.get("start"))
        end = timestamp(row.get("stop_timestamp") or row.get("end_timestamp") or row.get("end"))
        if start <= 0 or end <= start:
            continue
        entries.append({"title": text(row.get("title")), "description": text(row.get("description")), "start": start, "end": end})
    entries.sort(key=lambda p: p["start"])
    current = next((p for p in entries if p["start"] <= now < p["end"]), None)
    following = next((p for p in entries if p["start"] >= (current["end"] if current else now)), None)
    return current, following


def past_programmes(rows, now, archive_days):
    if archive_days <= 0:
        return []
    cutoff = now - archive_days * 86400
    entries = []
    for row in rows if isinstance(rows, list) else []:
        if not isinstance(row, dict):
            continue
        start = timestamp(row.get("start_timestamp") or row.get("start"))
        end = timestamp(row.get("stop_timestamp") or row.get("end_timestamp") or row.get("end"))
        if start <= 0 or end <= start or end > now or start < cutoff:
            continue
        entries.append({"title": text(row.get("title")), "description": text(row.get("description")), "start": start, "end": end})
    entries.sort(key=lambda p: p["start"], reverse=True)
    return entries[:12]


class Guide:
    def __init__(self, store, libraries, error):
        self.store, self.libraries, self.error = store, libraries, error
        self.cache, self.lock = OrderedDict(), threading.Lock()

    def channel(self, source_id, item_id):
        source = self.store.get(source_id)
        item = next((c for c in source["channels"] if c["id"] == item_id), None)
        if not item:
            raise self.error("Chaîne introuvable.", "not_found", 404)
        return source, item

    def get(self, source_id, item_id):
        source, channel = self.channel(source_id, item_id)
        key = (source_id, item_id, source.get("updatedAt"))
        with self.lock:
            cached = self.cache.get(key)
            if cached and cached[0] > time.monotonic():
                return cached[1]
        archive_days = int(channel.get("archiveDays") or 0) if channel.get("archive") else 0
        result = {"channel": channel["name"], "available": False, "now": None, "next": None,
                  "archive": bool(archive_days > 0), "archiveDays": archive_days, "catchup": [],
                  "message": "Le fournisseur ne fournit pas de guide pour cette chaîne."}
        if source["type"] == "xtream" and channel.get("providerId"):
            response = self.libraries.api(source, "get_short_epg", stream_id=channel["providerId"], limit=4)
            now = time.time()
            current, following = programmes(response.get("epg_listings", []) if isinstance(response, dict) else [], now)
            catchup = []
            if archive_days > 0:
                try:
                    full = self.libraries.api(source, "get_simple_data_table", stream_id=channel["providerId"])
                    catchup = past_programmes(full.get("epg_listings", []) if isinstance(full, dict) else [], now, archive_days)
                except Exception:
                    catchup = []
            result.update(now=current, next=following, catchup=catchup, available=bool(current or following or catchup))
        with self.lock:
            self.cache[key] = (time.monotonic() + 120, result)
            self.cache.move_to_end(key)
            while len(self.cache) > 200:
                self.cache.popitem(last=False)
        return result

    def batch(self, source_id, item_ids):
        out = {}
        try:
            source = self.store.get(source_id)
        except Exception:
            return out
        if source.get("type") != "xtream":
            return out
        by_id = {c["id"]: c for c in source.get("channels", [])}
        for item_id in item_ids[:20]:
            ch = by_id.get(item_id)
            if not ch or not ch.get("providerId"):
                continue
            key = (source_id, item_id, source.get("updatedAt"))
            with self.lock:
                cached = self.cache.get(key)
                if cached and cached[0] > time.monotonic():
                    out[item_id] = {"now": cached[1].get("now"), "next": cached[1].get("next")}
                    continue
            try:
                response = self.libraries.api(source, "get_short_epg", stream_id=ch["providerId"], limit=2)
                current, following = programmes(response.get("epg_listings", []) if isinstance(response, dict) else [], time.time())
                out[item_id] = {"now": current, "next": following}
                if current or following:
                    archive_days = int(ch.get("archiveDays") or 0) if ch.get("archive") else 0
                    entry = {"channel": ch["name"], "available": True, "now": current, "next": following,
                             "archive": bool(archive_days > 0), "archiveDays": archive_days, "catchup": [],
                             "message": ""}
                    with self.lock:
                        self.cache[key] = (time.monotonic() + 120, entry)
                        self.cache.move_to_end(key)
                        while len(self.cache) > 200:
                            self.cache.popitem(last=False)
            except Exception:
                continue
        return out
