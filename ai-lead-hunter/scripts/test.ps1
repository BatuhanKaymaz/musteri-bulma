# Birim testleri + veritabani kural testleri.
# Veritabani testleri izole "lh-dbtest" projesinde kosar; gercek verilerinize dokunmaz.
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

node --test "tests/unit/*.test.mjs"
if ($LASTEXITCODE -ne 0) { throw 'Birim testleri basarisiz' }

# Kabuktaki degiskenler test.env degerlerini ezmesin.
Get-ChildItem env: | Where-Object { $_.Name -match '^(AI_|SENDER_|FOLLOWUP_|POSTGRES_|N8N_|PANEL_|APP_DB|COMPOSE_)' } |
    ForEach-Object { Remove-Item "env:$($_.Name)" }

$compose = @('compose', '-p', 'lh-dbtest', '--env-file', 'tests/test.env', '-f', 'docker-compose.yml')
function Invoke-Test {
    docker @compose @args
    if ($LASTEXITCODE -ne 0) { throw "Veritabani testi basarisiz: $($args -join ' ')" }
}

try {
    Invoke-Test up -d --wait postgres
    Invoke-Test run --rm migrate
    Invoke-Test cp tests/db.sql postgres:/tmp/db.sql
    # Testler transaction icinde app_user yetkisiyle kosar ve geri alinir.
    Invoke-Test exec -T postgres psql -U postgres -d leadhunter -v ON_ERROR_STOP=1 -q -o /dev/null -f /tmp/db.sql
}
finally {
    docker @compose down -v
}
Write-Host 'Tum testler gecti.'
