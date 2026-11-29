# Birim testleri + veritabani kural testleri. Calisan postgres gerekir.
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

node --test "tests/unit/*.test.mjs"
if ($LASTEXITCODE -ne 0) { throw 'Birim testleri basarisiz' }

# app_user olarak calisir, boylece yetki kisitlari da sinanir. Transaction geri alinir.
docker compose cp tests/db.sql postgres:/tmp/db.sql
docker compose exec -T postgres sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" psql -h 127.0.0.1 -U postgres -d leadhunter -v ON_ERROR_STOP=1 -q -o /dev/null -f /tmp/db.sql'
if ($LASTEXITCODE -ne 0) { throw 'Veritabani testleri basarisiz' }
Write-Host 'Tum testler gecti.'
