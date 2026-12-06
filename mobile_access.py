"""Accès Wi-Fi explicite, appairage local et session propre au démarrage."""
import hmac
import ipaddress
import secrets
import threading
import time
from http.cookies import SimpleCookie
from urllib.parse import parse_qs, urlsplit


class MobileAccess:
    def __init__(self,host):
        address=ipaddress.ip_address(host)
        if address.version!=4 or not any(address in ipaddress.ip_network(net) for net in ('10.0.0.0/8','172.16.0.0/12','192.168.0.0/16')):
            raise ValueError('Choisir une adresse IPv4 privée du réseau Wi-Fi.')
        self.host=str(address);self.token=secrets.token_urlsafe(32)
        self.expires=time.monotonic()+8*3600;self.attempts={};self.lock=threading.Lock()
        self.renew()

    def renew(self):
        with self.lock:
            if time.monotonic()>=self.expires:
                self.token=secrets.token_urlsafe(32);self.expires=time.monotonic()+8*3600
            self.code=f'{secrets.randbelow(1000000):06d}';self.code_expires=time.monotonic()+300

    def authenticated(self,cookie):
        try:
            jar=SimpleCookie();jar.load(cookie or '')
            value=jar['apaz_mobile'].value if 'apaz_mobile' in jar else ''
            with self.lock:
                return time.monotonic()<self.expires and hmac.compare_digest(value,self.token)
        except Exception:return False

    def pair(self,peer,code):
        with self.lock:
            now=time.monotonic()
            self.attempts={ip:values for ip,values in self.attempts.items() if now-values[0]<60}
            since,count=self.attempts.get(peer,(now,0))
            if count>=5 or len(self.attempts)>=256:return False
            self.attempts[peer]=(since,count+1)
            return now<self.expires and now<self.code_expires and hmac.compare_digest(str(code),self.code)


def mobile_handler(base,error):
    class MobileHandler(base):
        def guard(self):
            super().guard()
            peer=ipaddress.ip_address(self.client_address[0])
            if not peer.is_private:raise error('Accès réservé au réseau privé.','origin',403)
            if not peer.is_loopback and not self.server.mobile.authenticated(self.headers.get('Cookie')):
                raise error('Associe ce téléphone depuis le PC.','pairing',401)

        def page(self,body,status=200):
            self.referrer_policy='same-origin'
            data=('''<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>ApazPlayer · Téléphone</title><link rel="icon" href="data:,"><style>body{margin:0;background:#00050d;color:#edf7ff;font:17px/1.6 system-ui;display:grid;place-items:center;min-height:100dvh;padding:24px;box-sizing:border-box}main{max-width:440px;width:100%;overflow-wrap:anywhere}h1{line-height:1.2}p{color:#b1c6d8}input,button{box-sizing:border-box;width:100%;padding:16px;font:inherit;border-radius:12px;margin:10px 0;border:1px solid #365065}input{background:#122234;color:white;letter-spacing:8px}button{background:#9fe7ff;color:#001625;font-weight:700}strong{color:#9fe7ff}code{font-size:32px;letter-spacing:6px}a{color:#9fe7ff}</style><main>'''+body+'</main></html>').encode()
            self.send_response(status);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(data)

        def do_GET(self):
            path=urlsplit(self.path).path
            try:
                base.guard(self)
                if path=='/mobile-pair':
                    if not ipaddress.ip_address(self.client_address[0]).is_loopback:raise error('Ouvre cette page sur le PC.','origin',403)
                    self.server.mobile.renew();m=self.server.mobile
                    return self.page(f'<h1>ApazPlayer sur votre téléphone</h1><p>Connectez le téléphone au même Wi-Fi que ce PC, puis ouvrez :</p><p><strong>http://{m.host}:{self.server.server_port}/</strong></p><p>Saisissez ce code dans les 5 minutes :</p><code>{m.code}</code><p>Gardez le PC allumé. Une lecture à la fois est disponible entre le PC et les téléphones.</p><p>Utilisez votre réseau domestique de confiance. Ce mode HTTP ne chiffre pas le trafic Wi-Fi ; ne le publiez pas sur Internet.</p><a href="/">Ouvrir sur ce PC</a>')
                if path=='/' and not ipaddress.ip_address(self.client_address[0]).is_loopback and not self.server.mobile.authenticated(self.headers.get('Cookie')):
                    return self.page('<h1>Bienvenue sur ApazPlayer</h1><p>Ouvrez la page de connexion mobile sur le PC et saisissez le code affiché.</p><form method="post" action="/pair"><label for="code">Code à 6 chiffres</label><input id="code" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required><button>Connecter ce téléphone</button></form>')
            except error as exc:return self.error(exc)
            super().do_GET()

        def do_POST(self):
            if urlsplit(self.path).path!='/pair':return super().do_POST()
            try:
                base.guard(self)
                length=int(self.headers.get('Content-Length','0'))
                if not 0<length<=128:raise error('Code invalide.','pairing',400)
                if self.headers.get('Content-Type','').split(';')[0]!='application/x-www-form-urlencoded':raise error('Formulaire invalide.','pairing',415)
                self.connection.settimeout(5)
                code=parse_qs(self.rfile.read(length).decode()).get('code',[''])[0]
                if not self.server.mobile.pair(self.client_address[0],code):
                    return self.page('<h1>Connexion refusée</h1><p>Code incorrect, expiré ou trop d’essais. Attendez une minute et vérifiez le code affiché sur le PC.</p><a href="/">Réessayer</a>',403)
                self.send_response(303);self.send_header('Location','/');self.send_header('Set-Cookie',f'apaz_mobile={self.server.mobile.token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800');self.send_header('Cache-Control','no-store');self.send_header('Content-Length','0');self.end_headers()
            except (ValueError,UnicodeError):self.error(error('Formulaire invalide.','pairing',400))
            except error as exc:self.error(exc)

        def do_HEAD(self):
            try:self.guard()
            except error as exc:return self.error(exc)
            super().do_HEAD()
    return MobileHandler
