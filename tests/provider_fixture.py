"""Fournisseur fictif local pour vérifier l'interface sans compte réel."""
import argparse
from http.server import ThreadingHTTPServer
from test_sources import Provider

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=4189)
    args = parser.parse_args()
    server = ThreadingHTTPServer(('127.0.0.1', args.port), Provider)
    print(f'Fournisseur fictif : http://127.0.0.1:{args.port}', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
