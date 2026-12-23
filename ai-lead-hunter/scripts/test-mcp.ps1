# MCP sunucusunu izole bir test veritabanina karsi uctan uca dener.
# Gercek verilerinize dokunmaz ("lh-mcptest" projesi, iş bitince silinir).
# Kullanim:  powershell -ExecutionPolicy Bypass -File scripts\test-mcp.ps1
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

Push-Location mcp
try {
    if (-not (Test-Path node_modules)) { npm ci; if ($LASTEXITCODE -ne 0) { throw 'npm ci basarisiz' } }
    npm test
    if ($LASTEXITCODE -ne 0) { throw 'MCP birim testleri basarisiz' }
}
finally { Pop-Location }

# Kabuktaki degiskenler test.env degerlerini ezmesin.
Get-ChildItem env: | Where-Object { $_.Name -match '^(AI_|SENDER_|FOLLOWUP_|POSTGRES_|N8N_|PANEL_|APP_DB|MCP_|COMPOSE_)' } |
    ForEach-Object { Remove-Item "env:$($_.Name)" }

$port = '55433'
$env:MCP_DB_PORT = $port
$compose = @('compose', '-p', 'lh-mcptest', '--env-file', 'tests/test.env', '-f', 'docker-compose.yml', '-f', 'docker-compose.mcp.yml')
function Invoke-Compose {
    docker @compose @args
    if ($LASTEXITCODE -ne 0) { throw "docker compose basarisiz: $($args -join ' ')" }
}

try {
    Invoke-Compose up -d --wait postgres
    Invoke-Compose run --rm migrate
    Invoke-Compose cp mcp/test/seed.sql postgres:/tmp/seed.sql
    Invoke-Compose exec -T postgres psql -U postgres -d leadhunter -v ON_ERROR_STOP=1 -q -f /tmp/seed.sql

    $env:MCP_DATABASE_URL = "postgres://mcp_reader:test-mcp-parola-1234@127.0.0.1:$port/leadhunter"
    Push-Location mcp
    try {
        node --test test/integration.test.mjs
        if ($LASTEXITCODE -ne 0) { throw 'MCP uctan uca testi basarisiz' }
    }
    finally { Pop-Location }
}
finally {
    Remove-Item env:MCP_DATABASE_URL -ErrorAction SilentlyContinue
    docker @compose down -v
}
Write-Host 'MCP testleri gecti.'
