#!/usr/bin/env bash
# Burn Box on a fresh Google Cloud VM (Ubuntu 24.04 LTS). Run as root on the host:
#   curl -fsSL https://raw.githubusercontent.com/asiyetajwa/burnbox-slay/main/deploy/setup-gcp.sh | sudo bash
#
# What it does, in order:
#   1. installs Docker and gVisor (runsc) if missing
#   2. clones the repo to /opt/burnbox, or updates it if it is already there
#   3. writes /opt/burnbox/.env once, with empty model lines (never overwrites an existing .env)
#   4. stops until the model lines are filled; run the script again after filling them
#   5. builds the box images and starts the stack, opens the firewall for SSH and the web app
#   6. installs a timer that pulls main every 5 minutes and redeploys when it changes (deploy/update.sh)
#
# It never runs `docker compose down -v`, never removes a volume, and never prints the key.
# The volume burnbox_burnbox-data holds the receipt signing key: if it is ever recreated, old receipts stop verifying.
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/asiyetajwa/burnbox-slay.git}"
BRANCH="${BRANCH:-main}"
DIR="${DIR:-/opt/burnbox}"
PROJECT="burnbox"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/burnbox}"

[ "$(id -u)" = "0" ] || { echo "Run as root (sudo)." >&2; exit 1; }
umask 077
mkdir -p "$BACKUP_DIR"; chmod 700 "$BACKUP_DIR"

# 1. Docker and gVisor -------------------------------------------------------------------------
if ! command -v docker >/dev/null; then curl -fsSL https://get.docker.com | sh; fi
if ! command -v git >/dev/null; then apt-get update && apt-get install -y git; fi
# gVisor gives every box its own user-space kernel: a stronger wall than plain containers.
if [ "${WITH_GVISOR:-1}" = "1" ] && ! command -v runsc >/dev/null; then
  # apt reads keyrings and source lists as an unprivileged user, so these two files must be world-readable:
  # under this script's umask 077 they would be root-only, and apt reports the key as missing (NO_PUBKEY).
  curl -fsSL https://gvisor.dev/archive.key | gpg --batch --yes --dearmor -o /usr/share/keyrings/gvisor-archive-keyring.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/gvisor-archive-keyring.gpg] https://storage.googleapis.com/gvisor/releases release main" > /etc/apt/sources.list.d/gvisor.list
  chmod 644 /usr/share/keyrings/gvisor-archive-keyring.gpg /etc/apt/sources.list.d/gvisor.list
  apt-get update && apt-get install -y runsc
  runsc install
  systemctl restart docker
fi

# 2. Checkout ----------------------------------------------------------------------------------
if [ -d "$DIR/.git" ]; then
  git -C "$DIR" fetch -q origin "$BRANCH" && git -C "$DIR" checkout -q "$BRANCH" && git -C "$DIR" pull -q --ff-only origin "$BRANCH"
else
  [ -e "$DIR" ] && { echo "$DIR exists and is not a checkout. Move it away first." >&2; exit 1; }
  git clone -q --branch "$BRANCH" "$REPO_URL" "$DIR"
fi
cd "$DIR"
# umask 077 would leave the code unreadable to the non-root containers; secrets stay 600.
chmod -R a+rX "$DIR"
[ -f "$DIR/.env" ] && chmod 600 "$DIR/.env"

# 3. .env (written once, never overwritten) ----------------------------------------------------
if [ -f .env ]; then
  echo ".env already exists in $DIR. Leaving it untouched."
else
  RT="$(command -v runsc >/dev/null && echo runsc || echo)"
  cat > .env <<ENV
# Burn Box host config. Lives only on this host. Never commit it. Never paste the key into a chat.
COMPOSE_PROJECT_NAME=$PROJECT
# The model: any OpenAI-compatible endpoint. Fill all three lines by hand (sudo nano .env).
MODEL_API_KEY=
MODEL_BASE_URL=
MODEL_NAME=
STUB_LLM=0
LLM_TIMEOUT_MS=120000
SANDBOX_RUNTIME=$RT
PUBLIC_PORT=80
RUNS_PER_HOUR=60
MAX_CONCURRENT_RUNS=2
MAIL_DOMAIN=
ENV
  chmod 600 .env
  echo "Wrote $DIR/.env with an EMPTY key line."
fi

# 4. The key -----------------------------------------------------------------------------------
for v in MODEL_API_KEY MODEL_BASE_URL MODEL_NAME; do
  if ! grep -Eq "^$v=.+" .env; then
    echo "STOP: $v is empty in $DIR/.env. Fill MODEL_API_KEY, MODEL_BASE_URL and MODEL_NAME (sudo nano $DIR/.env), then run this script again." >&2
    exit 3
  fi
done
if grep -Eq '^STUB_LLM=1' .env; then echo "STOP: STUB_LLM=1 in .env. Set STUB_LLM=0." >&2; exit 3; fi

# 5. Build and start ---------------------------------------------------------------------------
if [ "${REBUILD_IMAGES:-0}" = "1" ] || ! docker image inspect burnbox-box:latest >/dev/null 2>&1 || ! docker image inspect burnbox-browser:latest >/dev/null 2>&1; then
  docker compose -p "$PROJECT" --profile images build
fi
docker compose -p "$PROJECT" up -d --build
if command -v ufw >/dev/null; then ufw allow OpenSSH >/dev/null && ufw allow 80/tcp >/dev/null && ufw --force enable >/dev/null; fi

# 6. Self-update: pull main every 5 minutes and redeploy when it changes --------------------------
install -m 755 "$DIR/deploy/update.sh" /usr/local/sbin/burnbox-update
cat > /etc/systemd/system/burnbox-update.service <<UNIT
[Unit]
Description=Burn Box: pull main and redeploy when it changed
After=docker.service network-online.target
[Service]
Type=oneshot
Environment=DIR=$DIR BRANCH=$BRANCH
ExecStart=/usr/local/sbin/burnbox-update
UNIT
cat > /etc/systemd/system/burnbox-update.timer <<UNIT
[Unit]
Description=Burn Box: check for updates every 5 minutes
[Timer]
OnBootSec=2min
OnUnitActiveSec=5min
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now burnbox-update.timer >/dev/null

echo "Waiting for health..."
for i in $(seq 1 45); do curl -fsS http://localhost/api/health >/dev/null 2>&1 && break; sleep 2; done
curl -sS http://localhost/api/health || true; echo
echo "Done. Updates from $BRANCH deploy themselves within 5 minutes (journalctl -u burnbox-update)."
