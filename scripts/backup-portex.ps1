[CmdletBinding()]
param(
  [string]$Destination
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$postgresBin = 'C:\Program Files\PostgreSQL\17\bin'
$environmentFile = Join-Path $projectRoot '.env.local'

if (-not $Destination) { $Destination = Join-Path $projectRoot 'backups' }
if (-not [System.IO.Path]::IsPathRooted($Destination)) { $Destination = Join-Path $projectRoot $Destination }
if (-not (Test-Path -LiteralPath $environmentFile)) { throw 'Run START.bat once before creating a backup.' }

$databaseLine = Get-Content -LiteralPath $environmentFile | Where-Object { $_ -like 'DATABASE_URL=*' } | Select-Object -First 1
if (-not $databaseLine) { throw 'DATABASE_URL is missing from .env.local.' }
$databaseUrl = [uri]($databaseLine -replace '^DATABASE_URL=', '')
$databaseName = $databaseUrl.AbsolutePath.Trim('/')
$databaseUser, $databasePassword = $databaseUrl.UserInfo.Split(':', 2)

$pgDump = Join-Path $postgresBin 'pg_dump.exe'
if (-not (Test-Path -LiteralPath $pgDump)) { throw 'PostgreSQL 17 pg_dump.exe was not found.' }

New-Item -ItemType Directory -Path $Destination -Force | Out-Null
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
$dumpPath = Join-Path $Destination "portex-$stamp.dump"
$uploadsPath = Join-Path $Destination "portex-uploads-$stamp.tar.gz"
$checksumPath = Join-Path $Destination "portex-$stamp.sha256"

$previousPassword = $env:PGPASSWORD
$env:PGPASSWORD = $databasePassword
try {
  & $pgDump -h $databaseUrl.Host -p $databaseUrl.Port -U $databaseUser -d $databaseName --format=custom --file=$dumpPath
  if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL backup failed.' }
} finally {
  $env:PGPASSWORD = $previousPassword
}

& tar.exe -czf $uploadsPath -C (Join-Path $projectRoot 'uploads') .
if ($LASTEXITCODE -ne 0) { throw 'Uploads archive failed.' }

$dumpHash = (Get-FileHash -LiteralPath $dumpPath -Algorithm SHA256).Hash.ToLowerInvariant()
$uploadsHash = (Get-FileHash -LiteralPath $uploadsPath -Algorithm SHA256).Hash.ToLowerInvariant()
$checksums = "$dumpHash  $([System.IO.Path]::GetFileName($dumpPath))`n$uploadsHash  $([System.IO.Path]::GetFileName($uploadsPath))`n"
[System.IO.File]::WriteAllText($checksumPath, $checksums, [System.Text.UTF8Encoding]::new($false))

Write-Host 'PORTEX backup completed.' -ForegroundColor Green
Write-Host $dumpPath
Write-Host $uploadsPath
Write-Host $checksumPath
