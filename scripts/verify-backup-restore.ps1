[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$BackupPath
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$postgresBin = 'C:\Program Files\PostgreSQL\17\bin'
$environmentFile = Join-Path $projectRoot '.env.local'
$resolvedBackup = (Resolve-Path -LiteralPath $BackupPath).Path
$databaseLine = Get-Content -LiteralPath $environmentFile | Where-Object { $_ -like 'DATABASE_URL=*' } | Select-Object -First 1
$databaseUrl = [uri]($databaseLine -replace '^DATABASE_URL=', '')
$databaseUser, $databasePassword = $databaseUrl.UserInfo.Split(':', 2)
$verificationDatabase = 'portex_restore_check_' + [guid]::NewGuid().ToString('N').Substring(0, 8)
$queryFile = Join-Path $projectRoot '.portex-data\restore-verification.sql'
$previousPassword = $env:PGPASSWORD
$env:PGPASSWORD = $databasePassword

try {
  & (Join-Path $postgresBin 'createdb.exe') -h $databaseUrl.Host -p $databaseUrl.Port -U $databaseUser $verificationDatabase
  if ($LASTEXITCODE -ne 0) { throw 'Could not create the isolated restore verification database.' }

  & (Join-Path $postgresBin 'pg_restore.exe') -h $databaseUrl.Host -p $databaseUrl.Port -U $databaseUser -d $verificationDatabase --no-owner --no-privileges $resolvedBackup
  if ($LASTEXITCODE -ne 0) { throw 'Backup restore failed.' }

  [System.IO.File]::WriteAllText($queryFile, 'SELECT (SELECT count(*) FROM "User"), (SELECT count(*) FROM "Container"), (SELECT count(*) FROM "Invoice");', [System.Text.UTF8Encoding]::new($false))
  $counts = & (Join-Path $postgresBin 'psql.exe') -h $databaseUrl.Host -p $databaseUrl.Port -U $databaseUser -d $verificationDatabase -tA -f $queryFile
  if ($LASTEXITCODE -ne 0 -or -not $counts) { throw 'Restored database verification query failed.' }
  Write-Host "Restore verification passed (users, containers, invoices): $($counts.Trim())" -ForegroundColor Green
} finally {
  & (Join-Path $postgresBin 'dropdb.exe') -h $databaseUrl.Host -p $databaseUrl.Port -U $databaseUser --if-exists $verificationDatabase 2>$null
  Remove-Item -LiteralPath $queryFile -Force -ErrorAction SilentlyContinue
  $env:PGPASSWORD = $previousPassword
}
