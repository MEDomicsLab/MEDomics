#!/usr/bin/env bash
# MEDfl - show the state of the sites of this Linux machine
#
# How to run it: open a terminal in the folder of this file and type:   bash medfl_status_linux.sh
# (without sudo). It changes nothing.
#
# For each site it shows: its folder, its data files, whether it is running,
# and the last lines of its log (installation, connection to the coordinator, training).

green() { printf '\033[32m%s\033[0m\n' "$*"; }
yellow() { printf '\033[33m%s\033[0m\n' "$*"; }
red() { printf '\033[31m%s\033[0m\n' "$*"; }

USER_HOME="$HOME"
[ -n "${SUDO_USER:-}" ] && USER_HOME="$(getent passwd "$SUDO_USER" | cut -d: -f6)"

echo
if ! command -v tailscale >/dev/null 2>&1; then
  red "Tailscale: not installed"
elif tailscale status >/dev/null 2>&1; then
  green "Tailscale: connected (IP of this machine: $(tailscale ip -4 2>/dev/null | head -n 1))"
else
  red "Tailscale: NOT connected. Run: sudo tailscale up"
fi

FOLDERS=()
[ -f "$USER_HOME/medfl/medfl_agent.json" ] && FOLDERS+=("$USER_HOME/medfl")
for folder in "$USER_HOME"/medfl_sites/*/; do
  folder="${folder%/}"
  [ -f "$folder/medfl_agent.json" ] && FOLDERS+=("$folder")
done
if [ "${#FOLDERS[@]}" -eq 0 ]; then
  yellow "No MEDfl site in $USER_HOME. Run the setup script sent by the coordinator first."
  exit 0
fi

for folder in "${FOLDERS[@]}"; do
  name="$(sed -n 's/.*"agent_id"[^"]*"\([^"]*\)".*/\1/p' "$folder/medfl_agent.json" | head -n 1)"
  echo
  printf '\033[36mSite %s\033[0m\n' "$name"
  echo "   Folder         $folder"
  if [ -f "$folder/data/dataset.csv" ]; then green "   Training data  dataset.csv OK"; else red "   Training data  MISSING: put dataset.csv in $folder/data"; fi
  if [ -f "$folder/data/holdout.csv" ]; then green "   Holdout data   holdout.csv OK"; else yellow "   Holdout data   none (only needed for the holdout test)"; fi
  if systemctl is-active --quiet "medfl-agent-$name" 2>/dev/null; then
    green "   Running        yes (service medfl-agent-$name)"
  elif pgrep -f -- "--site $folder\$" >/dev/null 2>&1; then
    green "   Running        yes (app window)"
  else
    red "   Running        NO: run 'sudo bash medfl_sites_linux.sh' again, or open 'MEDfl $name' from the applications menu"
  fi
  if [ -f "$folder/logs/agent.log" ]; then
    echo "   Last lines of the log:"
    tail -n 5 "$folder/logs/agent.log" | sed 's/^/      /'
  else
    yellow "   Log            no log yet (the site has never started)"
  fi
done
echo
echo "A ready site shows 'HELLO sent' near the end of its log. 'Connection error' means MEDomics is closed on the coordinator or Tailscale is disconnected."
