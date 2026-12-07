#!/usr/bin/env bash
# MEDfl - remove a site from this Linux machine
#
# How to run it: open a terminal in the folder of this file and type:   sudo bash medfl_remove_site_linux.sh
#
# It stops the site, removes its service or app window and deletes its folder (with the copy of the data
# that was put in it). Type ALL to remove every MEDfl site of this machine. Tailscale and Python stay installed.
set -euo pipefail

info() { echo "[MEDfl] $*"; }
fail() { echo "[MEDfl] ERROR: $*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || fail "run this script with sudo: sudo bash $0"
RUN_USER="${SUDO_USER:-root}"
RUN_HOME="$(getent passwd "$RUN_USER" | cut -d: -f6)"

stop_site() {  # $1 = site name, $2 = folder
  systemctl disable --now "medfl-agent-$1" >/dev/null 2>&1 || true
  rm -f "/etc/systemd/system/medfl-agent-$1.service"
  rm -f "$RUN_HOME/.config/autostart/medfl-$1.desktop" "$RUN_HOME/.local/share/applications/medfl-$1.desktop"
  pkill -f -- "$2/" 2>/dev/null || true
  pkill -f -- "--site $2\$" 2>/dev/null || true
}

[ -f "$RUN_HOME/medfl/medfl_agent.json" ] || fail "there is no MEDfl site in $RUN_HOME."
FIRST_SITE="$(sed -n 's/.*"agent_id"[^"]*"\([^"]*\)".*/\1/p' "$RUN_HOME/medfl/medfl_agent.json" | head -n 1)"
OTHERS=""
for folder in "$RUN_HOME"/medfl_sites/*/; do
  [ -f "${folder}medfl_agent.json" ] && OTHERS="$OTHERS $(basename "$folder")"
done

echo
info "Sites on this machine: $FIRST_SITE$OTHERS"
echo "Type the name of the site to remove, or ALL to remove every site."
echo "($FIRST_SITE is the first site: it can only be removed with ALL, because the other sites use its settings.)"
read -r -p "Site to remove: " CHOICE
[ -n "$CHOICE" ] || { info "Nothing removed."; exit 0; }

if [ "$CHOICE" = "ALL" ]; then
  read -r -p "This deletes ~/medfl, ~/medfl_sites and the data copied in them. Type YES to confirm: " CONFIRM
  [ "$CONFIRM" = "YES" ] || { info "Nothing removed."; exit 0; }
  stop_site "$FIRST_SITE" "$RUN_HOME/medfl"
  for name in $OTHERS; do stop_site "$name" "$RUN_HOME/medfl_sites/$name"; done
  systemctl daemon-reload
  sleep 2
  rm -rf "$RUN_HOME/medfl" "$RUN_HOME/medfl_sites" "$RUN_HOME/medfl_app_env"
  info "All MEDfl sites were removed from this machine."
else
  [ "$CHOICE" != "$FIRST_SITE" ] || fail "$FIRST_SITE is the first site: remove it with ALL."
  [[ "$CHOICE" =~ ^[A-Za-z0-9][A-Za-z0-9-]*$ ]] && [ -f "$RUN_HOME/medfl_sites/$CHOICE/medfl_agent.json" ] \
    || fail "there is no site named '$CHOICE' on this machine."
  read -r -p "This deletes ~/medfl_sites/$CHOICE and the data copied in it. Type YES to confirm: " CONFIRM
  [ "$CONFIRM" = "YES" ] || { info "Nothing removed."; exit 0; }
  stop_site "$CHOICE" "$RUN_HOME/medfl_sites/$CHOICE"
  systemctl daemon-reload
  sleep 2
  rm -rf "$RUN_HOME/medfl_sites/$CHOICE"
  info "Site $CHOICE was removed."
fi
