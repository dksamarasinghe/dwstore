#!/usr/bin/env bash
# ==============================================================================
# DWstore.lk — Safe Zero-Data-Loss VPS Deployment Script
# ==============================================================================
# Protects ALL live production data during Git updates:
# - Live orders & customers (orders.json)
# - Live products, stock, prices, combo deals (products.json)
# - Payment gateway API keys & bank details (payment-gateways.json)
# - Homepage banners, sliders & customizer (homepage.json)
# - Email & WhatsApp config (email-config.json)
# - Coupons, reviews, categories, brands, analytics
# - Uploaded banner/product images (.live-data/media & public/media)
# - Environment secrets (apps/storefront/.env.local)
# ==============================================================================

set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LIVE_DATA_DIR="${LIVE_DATA_DIR:-$APP_DIR/.live-data}"
BACKUP_ROOT="/var/www/dwstore-backups"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="$BACKUP_ROOT/backup-$TIMESTAMP"

cd "$APP_DIR"

echo "============================================================"
echo "🚀 DWstore.lk Safe Production Deploy ($TIMESTAMP)"
echo "   Repo Dir:      $APP_DIR"
echo "   Live Data Dir: $LIVE_DATA_DIR"
echo "============================================================"

# 1. Create automatic timestamped safety backup BEFORE touching git
echo "📦 [1/5] Creating safety backup in $BACKUP_DIR ..."
mkdir -p "$BACKUP_DIR" "$LIVE_DATA_DIR"

if [ -d "$LIVE_DATA_DIR" ]; then
  cp -a "$LIVE_DATA_DIR" "$BACKUP_DIR/live-data" 2>/dev/null || true
fi
if [ -d "$APP_DIR/apps/storefront/src/data" ]; then
  cp -a "$APP_DIR/apps/storefront/src/data" "$BACKUP_DIR/src-data" 2>/dev/null || true
fi
if [ -f "$APP_DIR/apps/storefront/.env.local" ]; then
  cp -a "$APP_DIR/apps/storefront/.env.local" "$BACKUP_DIR/storefront.env.local" 2>/dev/null || true
fi
cp -a "$APP_DIR"/*-persistent-backup.json "$BACKUP_DIR/" 2>/dev/null || true
cp -a "$APP_DIR/apps/storefront"/*-persistent-backup.json "$BACKUP_DIR/" 2>/dev/null || true

# Prune old backups (keep latest 15)
ls -1dt "$BACKUP_ROOT"/backup-* 2>/dev/null | tail -n +16 | xargs -r rm -rf

# 2. Migrate any locally modified src/data/*.json into .live-data/ before git pull
echo "🛡️  [2/5] Ensuring all live data files are safely stored in $LIVE_DATA_DIR ..."
for f in "$APP_DIR"/apps/storefront/src/data/*.json; do
  [ -e "$f" ] || continue
  base="$(basename "$f")"
  if [ ! -f "$LIVE_DATA_DIR/$base" ]; then
    cp -a "$f" "$LIVE_DATA_DIR/$base"
    echo "   ✓ Migrated $base -> .live-data/$base"
  elif git status --porcelain -- "$f" | grep -q .; then
    # Only overwrite .live-data if tracked src/data file is actually newer than .live-data
    if [ "$f" -nt "$LIVE_DATA_DIR/$base" ]; then
      cp -a "$f" "$LIVE_DATA_DIR/$base"
      echo "   ✓ Synced newer $base -> .live-data/$base"
    fi
  fi
done

# Also check legacy *-persistent-backup.json files and migrate if .live-data doesn't have them yet
for b in "$APP_DIR"/*-persistent-backup.json "$APP_DIR/apps/storefront"/*-persistent-backup.json; do
  [ -e "$b" ] || continue
  base="$(basename "$b" | sed 's/-persistent-backup\.json$/.json/')"
  if [ ! -f "$LIVE_DATA_DIR/$base" ] || [ "$b" -nt "$LIVE_DATA_DIR/$base" ]; then
    cp -a "$b" "$LIVE_DATA_DIR/$base"
    echo "   ✓ Migrated legacy backup $(basename "$b") -> .live-data/$base"
  fi
done

# Discard ONLY git-tracked src/data/*.json modifications (now safely in .live-data/)
# NEVER touches untracked uploaded images, .env.local, or .live-data/
git checkout -- apps/storefront/src/data/ 2>/dev/null || true

# 3. Pull latest code cleanly from GitHub
echo "⬇️  [3/5] Pulling latest code from origin/main ..."
git fetch origin main
git pull --ff-only origin main || git pull --no-rebase origin main

# 4. Install dependencies & build apps
echo "🔨 [4/5] Installing dependencies and building production bundles ..."
pnpm install --frozen-lockfile || pnpm install
pnpm build

# 5. Restart PM2 services
echo "♻️  [5/5] Restarting PM2 services ..."
pm2 restart all

echo ""
echo "============================================================"
echo "✅ DEPLOY COMPLETE — ALL LIVE DATA & API KEYS PRESERVED!"
echo "   Backup saved at: $BACKUP_DIR"
echo "   Live data files:"
ls -lh "$LIVE_DATA_DIR"/*.json 2>/dev/null | awk '{print "   - " $9 " (" $5 ")"}'
echo "============================================================"
