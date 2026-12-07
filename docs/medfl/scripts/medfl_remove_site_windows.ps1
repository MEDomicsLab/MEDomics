# MEDfl - remove a site from this Windows PC
#
# How to run it: right-click this file -> "Run with PowerShell". Accept the administrator prompt.
#
# It stops the site, removes its start at login and its desktop shortcut, and deletes its folder
# (with the copy of the data that was put in it). Type ALL to remove every MEDfl site of this PC.
# Tailscale and Python stay installed.
$ErrorActionPreference = "Stop"

function Info($Message) { Write-Host "[MEDfl] $Message" -ForegroundColor Cyan }
function Fail($Message) {
  Write-Host "[MEDfl] ERROR: $Message" -ForegroundColor Red
  Read-Host "Press Enter to close"
  exit 1
}

$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Start-Process powershell.exe -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
  exit
}

function Stop-Site($SiteId, $Folder) {
  Stop-ScheduledTask -TaskName "MEDfl agent $SiteId" -ErrorAction SilentlyContinue
  # The agent, its training process and the app window of this site
  Get-CimInstance Win32_Process -Filter "Name like 'python%'" | Where-Object {
    $_.CommandLine -and ($_.CommandLine -like "*$Folder\*" -or $_.CommandLine -like "*--site `"$Folder`"*")
  } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Unregister-ScheduledTask -TaskName "MEDfl agent $SiteId" -Confirm:$false -ErrorAction SilentlyContinue
  Remove-Item -Force (Join-Path ([Environment]::GetFolderPath("Desktop")) "MEDfl $SiteId.lnk") -ErrorAction SilentlyContinue
}

try {
  $Sites = [ordered]@{}
  if (Test-Path "C:\medfl\medfl_agent.json") {
    $Sites[(Get-Content "C:\medfl\medfl_agent.json" -Raw | ConvertFrom-Json).agent_id] = "C:\medfl"
  }
  if (Test-Path "C:\medfl_sites") {
    Get-ChildItem "C:\medfl_sites" -Directory | Where-Object { Test-Path "$($_.FullName)\medfl_agent.json" } | ForEach-Object {
      $Sites[$_.Name] = $_.FullName
    }
  }
  if ($Sites.Count -eq 0) { Fail "there is no MEDfl site on this PC." }

  $FirstSite = @($Sites.Keys)[0]
  Write-Host ""
  Info "Sites on this PC: $($Sites.Keys -join ', ')"
  Write-Host "Type the name of the site to remove, or ALL to remove every site."
  Write-Host "($FirstSite is the first site: it can only be removed with ALL, because the other sites use its settings.)"
  $choice = (Read-Host "Site to remove").Trim()
  if (-not $choice) { Info "Nothing removed."; Read-Host "Press Enter to close"; exit }

  if ($choice -ceq "ALL") {
    $confirm = Read-Host "This deletes C:\medfl, C:\medfl_sites and the data copied in them. Type YES to confirm"
    if ($confirm -cne "YES") { Info "Nothing removed."; Read-Host "Press Enter to close"; exit }
    foreach ($entry in @($Sites.GetEnumerator())) { Stop-Site $entry.Key $entry.Value }
    Get-ScheduledTask -TaskName "MEDfl agent*" -ErrorAction SilentlyContinue | Unregister-ScheduledTask -Confirm:$false -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    Remove-Item -Recurse -Force "C:\medfl_sites", "C:\medfl" -ErrorAction SilentlyContinue
    Info "All MEDfl sites were removed from this PC."
  } else {
    if (-not $Sites.Contains($choice)) { Fail "there is no site named '$choice' on this PC." }
    if ($choice -eq $FirstSite) { Fail "$FirstSite is the first site: remove it with ALL." }
    $confirm = Read-Host "This deletes $($Sites[$choice]) and the data copied in it. Type YES to confirm"
    if ($confirm -cne "YES") { Info "Nothing removed."; Read-Host "Press Enter to close"; exit }
    Stop-Site $choice $Sites[$choice]
    Start-Sleep -Seconds 2
    Remove-Item -Recurse -Force $Sites[$choice]
    Info "Site $choice was removed."
  }
  Read-Host "Press Enter to close"
} catch {
  Fail $_.Exception.Message
}
