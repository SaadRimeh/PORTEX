$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$runtimeDirectory = Join-Path $projectRoot '.portex-data'
$postgresData = Join-Path $runtimeDirectory 'postgres'
$postgresBin = 'C:\Program Files\PostgreSQL\17\bin'

function Stop-ManagedProcess([string]$PidFile, [string]$ExpectedCommand, [string]$Name) {
  if (-not (Test-Path -LiteralPath $PidFile)) { return }
  $processId = [int](Get-Content -LiteralPath $PidFile -Raw)
  $process = Get-CimInstance Win32_Process -Filter "ProcessId = $processId" -ErrorAction SilentlyContinue
  if ($process -and $process.CommandLine -like "*$ExpectedCommand*") {
    Stop-Process -Id $processId -Force
    Write-Host "Stopped $Name." -ForegroundColor Cyan
  }
  Remove-Item -LiteralPath $PidFile -Force -ErrorAction SilentlyContinue
}

Stop-ManagedProcess (Join-Path $runtimeDirectory 'frontend.pid') 'vite.js' 'frontend'
Stop-ManagedProcess (Join-Path $runtimeDirectory 'backend.pid') 'backend/src/server.ts' 'backend'

$pgCtl = Join-Path $postgresBin 'pg_ctl.exe'
if ((Test-Path -LiteralPath $pgCtl) -and (Test-Path -LiteralPath (Join-Path $postgresData 'PG_VERSION'))) {
  & $pgCtl status -D $postgresData *> $null
  if ($LASTEXITCODE -eq 0) {
    & $pgCtl stop -D $postgresData -m fast -w
    if ($LASTEXITCODE -ne 0) { throw 'Local PostgreSQL could not be stopped cleanly.' }
    Write-Host 'Stopped PostgreSQL.' -ForegroundColor Cyan
  }
}

Write-Host 'PORTEX stopped. Local data was preserved.' -ForegroundColor Green
