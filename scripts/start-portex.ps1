[CmdletBinding()]
param(
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$runtimeDirectory = Join-Path $projectRoot '.portex-data'
$postgresData = Join-Path $runtimeDirectory 'postgres'
$postgresLog = Join-Path $runtimeDirectory 'postgres.log'
$localEnvironmentFile = Join-Path $projectRoot '.env.local'
$backendPidFile = Join-Path $runtimeDirectory 'backend.pid'
$frontendPidFile = Join-Path $runtimeDirectory 'frontend.pid'
$postgresPort = 55432
$postgresBin = 'C:\Program Files\PostgreSQL\17\bin'

Set-Location -LiteralPath $projectRoot

function Write-Step([string]$Message) {
  Write-Host "`n==> $Message" -ForegroundColor Cyan
}

function Require-Command([string]$Name, [string]$InstallHint) {
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    throw "$Name is required. $InstallHint"
  }
}

function Import-DotEnv([string]$Path) {
  foreach ($line in Get-Content -LiteralPath $Path) {
    if ($line -match '^\s*#' -or $line -notmatch '=') { continue }
    $name, $value = $line -split '=', 2
    [Environment]::SetEnvironmentVariable($name.Trim(), $value.Trim(), 'Process')
  }
}

function Test-Http([string]$Url) {
  try {
    $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3
    return $response.StatusCode -ge 200 -and $response.StatusCode -lt 400
  } catch {
    return $false
  }
}

function Wait-ForHttp([string]$Url, [string]$Name, [int]$Seconds = 60) {
  $deadline = (Get-Date).AddSeconds($Seconds)
  do {
    if (Test-Http $Url) { return }
    Start-Sleep -Milliseconds 750
  } while ((Get-Date) -lt $deadline)
  throw "$Name did not become ready. Check the logs in $runtimeDirectory."
}

function Get-ManagedProcess([string]$PidFile, [string]$ExpectedCommand) {
  if (-not (Test-Path -LiteralPath $PidFile)) { return $null }
  $processId = [int](Get-Content -LiteralPath $PidFile -Raw)
  $process = Get-CimInstance Win32_Process -Filter "ProcessId = $processId" -ErrorAction SilentlyContinue
  if ($process -and $process.CommandLine -like "*$ExpectedCommand*") { return $process }
  Remove-Item -LiteralPath $PidFile -Force -ErrorAction SilentlyContinue
  return $null
}

Require-Command 'node' 'Install Node.js 24 or newer.'
Require-Command 'npm' 'Install npm 11 or newer.'

$nodeMajor = [int]((node --version).TrimStart('v').Split('.')[0])
if ($nodeMajor -lt 24) { throw 'PORTEX requires Node.js 24 or newer.' }

$requiredPostgresTools = @('initdb.exe', 'pg_ctl.exe', 'pg_isready.exe', 'createdb.exe', 'psql.exe')
foreach ($tool in $requiredPostgresTools) {
  if (-not (Test-Path -LiteralPath (Join-Path $postgresBin $tool))) {
    throw "PostgreSQL 17 is required at $postgresBin."
  }
}

New-Item -ItemType Directory -Path $runtimeDirectory -Force | Out-Null

if (-not (Test-Path -LiteralPath $localEnvironmentFile)) {
  Write-Step 'Creating local PORTEX settings'
  $databasePassword = [guid]::NewGuid().ToString('N')
  $jwtSecret = ([guid]::NewGuid().ToString('N')) + ([guid]::NewGuid().ToString('N'))
  $environment = @"
APP_RUNTIME=development
APP_PORT=3000
FRONTEND_ORIGIN=http://localhost:5173
TERMINAL_TIMEZONE=Asia/Damascus
LOG_LEVEL=info
LOG_PRETTY=false
DATABASE_URL=postgresql://portex:$databasePassword@127.0.0.1:$postgresPort/portex?schema=public
REDIS_URL=redis://127.0.0.1:6379
JWT_ACCESS_SECRET=$jwtSecret
JWT_ACCESS_TTL=15m
REFRESH_TTL_DAYS=7
COOKIE_SECURE=false
RATE_LIMIT_MAX=300
TRUST_PROXY=0
UPLOAD_DIRECTORY=./uploads
MAX_UPLOAD_BYTES=10485760
VITE_API_URL=/api/v1
VITE_SOCKET_URL=/
"@
  [System.IO.File]::WriteAllText($localEnvironmentFile, $environment, [System.Text.UTF8Encoding]::new($false))
}

Import-DotEnv $localEnvironmentFile
$databasePassword = ([uri]$env:DATABASE_URL).UserInfo.Split(':', 2)[1]

