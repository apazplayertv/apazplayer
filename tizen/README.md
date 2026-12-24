# ApazPlayer Samsung Tizen TV (.wgt)

Paquet autonome ciblant **Samsung Tizen TV 5.0+ (modèles 2019 à 2026)**. L'interface est transpilée pour Chromium 69+ (ES2018) avec un dépôt local autonome (aucun serveur PC nécessaire) et un lecteur double moteur : **Samsung AVPlay natif (`webapis.avplay`)** sur la TV, avec repli automatique **HTML5 `<video>`**.

## Construire

Depuis la racine `ApazPlayer/` :

```powershell
npm run tizen:build
```

Le paquet `.wgt` non signé est généré dans `livraison/samsung/ApazPlayer-Samsung-Tizen-0.1.0.wgt` avec son empreinte `SHA256-0.1.0.txt`.

## Vérifier

```powershell
npm run test:tizen
```

Les tests vérifient :
- la compatibilité syntaxique ES2018 (Chromium 69+) et la conformité de `config.xml`,
- l'import Xtream / M3U, la navigation télécommande Samsung (`Return = 10009`), la lecture complète (moteur HTML5 et simulation `webapis.avplay`), les pistes audio/sous-titres, la reprise et l'enchaînement d'épisode.

## Installer sur une TV Samsung (Developer Mode)

Samsung exige une signature **Samsung Certificate Extension** (Tizen Studio) pour installer un `.wgt` sur une TV physique :

1. Installer **Tizen Studio** avec **TV Extensions** et **Samsung Certificate Extension**.
2. Créer un certificat Samsung (Author + Distributor lié au DUID de la TV) dans **Certificate Manager**.
3. Sur la TV Samsung : ouvrir **Apps**, taper `12345` sur la télécommande, activer **Developer Mode**, saisir l'IP locale du PC, puis redémarrer la TV (appui long sur Power).
4. Depuis PowerShell :

```powershell
.\tizen\install.ps1 -TvIp 192.168.1.50 -Profile MonProfilSamsung
```

## Distribuer aux clients (Samsung TV Seller Office)

Le mode développeur sert uniquement aux tests (une seule IP PC autorisée, DUID requis). Pour permettre à tous vos clients Samsung d'installer ApazPlayer sans PC :

1. Créer un compte **Samsung Apps TV Seller Office** (`seller.samsungapps.com`) et demander le statut partenaire TV.
2. Préparer la fiche (icône 512×512 déjà générée dans `tizen/build/app/icon.png`, politique de confidentialité, captures 1920×1080 sans contenus protégés, source de démonstration autorisée).
3. Empaqueter le `.wgt` depuis `tizen/build/app` et le soumettre à la certification QA Samsung.
