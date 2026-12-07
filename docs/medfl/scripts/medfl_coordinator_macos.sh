#!/usr/bin/env bash
# MEDfl - prepare this Mac to be the coordinator (the server of the study)
#
# How to run it: open Terminal, type "bash " (with a space), drag this file into the window, press Enter.
# Do not use sudo: the script asks for your password only to change the sleep settings, if you accept.
#
# It:
#   1. checks that Tailscale is installed and connects this Mac to the study network;
#   2. offers to stop the Mac from going to sleep when plugged in (a sleeping coordinator stops the study);
#   3. checks that MEDomics is open and reachable, and shows the address the sites will use.
# It changes nothing that is already right: run it again at any time to check the coordinator.
set -uo pipefail

PORT=3000   # MEDomics: the sites connect to it and download the agent from it
info() { echo "[MEDfl] $*"; }
ok() { printf '\033[32m[MEDfl] OK   %s\033[0m\n' "$*"; }
warn() { printf '\033[33m[MEDfl] !!   %s\033[0m\n' "$*"; }
fail() { printf '\033[31m[MEDfl] ERROR: %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" -ne 0 ] || fail "run this script without sudo"

# ---------- 1. Tailscale ----------
TS=""
for cand in /Applications/Tailscale.app/Contents/MacOS/Tailscale "$(command -v tailscale || true)"; do
  if [ -n "$cand" ] && [ -x "$cand" ]; then TS="$cand"; break; fi
done
if [ -z "$TS" ]; then
  open "https://tailscale.com/download/mac" 2>/dev/null || true
  fail "Tailscale is not installed. Install it from the page that just opened, open it once, then run this script again."
fi
if ! "$TS" status >/dev/null 2>&1; then
  info "Connect this Mac to the study network: open the link below and sign in with the Tailscale account of the study."
  "$TS" up || true
  "$TS" status >/dev/null 2>&1 || fail "Tailscale is not connected. Open the Tailscale app (menu bar), sign in, then run this script again."
fi
IP="$("$TS" ip -4 2>/dev/null | head -n 1)"
ok "Tailscale connected. Address of this Mac in the study network: $IP"

# ---------- 2. Sleep ----------
read -r -p "Keep this Mac awake while it is plugged in (recommended during the study)? [Y/n] " ANSWER
if [[ ! "$ANSWER" =~ ^[Nn] ]]; then
  if sudo pmset -c sleep 0 disksleep 0; then
    ok "This Mac no longer goes to sleep when plugged in. The screen can still turn off."
  else
    warn "the sleep settings could not be changed."
  fi
else
  warn "Sleep settings unchanged: do not let this Mac sleep during a study."
fi

# ---------- 3. MEDomics ----------
if ! lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  warn "MEDomics is not open (nothing listens on port $PORT). Open MEDomics, wait for its home page, then run this script again to finish the check."
elif curl -fsS -m 10 "http://$IP:$PORT/medfl/agent/medfl_agent.py" -o /dev/null; then
  ok "MEDomics answers on the study network: the sites can download the agent and connect."
else
  warn "Something listens on port $PORT, but it does not answer on the study network."
  warn "If macOS asked to allow incoming connections for MEDomics, click Allow (System Settings > Network > Firewall > Options)."
fi

echo
info "Coordinator address (for information): ws://$IP:$PORT/medfl/rw/ws/agent"
info "Next: in MEDomics, open the real-world scene, click Scripts, and check the Tailscale tab."
