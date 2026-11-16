param([string]$TvAddress='192.168.1.80')
$ErrorActionPreference='Stop'
$parsed=$null
if(-not [System.Net.IPAddress]::TryParse($TvAddress,[ref]$parsed)){throw 'Adresse IP TV invalide.'}
$project=Split-Path -Parent $PSScriptRoot
$tools=Join-Path $project 'node_modules/.bin'
$package=Join-Path $project 'livraison/lg/fr.apaz.player_0.1.0_all.ipk'
if(-not(Test-Path -LiteralPath $package)){throw 'Paquet LG introuvable. Exécuter npm run webos:build.'}
$tcp=[System.Net.Sockets.TcpClient]::new()
try{
    $connect=$tcp.ConnectAsync($TvAddress,9922)
    if(-not $connect.Wait(2500) -or -not $tcp.Connected){throw 'La TV ne répond pas. Vérifier le réseau, la connexion LG Developer et Dev Mode Status.'}
}finally{$tcp.Dispose()}
& (Join-Path $tools 'ares-setup-device.cmd') --modify apaz-c1 --info "host=$TvAddress" --info port=9922 --info username=prisoner
if($LASTEXITCODE -ne 0){throw 'Configuration de la cible LG impossible.'}
Write-Host 'Laisser Key Server sur ON. Saisir la Passphrase affichée sur la TV au prochain message.'
& (Join-Path $tools 'ares-novacom.cmd') --device apaz-c1 --getkey
if($LASTEXITCODE -ne 0){throw 'Récupération de la clé impossible. Vérifier Key Server et la Passphrase.'}
& (Join-Path $tools 'ares-install.cmd') --device apaz-c1 $package
if($LASTEXITCODE -ne 0){throw 'Installation LG impossible.'}
& (Join-Path $tools 'ares-launch.cmd') --device apaz-c1 fr.apaz.player
if($LASTEXITCODE -ne 0){throw 'Lancement LG impossible.'}
Write-Host 'ApazPlayer est lancé sur la TV. Le PC peut être éteint après cet essai.'
