#!/usr/bin/env bash
# MEDfl - show the state of the sites of this Mac
#
# How to run it: open Terminal, type "bash " (with a space), drag this file into the window, press Enter.
# It changes nothing.
#
# For each site it shows: its folder, its data files, whether it is running,
# and the last lines of its log (installation, connection to the coordinator, training).

green() { printf '\033[32m%s\033[0m\n' "$*"; }
yellow() { printf '\033[33m%s\033[0m\n' "$*"; }
red() { printf '\033[31m%s\033[0m\n' "$*"; }

echo
TS=""
for cand in /Applications/Tailscale.app/Contents/MacOS/Tailscale "$(command -v tailscale || true)"; do
  if [ -n "$cand" ] && [ -x "$cand" ]; then TS="$cand"; break; fi
done
if [ -z "$TS" ]; then
  red "Tailscale: not installed"
elif "$TS" status >/dev/null 2>&1; then
  green "Tailscale: connected (IP of this Mac: $("$TS" ip -4 2>/dev/null | head -n 1))"
else
  red "Tailscale: NOT connected. Open the Tailscale app and sign in."
fi

FOLDERS=()
[ -f "$HOME/medfl/medfl_agent.json" ] && FOLDERS+=("$HOME/medfl")
for folder in "$HOME"/medfl_sites/*/; do
  folder="${folder%/}"
  [ -f "$folder/medfl_agent.json" ] && FOLDERS+=("$folder")
done
if [ "${#FOLDERS[@]}" -eq 0 ]; then
  yellow "No MEDfl site on this Mac. Run the setup script sent by the coordinator first."
  exit 0
fi

for folder in "${FOLDERS[@]}"; do
  name="$(sed -n 's/.*"agent_id"[^"]*"\([^"]*\)".*/\1/p' "$folder/medfl_agent.json" | head -n 1)"
  echo
  printf '\033[36mSite %s\033[0m\n' "$name"
  echo "   Folder         $folder"
  if [ -f "$folder/data/dataset.csv" ]; then green "   Training data  dataset.csv OK"; else red "   Training data  MISSING: put dataset.csv in $folder/data"; fi
  if [ -f "$folder/data/holdout.csv" ]; then green "   Holdout data   holdout.csv OK"; else yellow "   Holdout data   none (only needed for the holdout test)"; fi
  if pgrep -f -- "$folder/medfl_agent.py" >/dev/null 2>&1 || pgrep -f -- "--site $folder\$" >/dev/null 2>&1; then
    green "   Running        yes"
  else
    red "   Running        NO: run medfl_sites_macos.sh again, or log out and back in"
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
