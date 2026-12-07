#!/usr/bin/env bash
# MEDfl - prepare this Linux computer to be the coordinator (the server of the study)
#
# How to run it: open a terminal in the folder of this file and type:   sudo bash medfl_coordinator_linux.sh
#
# It:
#   1. installs Tailscale if needed and connects this computer to the study network (a sign-in link may appear);
#   2. lets the client sites reach MEDomics through the firewall, if one is active (ports 3000 and 8080,
#      only through the Tailscale network);
#   3. offers to stop the computer from going to sleep (a sleeping coordinator stops the study);
#   4. checks that MEDomics is open and reachable, and shows the address the sites will use.
# It changes nothing that is already right: run it again at any time to check the coordinator.
set -uo pipefail

PORT=3000          # MEDomics: the sites connect to it and download the agent from it
FLOWER_PORT=8080   # federated server, open during the trainings
info() { echo "[MEDfl] $*"; }
ok() { printf '\033[32m[MEDfl] OK   %s\033[0m\n' "$*"; }
warn() { printf '\033[33m[MEDfl] !!   %s\033[0m\n' "$*"; }
fail() { printf '\033[31m[MEDfl] ERROR: %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || fail "run this script with sudo: sudo bash $0"

# ---------- 1. Tailscale ----------
if ! command -v tailscale >/dev/null 2>&1; then
  command -v curl >/dev/null 2>&1 || { command -v apt-get >/dev/null 2>&1 && apt-get install -y -qq curl >/dev/null; }
  info "Installing Tailscale..."
  curl -fsSL https://tailscale.com/install.sh | sh || fail "the Tailscale installation failed: see https://tailscale.com/download/linux"
fi
systemctl enable --now tailscaled >/dev/null 2>&1 || true
if ! tailscale status >/dev/null 2>&1; then
  info "Connect this computer to the study network: open the link below and sign in with the Tailscale account of the study."
  tailscale up || true
  tailscale status >/dev/null 2>&1 || fail "Tailscale is not connected. Run 'sudo tailscale up', sign in, then run this script again."
fi
IP="$(tailscale ip -4 2>/dev/null | head -n 1)"
ok "Tailscale connected. Address of this computer in the study network: $IP"

# ---------- 2. Firewall ----------
if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q "Status: active"; then
  ufw allow in on tailscale0 to any port "$PORT" proto tcp >/dev/null
  ufw allow in on tailscale0 to any port "$FLOWER_PORT" proto tcp >/dev/null
  ok "Firewall (ufw): the sites can reach ports $PORT and $FLOWER_PORT through Tailscale."
elif command -v firewall-cmd >/dev/null 2>&1 && firewall-cmd --state >/dev/null 2>&1; then
  firewall-cmd --permanent --zone=trusted --add-interface=tailscale0 >/dev/null
  firewall-cmd --reload >/dev/null
  ok "Firewall (firewalld): the Tailscale network is trusted."
else
  ok "No active firewall: nothing to open."
fi

# ---------- 3. Sleep ----------
read -r -p "Keep this computer from going to sleep (recommended during the study)? [Y/n] " ANSWER
if [[ ! "$ANSWER" =~ ^[Nn] ]]; then
  systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target >/dev/null 2>&1 \
    && ok "This computer no longer goes to sleep. Undo later with: sudo systemctl unmask sleep.target suspend.target hibernate.target hybrid-sleep.target" \
    || warn "the sleep settings could not be changed."
else
  warn "Sleep settings unchanged: do not let this computer sleep during a study."
fi

# ---------- 4. MEDomics ----------
if ! ss -ltn 2>/dev/null | grep -q ":$PORT "; then
  warn "MEDomics is not open (nothing listens on port $PORT). Open MEDomics, wait for its home page, then run this script again to finish the check."
elif curl -fsS -m 10 "http://$IP:$PORT/medfl/agent/medfl_agent.py" -o /dev/null; then
  ok "MEDomics answers on the study network: the sites can download the agent and connect."
else
  warn "Something listens on port $PORT, but it does not answer like MEDomics. Close the other program that uses port $PORT, restart MEDomics, then run this script again."
fi

echo
info "Coordinator address (for information): ws://$IP:$PORT/medfl/rw/ws/agent"
info "Next: in MEDomics, open the real-world scene, click Scripts, and check the Tailscale tab."
