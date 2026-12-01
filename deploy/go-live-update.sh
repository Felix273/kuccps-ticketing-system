#!/usr/bin/env bash
# Updates the KUCCPS ticketing server to a reviewed Git commit, following the AlmaLinux
# runbook (docs-site/docs/deployment/almalinux-runbook.md): backup, release, migrate,
# build, switch, restart, health check. Run as root on the server:
#
#   sudo bash go-live-update.sh --commit <sha> [--app-url https://192.168.16.80] [--alert-email ict.team@kuccps.ac.ke]
#
# --app-url      address officers open the system on; written to PUBLIC_APP_URL so the
#                "Open ticket" links in alert emails work (default https://192.168.16.80)
# --alert-email  shared ICT mailbox that receives every new-ticket alert (optional;
#                can also be set later in Settings → Service Desk). Not the support mailbox.
set -euo pipefail

APP_COMMIT=""
APP_URL="https://192.168.16.80"
ALERT_EMAIL=""
REPOSITORY_URL="${REPOSITORY_URL:-https://github.com/Felix273/kuccps-ticketing-system.git}"
ENV_FILE=/etc/kuccps-ticketing.env
SERVICE=kuccps-ticketing
APP_ROOT=/opt/kuccps-ticketing
WEB_ROOT=/var/www/kuccps-ticketing
BACKUP_DIR=/var/backups/kuccps-ticketing
DB_NAME="${DB_NAME:-kuccps_ticketing}"

while [ $# -gt 0 ]; do
  case "$1" in
    --commit) APP_COMMIT="$2"; shift 2 ;;
    --app-url) APP_URL="${2%/}"; shift 2 ;;
    --alert-email) ALERT_EMAIL="$2"; shift 2 ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done

