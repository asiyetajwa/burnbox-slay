#!/usr/bin/env bash
# Pulls main and redeploys when it changed. Run by the burnbox-update timer every 5 minutes.
# Rebuilds the box images only when sandbox/ changed. Never touches .env or the data volume.
set -euo pipefail
DIR="${DIR:-/opt/burnbox}"
BRANCH="${BRANCH:-main}"
cd "$DIR"
git fetch -q origin "$BRANCH"
old="$(git rev-parse HEAD)"; new="$(git rev-parse "origin/$BRANCH")"
[ "$old" = "$new" ] && exit 0
echo "Updating $old -> $new"
git merge -q --ff-only "origin/$BRANCH"
chmod -R a+rX "$DIR"; chmod 600 "$DIR/.env"
if git diff --name-only "$old" "$new" | grep -q '^sandbox/'; then
  docker compose -p burnbox --profile images build
fi
docker compose -p burnbox up -d --build
# a new version of this script takes effect on the next run
install -m 755 "$DIR/deploy/update.sh" /usr/local/sbin/burnbox-update
echo "Deployed $new"
