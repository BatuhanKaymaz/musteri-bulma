# Ilk kurulum ve guncelleme. Tekrar calistirmak guvenlidir.
# Kullanim:  powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

function New-Secret([int]$Length) {
    $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
    $bytes = New-Object byte[] $Length
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
}

function Assert-Ok([string]$Step) {
    if ($LASTEXITCODE -ne 0) { throw "$Step basarisiz (cikis kodu $LASTEXITCODE)" }
}

docker info --format '{{.ServerVersion}}' | Out-Null
Assert-Ok 'Docker baglantisi (Docker Desktop acik mi?)'

if (-not (Test-Path .env)) {
    $text = [IO.File]::ReadAllText((Resolve-Path .env.example))
    foreach ($key in 'POSTGRES_PASSWORD', 'APP_DB_PASSWORD', 'N8N_DB_PASSWORD', 'MCP_DB_PASSWORD', 'PANEL_PASSWORD') {
        $text = $text -replace "(?m)^$key=CHANGE_ME\s*$", "$key=$(New-Secret 32)"
    }
    $text = $text -replace '(?m)^N8N_ENCRYPTION_KEY=\S+', "N8N_ENCRYPTION_KEY=$(New-Secret 48)"
    [IO.File]::WriteAllText((Join-Path (Get-Location) '.env'), $text, (New-Object Text.UTF8Encoding $false))
    Write-Host '.env olusturuldu (rastgele parolalarla).'
}

docker compose up -d --wait postgres
Assert-Ok 'postgres baslatma'
docker compose run --rm migrate
Assert-Ok 'veritabani migration'
docker compose up -d --wait n8n
Assert-Ok 'n8n baslatma'

docker compose exec -T n8n sh /opt/lead-hunter/bootstrap.sh
Assert-Ok 'workflow ice aktarma'
docker compose restart n8n
Assert-Ok 'n8n yeniden baslatma'
docker compose up -d --wait n8n
Assert-Ok 'n8n hazir olma'

$envMap = @{}
Get-Content .env | Where-Object { $_ -cmatch '^([A-Z0-9_]+)=(.*)$' } | ForEach-Object { $envMap[$Matches[1]] = $Matches[2] }
$port = $envMap['N8N_PORT']; if (-not $port) { $port = '5678' }

Write-Host ''
Write-Host "Kurulum tamam."
Write-Host "n8n yonetimi : http://localhost:$port   (ilk giriste hesap olusturun)"
Write-Host "Takip paneli : http://localhost:$port/webhook/panel   (kullanici: $($envMap['PANEL_USER']), parola: .env icindeki PANEL_PASSWORD)"
foreach ($key in 'AI_PROVIDER', 'AI_API_KEY', 'AI_MODEL', 'SENDER_INTRO', 'FOLLOWUP_MESSAGE') {
    if (-not $envMap[$key] -or $envMap[$key] -like 'CHANGE_ME*') {
        Write-Warning "$key bos. .env dosyasini doldurup bu betigi tekrar calistirin."
    }
}
