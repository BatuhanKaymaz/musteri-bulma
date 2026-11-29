# Yedekten geri yukler. MEVCUT VERILER SILINIP yedektekiler yazilir.
# Kullanim: powershell -ExecutionPolicy Bypass -File scripts\restore.ps1 backups\20261129-120000
param(
    [Parameter(Mandatory = $true)][string]$BackupDir,
    [switch]$Yes
)
$ErrorActionPreference = 'Stop'
$source = (Resolve-Path $BackupDir).Path
Set-Location (Join-Path $PSScriptRoot '..')

function Invoke-Compose {
    docker compose @args
    if ($LASTEXITCODE -ne 0) { throw "docker compose $($args -join ' ') basarisiz" }
}

foreach ($db in 'leadhunter', 'n8n') {
    if (-not (Test-Path (Join-Path $source "$db.dump"))) { throw "$db.dump bulunamadi: $source" }
}
if (-not $Yes) {
    $answer = Read-Host "Mevcut veriler '$source' yedegiyle DEGISTIRILECEK. Devam icin EVET yazin"
    if ($answer -cne 'EVET') { Write-Host 'Iptal edildi.'; exit 1 }
}

Invoke-Compose up -d --wait postgres
Invoke-Compose stop n8n

# Once ikisinin de okunabildigini dogrula; bozuk yedek mevcut veriyi sildirmesin.
foreach ($db in 'leadhunter', 'n8n') {
    Invoke-Compose cp (Join-Path $source "$db.dump") "postgres:/tmp/$db.dump"
    Invoke-Compose exec -T postgres pg_restore -f /dev/null "/tmp/$db.dump"
}
# Roller yoksa olusturulsun.
Invoke-Compose run --rm migrate

foreach ($db in 'leadhunter', 'n8n') {
    $owner = if ($db -eq 'n8n') { 'n8n_user' } else { 'postgres' }
    Invoke-Compose exec -T postgres dropdb -U postgres --force $db
    Invoke-Compose exec -T postgres createdb -U postgres -O $owner $db
    Invoke-Compose exec -T postgres pg_restore -U postgres --exit-on-error -d $db "/tmp/$db.dump"
    Invoke-Compose exec -T postgres rm "/tmp/$db.dump"
}
# Veritabani yetkilerini ve .env ayarlarini yeniden uygular.
Invoke-Compose run --rm migrate
Invoke-Compose up -d --wait n8n
Write-Host 'Geri yukleme tamam.'