if (-not (Test-Path -LiteralPath (Join-Path $postgresData 'PG_VERSION'))) {
  Write-Step 'Initializing local PostgreSQL data on drive D'
  $passwordFile = Join-Path $runtimeDirectory 'postgres-password.tmp'
  try {
    [System.IO.File]::WriteAllText($passwordFile, $databasePassword, [System.Text.UTF8Encoding]::new($false))
    & (Join-Path $postgresBin 'initdb.exe') -D $postgresData -U portex --pwfile=$passwordFile --auth-local=trust --auth-host=scram-sha-256 --encoding=UTF8 --no-locale
    if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL initialization failed.' }
  } finally {
    Remove-Item -LiteralPath $passwordFile -Force -ErrorAction SilentlyContinue
  }
}

$pgCtl = Join-Path $postgresBin 'pg_ctl.exe'
$pgReady = Join-Path $postgresBin 'pg_isready.exe'
& $pgCtl status -D $postgresData *> $null
if ($LASTEXITCODE -ne 0) {
  Write-Step 'Starting local PostgreSQL'
  & $pgCtl start -D $postgresData -l $postgresLog -o "-p $postgresPort -h 127.0.0.1" -w
  if ($LASTEXITCODE -ne 0) { throw "PostgreSQL could not start. Check $postgresLog." }
}

& $pgReady -h 127.0.0.1 -p $postgresPort -U portex *> $null
if ($LASTEXITCODE -ne 0) { throw 'Local PostgreSQL is not accepting connections.' }

$previousPgPassword = $env:PGPASSWORD
$env:PGPASSWORD = $databasePassword
try {
  [string]$databaseExists = & (Join-Path $postgresBin 'psql.exe') -h 127.0.0.1 -p $postgresPort -U portex -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'portex'"
  if ($databaseExists.Trim() -ne '1') {
    Write-Step 'Creating PORTEX database'
    & (Join-Path $postgresBin 'createdb.exe') -h 127.0.0.1 -p $postgresPort -U portex portex
    if ($LASTEXITCODE -ne 0) { throw 'Could not create the PORTEX database.' }
  }
} finally {
  $env:PGPASSWORD = $previousPgPassword
}

if (-not (Test-Path -LiteralPath (Join-Path $projectRoot 'node_modules'))) {
  Write-Step 'Installing application packages (first run only)'
  npm install
  if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }
}

Write-Step 'Applying database migrations'
npm run db:migrate -w backend
if ($LASTEXITCODE -ne 0) { throw 'Database migration failed.' }

Write-Step 'Loading the deterministic demo data'
npm run db:seed -w backend
if ($LASTEXITCODE -ne 0) { throw 'Database seed failed.' }

$backendProcess = Get-ManagedProcess $backendPidFile 'backend/src/server.ts'
if (-not $backendProcess) {
  Write-Step 'Starting PORTEX backend'
  $backend = Start-Process -FilePath (Get-Command node).Source `
    -ArgumentList '--env-file=.env.local', 'backend/src/server.ts' `
    -WorkingDirectory $projectRoot `
    -RedirectStandardOutput (Join-Path $runtimeDirectory 'backend.log') `
    -RedirectStandardError (Join-Path $runtimeDirectory 'backend-error.log') `
    -PassThru -WindowStyle Hidden
  [System.IO.File]::WriteAllText($backendPidFile, [string]$backend.Id)
}

$frontendProcess = Get-ManagedProcess $frontendPidFile 'vite.js'
if (-not $frontendProcess) {
  Write-Step 'Starting PORTEX frontend'
  $vite = Join-Path $projectRoot 'node_modules\vite\bin\vite.js'
  $frontend = Start-Process -FilePath (Get-Command node).Source `
    -ArgumentList $vite, '--host', '127.0.0.1', '--port', '5173' `
    -WorkingDirectory (Join-Path $projectRoot 'frontend') `
    -RedirectStandardOutput (Join-Path $runtimeDirectory 'frontend.log') `
    -RedirectStandardError (Join-Path $runtimeDirectory 'frontend-error.log') `
    -PassThru -WindowStyle Hidden
  [System.IO.File]::WriteAllText($frontendPidFile, [string]$frontend.Id)
}

Write-Step 'Waiting for PORTEX health checks'
Wait-ForHttp 'http://127.0.0.1:3000/health/ready' 'Backend'
Wait-ForHttp 'http://127.0.0.1:5173/' 'Frontend'

Write-Host "`nPORTEX is ready: http://localhost:5173" -ForegroundColor Green
Write-Host 'Demo login: admin / PortexDemo2026!' -ForegroundColor Green
Write-Host "Local data: $runtimeDirectory" -ForegroundColor DarkGray

if (-not $NoBrowser) {
  Start-Process 'http://localhost:5173'
}
