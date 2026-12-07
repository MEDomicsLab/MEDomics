#!/usr/bin/env bash
# MEDfl - remove a site from this Mac
#
# How to run it: open Terminal, type "bash " (with a space), drag this file into the window, press Enter.
# Do not use sudo.
#
# It stops the site, removes its start at login and deletes its folder (with the copy of the data
# that was put in it). Type ALL to remove every MEDfl site of this Mac. Tailscale and Python stay installed.
set -euo pipefail

info() { echo "[MEDfl] $*"; }
fail() { echo "[MEDfl] ERROR: $*" >&2; exit 1; }

[ "$(id -u)" -ne 0 ] || fail "run this script without sudo"
AGENTS="$HOME/Library/LaunchAgents"

stop_site() {  # $1 = site name, $2 = folder
  launchctl bootout "gui/$(id -u)/org.medomics.medfl-agent.$1" 2>/dev/null || true
  rm -f "$AGENTS/org.medomics.medfl-agent.$1.plist"
  pkill -f -- "$2/" 2>/dev/null || true
  pkill -f -- "--site $2\$" 2>/dev/null || true
}

[ -f "$HOME/medfl/medfl_agent.json" ] || fail "there is no MEDfl site on this Mac."
FIRST_SITE="$(sed -n 's/.*"agent_id"[^"]*"\([^"]*\)".*/\1/p' "$HOME/medfl/medfl_agent.json" | head -n 1)"
OTHERS=""
for folder in "$HOME"/medfl_sites/*/; do
  [ -f "${folder}medfl_agent.json" ] && OTHERS="$OTHERS $(basename "$folder")"
done

echo
info "Sites on this Mac: $FIRST_SITE$OTHERS"
echo "Type the name of the site to remove, or ALL to remove every site."
echo "($FIRST_SITE is the first site: it can only be removed with ALL, because the other sites use its settings.)"
read -r -p "Site to remove: " CHOICE
[ -n "$CHOICE" ] || { info "Nothing removed."; exit 0; }

if [ "$CHOICE" = "ALL" ]; then
  read -r -p "This deletes ~/medfl, ~/medfl_sites and the data copied in them. Type YES to confirm: " CONFIRM
  [ "$CONFIRM" = "YES" ] || { info "Nothing removed."; exit 0; }
  stop_site "$FIRST_SITE" "$HOME/medfl"
  for name in $OTHERS; do stop_site "$name" "$HOME/medfl_sites/$name"; done
  sleep 2
  rm -rf "$HOME/medfl" "$HOME/medfl_sites" "$HOME/medfl_app_env"
  info "All MEDfl sites were removed from this Mac."
else
  [ "$CHOICE" != "$FIRST_SITE" ] || fail "$FIRST_SITE is the first site: remove it with ALL."
  [[ "$CHOICE" =~ ^[A-Za-z0-9][A-Za-z0-9-]*$ ]] && [ -f "$HOME/medfl_sites/$CHOICE/medfl_agent.json" ] \
    || fail "there is no site named '$CHOICE' on this Mac."
  read -r -p "This deletes ~/medfl_sites/$CHOICE and the data copied in it. Type YES to confirm: " CONFIRM
  [ "$CONFIRM" = "YES" ] || { info "Nothing removed."; exit 0; }
  stop_site "$CHOICE" "$HOME/medfl_sites/$CHOICE"
  sleep 2
  rm -rf "$HOME/medfl_sites/$CHOICE"
  info "Site $CHOICE was removed."
fi
