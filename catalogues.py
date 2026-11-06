"""Catalogues Xtream : import à la demande et fiches sans identifiants exposés."""
import hashlib
import json
import threading
import time
import unicodedata
from urllib.parse import urlencode


def normalized(value):
    return ''.join(c for c in unicodedata.normalize('NFD', str(value).casefold()) if not unicodedata.combining(c))


class Libraries:
    def __init__(self, store, download, decode, error):
        self.store, self.download, self.decode, self.error = store, download, decode, error
        self.lock = threading.RLock()
        self.details = {}

    def api(self, source, action, **extra):
        c = source['credentials']
        query = urlencode({'username': c['username'], 'password': c['password'], 'action': action, **extra})
        data, _, charset = self.download(c['server']+'player_api.php?'+query)
        try:
            return json.loads(self.decode(data, charset))
        except (ValueError, TypeError):
            raise self.error('Le fournisseur a renvoyé une réponse de catalogue invalide.', 'invalid_catalogue', 502) from None

    def ensure(self, source_id, kind):
        if kind not in ('movies', 'series'):
            raise self.error('Catalogue inconnu.')
        with self.lock:
            source = self.store.get(source_id)
            if source['type'] != 'xtream':
                raise self.error('Les films et séries sont disponibles ici pour les comptes Xtream. La classification M3U sera ajoutée séparément.', 'not_xtream')
            if kind in source.get('libraries', {}):
                return source['libraries'][kind]
            action = 'get_vod_streams' if kind == 'movies' else 'get_series'
            rows = self.api(source, action)
            if not isinstance(rows, list):
                raise self.error('Le fournisseur n’a pas renvoyé une liste valide.', 'invalid_catalogue', 502)
            if len(rows) > 150000:
                raise self.error('Le catalogue dépasse 150 000 titres.', 'too_large', 413)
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
                items.append({'id': hashlib.sha256((source_id+'\0'+kind+'\0'+provider_id).encode()).hexdigest()[:24], 'providerId': provider_id, 'name': str(row.get('name') or 'Sans titre'), 'category': categories.get(str(row.get('category_id')), 'Autres'), 'year': str(row.get('year') or row.get('releaseDate') or row.get('release_date') or '')[:10], 'rating': str(row.get('rating') or ''), 'poster': str(row.get('stream_icon') or row.get('cover') or ''), 'extension': str(row.get('container_extension') or 'mp4')})
            library = {'items': items, 'warning': warning, 'loadedAt': time.time()}
            with self.store.lock:
                current = self.store.get(source_id)
                if current['credentials'] != source['credentials']:
                    raise self.error('La source a changé. Réessaie le chargement.')
                updated = {**current, 'libraries': {**current.get('libraries', {}), kind: library}}
                self.store.commit([updated if s['id'] == source_id else s for s in self.store.sources])
            return library

    def entry(self, source_id, kind, item_id):
        item = next((i for i in self.ensure(source_id, kind)['items'] if i['id'] == item_id), None)
        if not item:
            raise self.error('Ce titre n’est plus dans le catalogue.', 'not_found', 404)
        return item

    def page(self, source_id, kind, query):
        library = self.ensure(source_id, kind)
        term = normalized(query.get('q', [''])[0].strip())
        category = query.get('category', [''])[0]
        try:
            page = max(1, int(query.get('page', [1])[0]))
        except ValueError:
            raise self.error('Numéro de page invalide.') from None
        from collections import Counter
        groups = Counter(i['category'] for i in library['items'])
        items = [i for i in library['items'] if (not term or term in normalized(i['name'])) and (not category or i['category'] == category)]
        sort = query.get('sort', ['provider'])[0]
        if sort == 'name':
            items = sorted(items, key=lambda i: normalized(i['name']))
        elif sort == 'year':
            items = sorted(items, key=lambda i: i['year'], reverse=True)
        page = min(page, max(1, (len(items)+35)//36))
        return {'items': [self.public_item(i) for i in items[(page-1)*36:page*36]], 'total': len(items), 'catalogueTotal': len(library['items']), 'page': page, 'pageSize': 36, 'categories': [{'name': k, 'count': v} for k, v in sorted(groups.items())], 'warning': library['warning']}

    @staticmethod
    def public_item(item):
        return {k: item.get(k, '') for k in ('id', 'name', 'category', 'year', 'rating')} | {'hasPoster': item.get('poster', '').startswith(('http://', 'https://'))}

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
