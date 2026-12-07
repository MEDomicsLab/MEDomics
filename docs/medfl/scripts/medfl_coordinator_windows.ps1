# MEDfl - prepare this Windows PC to be the coordinator (the server of the study)
#
# How to run it: right-click this file -> "Run with PowerShell". Accept the administrator prompt.
#
# It:
#   1. installs Tailscale if needed and connects this PC to the study network (a sign-in link may appear);
#   2. lets the client sites reach MEDomics through the Windows firewall (ports 3000 and 8080,
#      only from the Tailscale network);
#   3. offers to stop the PC from going to sleep when plugged in (a sleeping coordinator stops the study);
#   4. checks that MEDomics is open and reachable, and shows the address the sites will use.
# It changes nothing that is already right: run it again at any time to check the coordinator.
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

function Info($Message) { Write-Host "[MEDfl] $Message" -ForegroundColor Cyan }
function Ok($Message) { Write-Host "[MEDfl] OK   $Message" -ForegroundColor Green }
function Warn($Message) { Write-Host "[MEDfl] !!   $Message" -ForegroundColor Yellow }
# Native commands write notices on stderr: with "Stop", PowerShell 5 would treat them as errors
function Run-Native([scriptblock]$Command) {
  $previous = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try { & $Command } finally { $ErrorActionPreference = $previous }
}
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

try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  $Port = 3000         # MEDomics: the sites connect to it and download the agent from it
  $FlowerPort = 8080   # federated server, open during the trainings

  # ---------- 1. Tailscale ----------
  $Ts = Join-Path $env:ProgramFiles "Tailscale\tailscale.exe"
  if (-not (Test-Path $Ts)) {
    Info "Installing Tailscale..."
    $Arch = if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64") { "arm64" } else { "amd64" }
    $msi = Join-Path $env:TEMP "tailscale-setup.msi"
    Invoke-WebRequest -UseBasicParsing "https://pkgs.tailscale.com/stable/tailscale-setup-latest-$Arch.msi" -OutFile $msi
    Start-Process msiexec.exe -ArgumentList "/i `"$msi`" /qn" -Wait
    Start-Sleep -Seconds 5
    if (-not (Test-Path $Ts)) { Fail "the Tailscale installation failed: install it from https://tailscale.com/download/windows, then run this script again." }
  }
  Run-Native { & $Ts status *> $null }
  if ($LASTEXITCODE -ne 0) {
    Info "Connect this PC to the study network: open the link below and sign in with the Tailscale account of the study."
    Run-Native { & $Ts up --unattended }
    Run-Native { & $Ts status *> $null }
    if ($LASTEXITCODE -ne 0) { Fail "Tailscale is not connected. Open Tailscale from the Start menu, sign in, then run this script again." }
  }
  $Ip = ("" + (Run-Native { & $Ts ip -4 } | Select-Object -First 1)).Trim()
  Ok "Tailscale connected. Address of this PC in the study network: $Ip"

  # ---------- 2. Firewall ----------
  $RuleName = "MEDfl coordinator (Tailscale)"
  Get-NetFirewallRule -DisplayName $RuleName -ErrorAction SilentlyContinue | Remove-NetFirewallRule
  New-NetFirewallRule -DisplayName $RuleName -Direction Inbound -Action Allow -Protocol TCP `
    -LocalPort $Port, $FlowerPort -RemoteAddress "100.64.0.0/10" -Profile Any | Out-Null
  Ok "Firewall: the sites can reach ports $Port and $FlowerPort (only from the Tailscale network)."

  # ---------- 3. Sleep ----------
  $answer = Read-Host "Keep this PC awake while it is plugged in (recommended during the study)? [Y/n]"
  if ($answer -notmatch '^[Nn]') {
    Run-Native { powercfg /change standby-timeout-ac 0; powercfg /change hibernate-timeout-ac 0 }
    Ok "This PC no longer goes to sleep when plugged in. The screen can still turn off."
  } else {
    Warn "Sleep settings unchanged: do not let this PC sleep during a study."
  }

  # ---------- 4. MEDomics ----------
  $listening = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  if (-not $listening) {
    Warn "MEDomics is not open (nothing listens on port $Port). Open MEDomics, wait for its home page, then run this script again to finish the check."
  } else {
    try {
      Invoke-WebRequest -UseBasicParsing "http://${Ip}:$Port/medfl/agent/medfl_agent.py" -OutFile (Join-Path $env:TEMP "medfl_agent_check.py") | Out-Null
      Ok "MEDomics answers on the study network: the sites can download the agent and connect."
    } catch {
      Warn "Something listens on port $Port, but it does not answer like MEDomics: $($_.Exception.Message)"
      Warn "Close the other program that uses port $Port, restart MEDomics, then run this script again."
    }
  }

  Write-Host ""
  Info "Coordinator address (for information): ws://${Ip}:$Port/medfl/rw/ws/agent"
  Info "Next: in MEDomics, open the real-world scene, click Scripts, and check the Tailscale tab."
  Read-Host "Press Enter to close"
} catch {
  Fail $_.Exception.Message
}
