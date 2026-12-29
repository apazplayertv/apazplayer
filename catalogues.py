"""Catalogues Xtream : import à la demande et fiches sans identifiants exposés."""
import hashlib
import json
import re
import threading
import time
import unicodedata
import uuid
from urllib.parse import urlencode


def added_at(row):
    for key in ('added', 'last_modified'):
        try:
            value = int(float(row.get(key) or 0))
        except (TypeError, ValueError, OverflowError):
            continue
        if value > 0:
            return value
    return 0


def normalized(value):
    return ''.join(c for c in unicodedata.normalize('NFD', str(value).casefold()) if not unicodedata.combining(c))


class Libraries:
    def __init__(self, store, download, decode, error):
        self.store, self.download, self.decode, self.error = store, download, decode, error
        self.lock = threading.RLock()
        self.details = {}
        self.catalogue_locks = {}
        self.jobs = {}

    def catalogue_lock(self, source_id, kind):
        with self.lock:
            return self.catalogue_locks.setdefault((source_id, kind), threading.RLock())

    @staticmethod
    def compact_item(source_id, kind, row, categories):
        if not isinstance(row, dict):
            return None
        provider_id = row.get('stream_id' if kind == 'movies' else 'series_id')
        if provider_id is None:
            return None
        provider_id = str(provider_id)
        return {'id': hashlib.sha256((source_id+'\0'+kind+'\0'+provider_id).encode()).hexdigest()[:24], 'providerId': provider_id, 'name': str(row.get('name') or 'Sans titre'), 'category': categories.get(str(row.get('category_id')), 'Autres'), 'year': str(row.get('year') or row.get('releaseDate') or row.get('release_date') or '')[:10], 'rating': str(row.get('rating') or ''), 'poster': str(row.get('stream_icon') or row.get('cover') or ''), 'extension': str(row.get('container_extension') or 'mp4'), 'added': added_at(row)}

    def start_partitioned(self, source, kind, previous=None, retry=False):
        key = (source['id'], kind)
        if key in self.jobs and self.jobs[key].is_alive():
            return self.store.get(source['id'])['libraries'][kind]
        old = (previous or {}).get('import', {})
        tasks = old.get('categories', [])
        if retry and old.get('failed'):
            tasks = old['failed']
        state = {'token': uuid.uuid4().hex, 'status': 'loading', 'categories': tasks, 'next': 0 if retry else old.get('next', 0), 'failed': [] if retry else old.get('failed', []), 'processed': 0 if retry else old.get('processed', 0), 'total': len(tasks), 'message': 'Préparation de l’import par catégories…'}
        library = {'items': list((previous or {}).get('items', [])), 'warning': '', 'loadedAt': 0, 'import': state}
        with self.store.lock:
            current = self.store.get(source['id'])
            updated = {**current, 'libraries': {**current.get('libraries', {}), kind: library}}
            self.store.commit([updated if s['id'] == source['id'] else s for s in self.store.sources])
        thread = threading.Thread(target=self.partitioned_import, args=(source, kind, library), daemon=True)
        self.jobs[key] = thread
        thread.start()
        return library

    def partitioned_import(self, source, kind, initial):
        state = {**initial['import'], 'failed': list(initial['import']['failed'])}
        items = list(initial['items'])
        seen = {i['providerId'] for i in items}
        last_checkpoint = time.monotonic()
        published_count = len(items)
        def publish():
            with self.store.lock:
                current = self.store.get(source['id'])
                existing = current.get('libraries', {}).get(kind, {})
                if current['credentials'] != source['credentials'] or existing.get('import', {}).get('token') != state['token']:
                    return False
                snapshot = {'items': list(items), 'warning': state.get('warning', ''), 'loadedAt': time.time(), 'import': {**state, 'failed': list(state['failed'])}}
                updated = {**current, 'libraries': {**current.get('libraries', {}), kind: snapshot}}
                self.store.commit([updated if s['id'] == source['id'] else s for s in self.store.sources])
                return True
        try:
            if not state['categories']:
                values = self.api(source, 'get_vod_categories' if kind == 'movies' else 'get_series_categories')
                categories = {}
                if isinstance(values, list):
                    categories = {str(c['category_id']): str(c.get('category_name') or 'Autres') for c in values if isinstance(c, dict) and c.get('category_id') is not None}
                if not categories:
                    raise self.error('Le fournisseur ne permet pas de fractionner ce catalogue. Les catégories sont indisponibles.', 'invalid_categories', 502)
                state['categories'] = [{'id': key, 'name': value} for key, value in categories.items()]
                state['total'] = len(categories)
                state['message'] = 'Chargement des catégories…'
                if not publish():
                    return
            categories = {c['id']: c['name'] for c in state['categories']}
            # Rows are downloaded and compacted one category at a time. The complete
            # raw provider response is never kept alongside all the other categories.
            for index in range(state['next'], len(state['categories'])):
                task = state['categories'][index]
                try:
                    rows = self.api(source, 'get_vod_streams' if kind == 'movies' else 'get_series', category_id=task['id'])
                    if not isinstance(rows, list):
                        raise self.error('Liste de catégorie invalide.', 'invalid_catalogue', 502)
                    for row in rows:
                        item = self.compact_item(source['id'], kind, row, categories)
                        if item and item['providerId'] not in seen:
                            if len(items) >= 300000:
                                raise self.error('Le catalogue atteint la limite de 300 000 titres. Les titres déjà chargés restent accessibles.', 'item_limit', 413)
                            seen.add(item['providerId'])
                            items.append(item)
                    del rows
                except self.error as error:
                    rows = None
                    state['failed'].append(task)
                    if getattr(error, 'code', '') == 'item_limit':
                        state['failed'].extend(state['categories'][index+1:])
                        state['next'] = len(state['categories'])
                        state['processed'] = index+1
                        state['message'] = str(error)
                        break
                state['next'] = index+1
                state['processed'] = index+1
                state['message'] = f"{state['processed']} / {state['total']} catégories traitées · {len(items)} titres chargés"
                # Commit the first usable chunk immediately, then checkpoint in
                # batches to avoid encrypting the whole store after every request.
                if index == 0 or (items and published_count == 0) or (index+1) % 10 == 0 or time.monotonic()-last_checkpoint >= 5:
                    if not publish():
                        return
                    last_checkpoint = time.monotonic()
                    published_count = len(items)
            state['status'] = 'partial' if state['failed'] else 'complete'
            if state['failed']:
                state['warning'] = f"Import partiel : {len(state['failed'])} catégorie(s) n’ont pas pu être chargées. Les titres reçus restent disponibles."
            else:
                state['message'] = 'Import terminé.'
            publish()
        except self.error as error:
            state['status'] = 'error'
            state['message'] = str(error)
            state['warning'] = str(error)
            try:
                publish()
            except self.error:
                pass
        except Exception:
            state['status'] = 'error'
            state['message'] = 'Import interrompu. Les titres sauvegardés sont conservés. Réessayez.'
            state['warning'] = state['message']
            try:
                publish()
            except Exception:
                pass

    def api(self, source, action, **extra):
        c = source['credentials']
        query = urlencode({'username': c['username'], 'password': c['password'], 'action': action, **extra})
        data, _, charset = self.download(c['server']+'player_api.php?'+query)
        try:
            return json.loads(self.decode(data, charset))
        except (ValueError, TypeError):
            raise self.error('Le fournisseur a renvoyé une réponse de catalogue invalide.', 'invalid_catalogue', 502) from None

    def ensure(self, source_id, kind, retry=False):
        if kind not in ('movies', 'series'):
            raise self.error('Catalogue inconnu.')
        with self.catalogue_lock(source_id, kind):
            source = self.store.get(source_id)
            if source['type'] != 'xtream':
                raise self.error('Les films et séries sont disponibles ici pour les comptes Xtream. La classification M3U sera ajoutée séparément.', 'not_xtream')
            if kind in source.get('libraries', {}):
                library = source['libraries'][kind]
                status = library.get('import', {}).get('status')
                if status == 'loading' or (retry and status in ('partial', 'error')):
                    return self.start_partitioned(source, kind, library, retry=retry)
                return library
            action = 'get_vod_streams' if kind == 'movies' else 'get_series'
            try:
                rows = self.api(source, action)
            except self.error as error:
                if getattr(error, 'code', '') == 'too_large':
                    return self.start_partitioned(source, kind)
                raise
            if not isinstance(rows, list):
                raise self.error('Le fournisseur n’a pas renvoyé une liste valide.', 'invalid_catalogue', 502)
            if len(rows) > 300000:
                raise self.error('Le catalogue dépasse 300 000 titres.', 'too_large', 413)
            categories, warning = {}, ''
            try:
                values = self.api(source, 'get_vod_categories' if kind == 'movies' else 'get_series_categories')
                if isinstance(values, list):
                    categories = {str(c.get('category_id')): str(c.get('category_name') or 'Autres') for c in values if isinstance(c, dict)}
            except self.error:
                warning = 'Les catégories du fournisseur sont indisponibles ; les titres restent accessibles.'
            items, seen = [], set()
            for row in rows:
                if not isinstance(row, dict):
                    continue
                provider_id = row.get('stream_id' if kind == 'movies' else 'series_id')
                if provider_id is None or str(provider_id) in seen:
                    continue
                provider_id = str(provider_id)
                seen.add(provider_id)
                items.append({'id': hashlib.sha256((source_id+'\0'+kind+'\0'+provider_id).encode()).hexdigest()[:24], 'providerId': provider_id, 'name': str(row.get('name') or 'Sans titre'), 'category': categories.get(str(row.get('category_id')), 'Autres'), 'year': str(row.get('year') or row.get('releaseDate') or row.get('release_date') or '')[:10], 'rating': str(row.get('rating') or ''), 'poster': str(row.get('stream_icon') or row.get('cover') or ''), 'extension': str(row.get('container_extension') or 'mp4'), 'added': added_at(row)})
            library = {'items': items, 'warning': warning, 'loadedAt': time.time()}
            with self.store.lock:
                current = self.store.get(source_id)
                if current['credentials'] != source['credentials']:
                    raise self.error('La source a changé. Réessaie le chargement.')
                updated = {**current, 'libraries': {**current.get('libraries', {}), kind: library}}
                self.store.commit([updated if s['id'] == source_id else s for s in self.store.sources])
            return library

    def _index(self, source_id, kind, items):
        key = (source_id, kind)
        sig = (id(items), len(items))
        cache = getattr(self, '_indexes', None)
        if cache is None:
            cache = self._indexes = {}
        with self.lock:
            cached = cache.get(key)
            if cached and cached[0] == sig:
                return cached[1]
        from collections import Counter
        by_id = {i['id']: i for i in items}
        groups = Counter(i['category'] for i in items)
        norms = [normalized(i['name']) for i in items]
        index = {'by_id': by_id, 'groups': groups, 'norms': norms}
        with self.lock:
            cache[key] = (sig, index)
        return index

    def entry(self, source_id, kind, item_id):
        library = self.ensure(source_id, kind)
        item = self._index(source_id, kind, library['items'])['by_id'].get(item_id)
        if not item:
            raise self.error('Ce titre n’est plus dans le catalogue.', 'not_found', 404)
        return item

    def page(self, source_id, kind, query):
        library = self.ensure(source_id, kind, retry=query.get('retry', [''])[0] == '1')
        term = normalized(query.get('q', [''])[0].strip())
        category = query.get('category', [''])[0]
        quality = query.get('quality', [''])[0].strip().casefold()
        lang = query.get('lang', [''])[0].strip().casefold()
        lang_patterns = {
            'fr': r'(?:^|[\s|:/\-\[\(])(?:fr|fre|fra|vf|vff|vfq|vfi|vostfr|french|francais|français|truefrench|multi)(?:$|[\s|:/\-\]\)])',
            'de': r'(?:^|[\s|:/\-\[\(])(?:de|deu|ger|german|deutsch|at|ch)(?:$|[\s|:/\-\]\)])',
            'en': r'(?:^|[\s|:/\-\[\(])(?:en|eng|english|uk|us|usa)(?:$|[\s|:/\-\]\)])',
            'es': r'(?:^|[\s|:/\-\[\(])(?:es|esp|spa|spanish|espanol|español|castellano|latino)(?:$|[\s|:/\-\]\)])',
            'pt': r'(?:^|[\s|:/\-\[\(])(?:pt|por|br|brazil|brasil|portugues|português)(?:$|[\s|:/\-\]\)])',
            'it': r'(?:^|[\s|:/\-\[\(])(?:it|ita|italian|italiano)(?:$|[\s|:/\-\]\)])',
            'nl': r'(?:^|[\s|:/\-\[\(])(?:nl|nld|dutch|nederlands)(?:$|[\s|:/\-\]\)])',
            'ar': r'(?:^|[\s|:/\-\[\(])(?:ar|ara|arabic|arabe|bein|osn|mbc)(?:$|[\s|:/\-\]\)])',
            'tr': r'(?:^|[\s|:/\-\[\(])(?:tr|tur|turkish|turk)(?:$|[\s|:/\-\]\)])',
            'pl': r'(?:^|[\s|:/\-\[\(])(?:pl|pol|polish|polski)(?:$|[\s|:/\-\]\)])',
            'ru': r'(?:^|[\s|:/\-\[\(])(?:ru|rus|russian)(?:$|[\s|:/\-\]\)])',
        }
        lang_re = re.compile(lang_patterns[lang], re.IGNORECASE) if lang in lang_patterns else None
        try:
            page = max(1, int(query.get('page', [1])[0]))
        except ValueError:
            raise self.error('Numéro de page invalide.') from None
        def matches_lang(item):
            return True if lang_re is None else bool(lang_re.search(item['name'] + ' ' + item['category']))
        def matches_quality(item):
            if not quality:
                return True
            low = (item['name'] + ' ' + item['category']).casefold()
            is_4k = bool(re.search(r'\b(?:4k|uhd|2160p?|8k)\b', low))
            is_fhd = bool(re.search(r'\b(?:fhd|full\s*hd|1080p?)\b', low))
            is_hdr = bool(re.search(r'\b(?:hdr|dolby\s*vision|dv)\b', low))
            is_hevc = bool(re.search(r'\b(?:hevc|h\.?\s*265|x265)\b', low))
            is_raw = bool(re.search(r'\braw\b', low))
            is_hd = bool(re.search(r'\b(?:hd|720p?)\b', low)) and not is_4k and not is_fhd
            if quality == '4k':
                return is_4k
            if quality == 'fhd':
                return is_fhd
            if quality == 'hdr':
                return is_hdr
            if quality == 'hd':
                return is_hd
            if quality == 'hevc':
                return is_hevc
            if quality == 'raw':
                return is_raw
            if quality == 'sd':
                return bool(re.search(r'\b(?:sd|480p?|576p?|low)\b', low)) or not (is_4k or is_fhd or is_hdr or is_hd or is_hevc or is_raw)
            return True
        raw_items = library['items']
        idx = self._index(source_id, kind, raw_items)
        groups = idx['groups']
        norms = idx['norms']
        if term or category or quality or lang_re:
            pairs = [(raw_items[n], norms[n]) for n in range(len(raw_items)) if (not term or term in norms[n]) and (not category or raw_items[n]['category'] == category) and matches_quality(raw_items[n]) and matches_lang(raw_items[n])]
        else:
            pairs = list(zip(raw_items, norms))
        sort = query.get('sort', ['provider'])[0]
        if sort == 'name':
            pairs.sort(key=lambda p: p[1])
        elif sort == 'added':
            pairs.sort(key=lambda p: p[0].get('added', 0), reverse=True)
        elif sort == 'year':
            pairs.sort(key=lambda p: p[0]['year'], reverse=True)
        items = [p[0] for p in pairs]
        page = min(page, max(1, (len(items)+35)//36))
        state = library.get('import', {})
        progress = {k: state[k] for k in ('status', 'processed', 'total', 'message') if k in state}
        progress['failedCount'] = len(state.get('failed', []))
        return {'items': [self.public_item(i) for i in items[(page-1)*36:page*36]], 'total': len(items), 'catalogueTotal': len(raw_items), 'page': page, 'pageSize': 36, 'categories': [{'name': k, 'count': v} for k, v in sorted(groups.items())], 'warning': library['warning'], 'import': progress}

    @staticmethod
    def public_item(item):
        return {k: item.get(k, '') for k in ('id', 'name', 'category', 'year', 'rating')} | {'added': int(item.get('added') or 0), 'hasPoster': item.get('poster', '').startswith(('http://', 'https://'))}

    def detail(self, source_id, kind, item_id):
        item = self.entry(source_id, kind, item_id)
        key = (source_id, kind, item_id)
        with self.lock:
            cached = self.details.get(key)
            if cached and cached[0] > time.monotonic()-300:
                return cached[1]
        data = self.api(self.store.get(source_id), 'get_vod_info' if kind == 'movies' else 'get_series_info', **{('vod_id' if kind == 'movies' else 'series_id'): item['providerId']})
        if not isinstance(data, dict) or not isinstance(data.get('info'), dict):
            raise self.error('La fiche de ce titre est temporairement indisponible chez le fournisseur.', 'invalid_detail', 502)
        info = data['info']
        result = {'item': self.public_item(item), 'plot': str(info.get('plot') or info.get('description') or ''), 'genre': str(info.get('genre') or ''), 'cast': str(info.get('cast') or info.get('actors') or ''), 'director': str(info.get('director') or ''), 'duration': str(info.get('duration') or ''), 'seasons': []}
        if kind == 'series':
            episodes = data.get('episodes', {})
            if not isinstance(episodes, dict):
                raise self.error('La liste des épisodes renvoyée par le fournisseur est invalide.', 'invalid_episodes', 502)
            for number, values in episodes.items():
                if not isinstance(values, list):
                    continue
                season = []
                for index, episode in enumerate(values):
                    if not isinstance(episode, dict) or episode.get('id') is None:
                        continue
                    details = episode.get('info') if isinstance(episode.get('info'), dict) else {}
                    season.append({'id': hashlib.sha256((item_id+'\0'+str(episode['id'])).encode()).hexdigest()[:24], 'number': str(episode.get('episode_num') or index+1), 'title': str(episode.get('title') or f'Épisode {index+1}'), 'duration': str(details.get('duration') or ''), 'plot': str(details.get('plot') or '')})
                def order(e):
                    return int(e['number']) if e['number'].isdigit() else 999999
                result['seasons'].append({'number': str(number), 'episodes': sorted(season, key=order)})
            result['seasons'].sort(key=lambda s: int(s['number']) if s['number'].isdigit() else 999999)
        with self.lock:
            if len(self.details) >= 50:
                self.details.pop(next(iter(self.details)))
            self.details[key] = (time.monotonic(), result)
        return result
