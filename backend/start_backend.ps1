# Persistent backend supervisor: runs Django with --noreload (single process,
# avoids the Supabase connection cap) and auto-restarts if it ever exits
# (crash, terminal/machine sleep, etc.). Stop with Ctrl+C in the terminal.
$ErrorActionPreference = "Continue"
Set-Location -LiteralPath $PSScriptRoot
while ($true) {
    Write-Host "[supervisor] starting backend $(Get-Date -Format o)"
    & "$PSScriptRoot\.venv\Scripts\python.exe" manage.py runserver 127.0.0.1:8000 --noreload
    Write-Host "[supervisor] backend exited; restarting in 2s $(Get-Date -Format o)"
    Start-Sleep -Seconds 2
}