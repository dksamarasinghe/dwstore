#!/usr/bin/env bash
# ==============================================================================
# DWstore.lk — Safe Zero-Data-Loss VPS Deployment Script
# ==============================================================================
# Stores ALL live production data OUTSIDE the Git repository in:
#   /var/www/dwstore-data/
#
# Protects 100% of live production data during every Git update:
# - Live orders & customers (orders.json)
# - Live product prices, stock levels, variations, combo deals (products.json)
# - Payment gateway API keys & bank details (payment-gateways.json)
# - Homepage banners, sliders & customizer (homepage.json)
# - Email & WhatsApp config (email-config.json)
# - Coupons, reviews, categories, brands, analytics
# - Uploaded banner/product images (/var/www/dwstore-data/media & public/media)
# - Environment secrets (apps/storefront/.env.local)
# ==============================================================================

set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LIVE_DATA_DIR="${LIVE_DATA_DIR:-/var/www/dwstore-data}"
BACKUP_ROOT="/var/www/dwstore-backups"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="$BACKUP_ROOT/backup-$TIMESTAMP"

cd "$APP_DIR"

echo "============================================================"
echo "🚀 DWstore.lk Safe Production Deploy ($TIMESTAMP)"
echo "   Repo Dir:      $APP_DIR"
echo "   Live Data Dir: $LIVE_DATA_DIR (OUTSIDE Git repo)"
echo "============================================================"

# 1. Create external live data folder & automatic timestamped backup BEFORE touching git
echo "📦 [1/5] Creating safety backup in $BACKUP_DIR ..."
mkdir -p "$BACKUP_DIR" "$LIVE_DATA_DIR" "$LIVE_DATA_DIR/media"

if [ -d "$LIVE_DATA_DIR" ]; then
  cp -a "$LIVE_DATA_DIR" "$BACKUP_DIR/dwstore-data" 2>/dev/null || true
fi
if [ -d "$APP_DIR/.live-data" ]; then
  cp -a "$APP_DIR/.live-data" "$BACKUP_DIR/repo-live-data" 2>/dev/null || true
fi
if [ -d "$APP_DIR/apps/storefront/src/data" ]; then
  cp -a "$APP_DIR/apps/storefront/src/data" "$BACKUP_DIR/src-data" 2>/dev/null || true
fi
if [ -f "$APP_DIR/apps/storefront/.env.local" ]; then
  cp -a "$APP_DIR/apps/storefront/.env.local" "$BACKUP_DIR/storefront.env.local" 2>/dev/null || true
fi
cp -a "$APP_DIR"/*-persistent-backup.json "$BACKUP_DIR/" 2>/dev/null || true
cp -a "$APP_DIR/apps/storefront"/*-persistent-backup.json "$BACKUP_DIR/" 2>/dev/null || true

# Prune old backups (keep latest 20)
ls -1dt "$BACKUP_ROOT"/backup-* 2>/dev/null | tail -n +21 | xargs -r rm -rf

# 2. One-time migration: copy any missing files from .live-data/, legacy backups, or src/data/ into /var/www/dwstore-data/
#    NEVER overwrites an existing file already in /var/www/dwstore-data/!
echo "🛡️  [2/5] Verifying live database in $LIVE_DATA_DIR ..."

# 2a. Migrate from repo .live-data/ if present
if [ -d "$APP_DIR/.live-data" ]; then
  for f in "$APP_DIR/.live-data"/*.json; do
    [ -e "$f" ] || continue
    base="$(basename "$f")"
    if [ ! -f "$LIVE_DATA_DIR/$base" ]; then
      cp -a "$f" "$LIVE_DATA_DIR/$base"
      echo "   ✓ Migrated .live-data/$base -> $LIVE_DATA_DIR/$base"
    fi
  done
  if [ -d "$APP_DIR/.live-data/media" ]; then
    cp -rn "$APP_DIR/.live-data/media/." "$LIVE_DATA_DIR/media/" 2>/dev/null || true
  fi
fi

# 2b. Migrate from legacy *-persistent-backup.json if not yet in /var/www/dwstore-data/
for b in "$APP_DIR"/*-persistent-backup.json "$APP_DIR/apps/storefront"/*-persistent-backup.json; do
  [ -e "$b" ] || continue
  base="$(basename "$b" | sed 's/-persistent-backup\.json$/.json/')"
  if [ ! -f "$LIVE_DATA_DIR/$base" ]; then
    cp -a "$b" "$LIVE_DATA_DIR/$base"
    echo "   ✓ Migrated legacy backup $(basename "$b") -> $LIVE_DATA_DIR/$base"
  fi
done

# 2c. Migrate any remaining seed files from src/data/*.json if not yet in /var/www/dwstore-data/
for f in "$APP_DIR"/apps/storefront/src/data/*.json; do
  [ -e "$f" ] || continue
  base="$(basename "$f")"
  if [ ! -f "$LIVE_DATA_DIR/$base" ]; then
    cp -a "$f" "$LIVE_DATA_DIR/$base"
    echo "   ✓ Initialized $base -> $LIVE_DATA_DIR/$base"
  fi
done

# Discard ONLY git-tracked src/data/*.json modifications (live data is safely in /var/www/dwstore-data/)
# NEVER touches /var/www/dwstore-data/, untracked uploaded images, or .env.local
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
echo "✅ DEPLOY COMPLETE — ZERO LIVE DATA TOUCHED!"
echo "   External Live DB: $LIVE_DATA_DIR"
echo "   Safety Backup:    $BACKUP_DIR"
echo "   Live Data Files:"
ls -lh "$LIVE_DATA_DIR"/*.json 2>/dev/null | awk '{print "   - " $9 " (" $5 ")"}'
echo "============================================================"
