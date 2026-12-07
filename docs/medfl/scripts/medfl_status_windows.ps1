# MEDfl - show the state of the sites of this Windows PC
#
# How to run it: right-click this file -> "Run with PowerShell". It changes nothing.
#
# For each site it shows: its folder, its data files, whether it is running,
# and the last lines of its log (installation, connection to the coordinator, training).
$ErrorActionPreference = "SilentlyContinue"

function Line($Label, $Value, $Color) { Write-Host ("   {0,-14}" -f $Label) -NoNewline; Write-Host $Value -ForegroundColor $Color }

Write-Host ""
$Ts = Join-Path $env:ProgramFiles "Tailscale\tailscale.exe"
if (-not (Test-Path $Ts)) {
  Write-Host "Tailscale: not installed" -ForegroundColor Red
} else {
  & $Ts status *> $null
  if ($LASTEXITCODE -eq 0) {
    Write-Host "Tailscale: connected (IP of this PC: $((& $Ts ip -4 | Select-Object -First 1)))" -ForegroundColor Green
  } else {
    Write-Host "Tailscale: NOT connected. Open Tailscale from the Start menu and sign in." -ForegroundColor Red
  }
}

$Sites = [ordered]@{}
if (Test-Path "C:\medfl\medfl_agent.json") {
  $Sites[(Get-Content "C:\medfl\medfl_agent.json" -Raw | ConvertFrom-Json).agent_id] = "C:\medfl"
}
if (Test-Path "C:\medfl_sites") {
  Get-ChildItem "C:\medfl_sites" -Directory | Where-Object { Test-Path "$($_.FullName)\medfl_agent.json" } | ForEach-Object {
    $Sites[(Get-Content "$($_.FullName)\medfl_agent.json" -Raw | ConvertFrom-Json).agent_id] = $_.FullName
  }
}
if ($Sites.Count -eq 0) {
  Write-Host "No MEDfl site on this PC. Run the setup script sent by the coordinator first." -ForegroundColor Yellow
  Read-Host "Press Enter to close"
  exit
}

$Processes = Get-CimInstance Win32_Process -Filter "Name like 'python%'"
foreach ($entry in $Sites.GetEnumerator()) {
  $SiteId = $entry.Key
  $Folder = $entry.Value
  Write-Host ""
  Write-Host "Site $SiteId" -ForegroundColor Cyan
  Line "Folder" $Folder "Gray"

  $dataset = Test-Path "$Folder\data\dataset.csv"
  $holdout = Test-Path "$Folder\data\holdout.csv"
  Line "Training data" $(if ($dataset) { "dataset.csv OK" } else { "MISSING: put dataset.csv in $Folder\data" }) $(if ($dataset) { "Green" } else { "Red" })
  Line "Holdout data" $(if ($holdout) { "holdout.csv OK" } else { "none (only needed for the holdout test)" }) $(if ($holdout) { "Green" } else { "Yellow" })

  $running = $Processes | Where-Object { $_.CommandLine -and ($_.CommandLine -like "*$Folder\medfl_agent.py*" -or $_.CommandLine -like "*--site `"$Folder`"*") }
  Line "Running" $(if ($running) { "yes" } else { "NO: start it with its desktop shortcut 'MEDfl $SiteId', or log out and back in" }) $(if ($running) { "Green" } else { "Red" })

  $log = "$Folder\logs\agent.log"
  if (Test-Path $log) {
    Write-Host "   Last lines of the log:" -ForegroundColor Gray
    Get-Content $log -Tail 5 | ForEach-Object { Write-Host "      $_" -ForegroundColor DarkGray }
  } else {
    Line "Log" "no log yet (the site has never started)" "Yellow"
  }
}
Write-Host ""
Write-Host "A ready site shows 'HELLO sent' near the end of its log. 'Connection error' means MEDomics is closed on the coordinator or Tailscale is disconnected." -ForegroundColor Gray
Read-Host "Press Enter to close"
