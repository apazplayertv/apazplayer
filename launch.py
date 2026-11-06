"""Démarre un service local indépendant de la console, puis ouvre ApazPlayer."""
import argparse
import json
import os
import ipaddress
import socket
import subprocess
import sys
import time
import webbrowser
from pathlib import Path
from urllib.request import urlopen,Request

ROOT = Path(__file__).resolve().parent
URL = 'http://127.0.0.1:4174/'


def healthy():
    try:
        with urlopen(URL + 'api/health', timeout=2) as response:
            return json.load(response).get('application') == 'ApazPlayer'
    except Exception:
        return False


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--no-browser', action='store_true')
    parser.add_argument('--mobile',action='store_true')
    args = parser.parse_args()
    mobile_host=None
    if args.mobile:
        candidates=[entry[4][0] for entry in socket.getaddrinfo(socket.gethostname(),None,socket.AF_INET)]
        mobile_host=next((ip for ip in candidates if ipaddress.ip_address(ip).is_private and not ipaddress.ip_address(ip).is_loopback and not ipaddress.ip_address(ip).is_link_local),None)
        if not mobile_host:
            print('Aucune adresse Wi-Fi privée trouvée. Connecte ce PC au réseau domestique puis réessaie.');return 1
    if healthy():
        with urlopen(URL+'api/health',timeout=2) as response:info=json.load(response)
        if bool(info.get('mobile'))!=args.mobile:
            try:
                with urlopen(Request(URL+'api/shutdown',data=b'{}',headers={'Content-Type':'application/json'}),timeout=5):pass
            except Exception:
                print('Ferme l’ancien service ApazPlayer puis relance ce raccourci.');return 1
            for _ in range(50):
                if not healthy():break
                time.sleep(.2)
    if not healthy():
        folder = ROOT / '.local'
        folder.mkdir(exist_ok=True)
        with (folder / 'service.log').open('ab') as log:
            options = {'creationflags': subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP} if os.name == 'nt' else {'start_new_session': True}
            command=[sys.executable,str(ROOT/'server.py')]
            if mobile_host:command+=['--mobile-host',mobile_host]
            subprocess.Popen(command, cwd=ROOT, stdin=subprocess.DEVNULL, stdout=log, stderr=log, close_fds=True, **options)
        for _ in range(30):
            if healthy():
                break
            time.sleep(.2)
        else:
            print('Le service n’a pas pu démarrer. Vérifie que le port 4174 est libre, puis relance ApazPlayer.')
            return 1
    if not args.no_browser:
        webbrowser.open(URL+('mobile-pair' if args.mobile else ''))
    print('ApazPlayer est prêt : ' + URL)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
