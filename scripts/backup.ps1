$root = Split-Path $PSScriptRoot -Parent
$backupRoot = Join-Path $root "backups"
$dest = Join-Path $backupRoot ("daily-" + (Get-Date -Format "yyyy-MM-dd_HH-mm"))
$log = Join-Path $backupRoot "backup.log"
New-Item -ItemType Directory -Force $backupRoot | Out-Null

mongodump --uri="mongodb://127.0.0.1:27017/warehouse_infosec?replicaSet=rs0" --out="$dest" 2>&1 |
  ForEach-Object { "$_" } | Add-Content $log
$code = $LASTEXITCODE

if ($code -eq 0) {
  Add-Content $log "$(Get-Date) SUCCESS $dest"
  Write-Host "Backup OK: $dest"
  # keep only the last 7 days
  Get-ChildItem $backupRoot -Directory -Filter "daily-*" |
    Where-Object { $_.CreationTime -lt (Get-Date).AddDays(-7) } |
    Remove-Item -Recurse -Force
} else {
  Add-Content $log "$(Get-Date) FAILED (exit code $code)"
  Write-Host "Backup FAILED, see $log"
  exit 1
}