step() { printf '\n==> %s\n' "$*"; }
fail() { echo "ERROR: $*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || fail "run as root (sudo)"
[ -n "$APP_COMMIT" ] || fail "--commit is required"
[ -f "$ENV_FILE" ] || fail "$ENV_FILE not found; is this the server set up with the runbook?"
systemctl cat "$SERVICE" >/dev/null 2>&1 || fail "systemd service $SERVICE not found"
[[ "$APP_URL" =~ ^https://[^/]+$ ]] || fail "--app-url must look like https://host (no path)"
if [ -n "$ALERT_EMAIL" ]; then
  [[ "$ALERT_EMAIL" =~ ^[^[:space:]@,]+@[^[:space:]@,]+\.[^[:space:]@,]+$ ]] || fail "--alert-email is not a valid address"
fi

PREVIOUS_RELEASE="$(readlink -f "$APP_ROOT/current" || true)"
RELEASE_ID="$(date +%Y%m%d_%H%M%S)_${APP_COMMIT:0:8}"
RELEASE="$APP_ROOT/releases/$RELEASE_ID"

step "1/7 Backing up the database and uploads"
install -d -m 0700 "$BACKUP_DIR"
STAMP=$(date +%Y%m%d_%H%M%S)
runuser -u postgres -- pg_dump --format=custom "$DB_NAME" > "$BACKUP_DIR/db_${STAMP}.dump"
UPLOAD_DIR="$(grep -E '^UPLOAD_DIR=' "$ENV_FILE" | tail -1 | cut -d= -f2- || true)"
UPLOAD_DIR="${UPLOAD_DIR:-/var/lib/kuccps-ticketing/uploads}"
if [ -d "$UPLOAD_DIR" ]; then
  tar -C "$(dirname "$UPLOAD_DIR")" -czf "$BACKUP_DIR/uploads_${STAMP}.tar.gz" "$(basename "$UPLOAD_DIR")"
fi
chmod 0600 "$BACKUP_DIR"/*_"${STAMP}".* 2>/dev/null || true
echo "Backup: $BACKUP_DIR/db_${STAMP}.dump"

step "2/7 Setting PUBLIC_APP_URL=$APP_URL"
cp -a "$ENV_FILE" "$BACKUP_DIR/env_${STAMP}.bak"
if grep -qE '^PUBLIC_APP_URL=' "$ENV_FILE"; then
  sed -i "s#^PUBLIC_APP_URL=.*#PUBLIC_APP_URL=${APP_URL}#" "$ENV_FILE"
else
  printf '\nPUBLIC_APP_URL=%s\n' "$APP_URL" >> "$ENV_FILE"
fi
if ! grep -E '^(CORS_ORIGINS|FRONTEND_URL)=' "$ENV_FILE" | grep -q "$APP_URL"; then
  echo "WARNING: $APP_URL is not in CORS_ORIGINS/FRONTEND_URL; add it if officers use this address." >&2
fi

step "3/7 Fetching release $APP_COMMIT"
sudo -u kuccps git clone --quiet --no-checkout "$REPOSITORY_URL" "$RELEASE"
sudo -u kuccps git -C "$RELEASE" checkout --quiet --detach "$APP_COMMIT"
chown -R kuccps:kuccps "$RELEASE"

step "4/7 Installing backend, checking configuration, applying database migrations"
sudo -u kuccps bash -c 'set -a; . /etc/kuccps-ticketing.env; set +a; cd "$1/backend" && npm ci --no-audit --no-fund && npm run preflight && npx prisma generate && npx prisma migrate deploy' _ "$RELEASE"

step "5/7 Building the frontend"
sudo -u kuccps bash -c 'cd "$1/frontend" && npm ci --no-audit --no-fund && VITE_API_URL=/api npm run build' _ "$RELEASE"
if grep -R -q -E 'admin123|staff123' "$RELEASE/frontend/dist"; then
  fail "development credentials found in the production bundle"
fi
install -d -o root -g nginx -m 0755 "$WEB_ROOT/releases/$RELEASE_ID"
cp -a "$RELEASE/frontend/dist/." "$WEB_ROOT/releases/$RELEASE_ID/"
chown -R root:nginx "$WEB_ROOT/releases/$RELEASE_ID"
find "$WEB_ROOT/releases/$RELEASE_ID" -type d -exec chmod 0755 {} +
find "$WEB_ROOT/releases/$RELEASE_ID" -type f -exec chmod 0644 {} +

step "6/7 Switching to the new release and restarting"
ln -sfn "$RELEASE" "$APP_ROOT/current"
ln -sfn "$WEB_ROOT/releases/$RELEASE_ID" "$WEB_ROOT/current"
systemctl restart "$SERVICE"
systemctl reload nginx

if [ -n "$ALERT_EMAIL" ]; then
  runuser -u postgres -- psql -q -d "$DB_NAME" -v ON_ERROR_STOP=1 \
    -c "UPDATE \"SystemSettings\" SET \"newTicketAlertEmails\" = lower('${ALERT_EMAIL}')"
  echo "New ticket alert address set to $ALERT_EMAIL (restarting so the setting is read fresh)"
  systemctl restart "$SERVICE"
fi

step "7/7 Health check"
PORT="$(grep -E '^PORT=' "$ENV_FILE" | tail -1 | cut -d= -f2- || true)"
healthy=""
for _ in $(seq 1 20); do
  if curl -fsS "http://127.0.0.1:${PORT:-5000}/health" 2>/dev/null | grep -q '"status":"OK"'; then healthy=1; break; fi
  sleep 3
done
if [ -z "$healthy" ]; then
  journalctl -u "$SERVICE" -n 60 --no-pager >&2
  echo >&2
  echo "Health check FAILED. To roll back the application:" >&2
  echo "  ln -sfn '$PREVIOUS_RELEASE' $APP_ROOT/current && ln -sfn '$WEB_ROOT/releases/$(basename "$PREVIOUS_RELEASE")' $WEB_ROOT/current && systemctl restart $SERVICE && systemctl reload nginx" >&2
  echo "(The new migration only adds a column, so the previous release still works with it.)" >&2
  exit 1
fi
journalctl -u "$SERVICE" --since "-2 min" --no-pager | grep -iE 'error|fail' || true

cat <<EOF

Go-live update complete.
  Release:   $RELEASE_ID ($APP_COMMIT)
  Previous:  ${PREVIOUS_RELEASE:-none}
  Backup:    $BACKUP_DIR/db_${STAMP}.dump
  App URL:   $APP_URL

Next: sign in at $APP_URL, open Alerts → Send Test Email, then log one test ticket and
check that the requester confirmation and the "New ticket in the queue" email arrive, and
that the Open ticket button opens the ticket.
EOF
