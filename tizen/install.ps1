param(
  [Parameter(Mandatory = $true)]
  [string]$TvIp,
  [string]$Profile = "",
  [string]$TizenCli = "tizen",
  [string]$Sdb = "sdb"
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$AppBuild = Join-Path $ProjectRoot "tizen\build\app"
$OutDir = Join-Path $ProjectRoot "livraison\samsung"

if (-not (Test-Path (Join-Path $AppBuild "config.xml"))) {
  Write-Host "Préparation de l'application Samsung Tizen..."
  Push-Location $ProjectRoot
  npm run tizen:prepare
  Pop-Location
}

if (-not (Get-Command $Sdb -ErrorAction SilentlyContinue)) {
  throw "Outil 'sdb' introuvable. Installez Tizen Studio (TV Extensions) et ajoutez tizen-studio\tools à votre PATH."
}
if (-not (Get-Command $TizenCli -ErrorAction SilentlyContinue)) {
  throw "Outil 'tizen' introuvable. Installez Tizen Studio CLI et ajoutez tizen-studio\tools\ide\bin à votre PATH."
}

Write-Host "Connexion à la TV Samsung $TvIp..."
& $Sdb connect "${TvIp}:26101"
if ($LASTEXITCODE -ne 0) { throw "Impossible de joindre la TV Samsung à $TvIp (vérifiez Developer Mode + IP PC)." }

$WgtDir = Join-Path $ProjectRoot "tizen\build\signed"
New-Item -ItemType Directory -Force -Path $WgtDir | Out-Null

$PackageArgs = @("package", "-t", "wgt", "-o", $WgtDir)
if ($Profile) {
  $PackageArgs += @("-s", $Profile)
}
$PackageArgs += @("--", $AppBuild)

Write-Host "Signature et empaquetage .wgt..."
& $TizenCli @PackageArgs
if ($LASTEXITCODE -ne 0) { throw "Échec de la signature .wgt. Créez un Samsung Certificate Profile dans Tizen Studio Certificate Manager et passez -Profile <nom>." }

$WgtFile = Get-ChildItem -Path $WgtDir -Filter "*.wgt" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $WgtFile) { throw "Aucun fichier .wgt généré dans $WgtDir." }

Write-Host "Installation sur la TV Samsung ($TvIp)..."
& $TizenCli install -n $WgtFile.Name -t "${TvIp}:26101" -- $WgtDir
if ($LASTEXITCODE -ne 0) { throw "Échec de l'installation sur la TV." }

Write-Host "Lancement d'ApazPlayer sur la TV Samsung..."
& $TizenCli run -p "frApazPlay.ApazPlayer" -t "${TvIp}:26101"
