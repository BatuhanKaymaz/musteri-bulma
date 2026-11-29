# Iki veritabanini backups\<tarih>\ altina yedekler. n8n calisirken alinabilir.
# Not: .env (ozellikle N8N_ENCRYPTION_KEY) yedege DAHIL DEGILDIR; ayrica saklayin.
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

function Invoke-Compose {
    docker compose @args
    if ($LASTEXITCODE -ne 0) { throw "docker compose $($args -join ' ') basarisiz" }
}

$target = Join-Path 'backups' (Get-Date -Format 'yyyyMMdd-HHmmss')
New-Item -ItemType Directory -Force $target | Out-Null

foreach ($db in 'leadhunter', 'n8n') {
    Invoke-Compose exec -T postgres pg_dump -U postgres -Fc -f "/tmp/$db.dump" $db
    Invoke-Compose cp "postgres:/tmp/$db.dump" (Join-Path $target "$db.dump")
    Invoke-Compose exec -T postgres rm "/tmp/$db.dump"
    if ((Get-Item (Join-Path $target "$db.dump")).Length -eq 0) { throw "$db yedegi bos" }
}
Write-Host "Yedek alindi: $target"
