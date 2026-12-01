#!/usr/bin/env bash
# ==============================================================================
# DWstore.lk — Recover Stashed Live Data (Stock, Prices, API Keys, Orders, Banners)
# ==============================================================================
# Restores modified JSON data files from Git stashes and legacy persistent
# backups into the permanent external directory: /var/www/dwstore-data/
# ==============================================================================

set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LIVE_DATA_DIR="${LIVE_DATA_DIR:-/var/www/dwstore-data}"
BACKUP_DIR="/var/www/dwstore-backups/pre-recovery-$(date +%Y%m%d-%H%M%S)"

cd "$APP_DIR"
mkdir -p "$LIVE_DATA_DIR" "$BACKUP_DIR"

# Safety backup of anything currently in LIVE_DATA_DIR
cp -a "$LIVE_DATA_DIR/." "$BACKUP_DIR/" 2>/dev/null || true

echo "============================================================"
echo "🔍 Scanning Git Stashes & Legacy Backups for Live Data..."
echo "   Target External Live DB: $LIVE_DATA_DIR"
echo "   Pre-Recovery Backup:     $BACKUP_DIR"
echo "============================================================"

DATA_FILES=(
  "payment-gateways.json"
  "products.json"
  "orders.json"
  "homepage.json"
  "email-config.json"
  "coupons.json"
  "categories.json"
  "brands.json"
  "reviews.json"
  "analytics.json"
)

STASH_COUNT="$(git stash list | wc -l | tr -d ' ')"
echo "Found $STASH_COUNT git stash entry(s)."

for fname in "${DATA_FILES[@]}"; do
  restored=0

  # 1. Search stashes from newest (stash@{0}) to oldest for the first stash that modified this file
  for ((i=0; i<STASH_COUNT; i++)); do
    ref="stash@{$i}"
    rel="apps/storefront/src/data/$fname"
    if git diff --name-only "${ref}^1" "$ref" -- "$rel" 2>/dev/null | grep -q "$fname"; then
      git show "${ref}:${rel}" > "$LIVE_DATA_DIR/$fname"
      echo "   ✅ Restored $fname from $ref -> $LIVE_DATA_DIR/$fname"
      restored=1
      break
    fi
  done

  # 2. If not found in stash, check legacy *-persistent-backup.json files (pick newest)
  if [ "$restored" -eq 0 ]; then
    base="${fname%.json}"
    newest=""
    for cand in \
      "$APP_DIR/${base}-persistent-backup.json" \
      "$APP_DIR/apps/storefront/${base}-persistent-backup.json"; do
      if [ -f "$cand" ]; then
        if [ -z "$newest" ] || [ "$cand" -nt "$newest" ]; then
          newest="$cand"
        fi
      fi
    done
    if [ -n "$newest" ] && [ ! -f "$LIVE_DATA_DIR/$fname" ]; then
      cp -a "$newest" "$LIVE_DATA_DIR/$fname"
      echo "   ✅ Restored $fname from $(basename "$newest") -> $LIVE_DATA_DIR/$fname"
      restored=1
    fi
  fi

  # 3. Fallback: ensure file exists from current src/data if still missing
  if [ ! -f "$LIVE_DATA_DIR/$fname" ] && [ -f "$APP_DIR/apps/storefront/src/data/$fname" ]; then
    cp -a "$APP_DIR/apps/storefront/src/data/$fname" "$LIVE_DATA_DIR/$fname"
    echo "   ℹ️  Initialized $fname from current src/data"
  fi
done

echo ""
echo "============================================================"
echo "✅ Recovery Complete! Live files in $LIVE_DATA_DIR:"
ls -lh "$LIVE_DATA_DIR"/*.json 2>/dev/null | awk '{print "   - " $9 " (" $5 ")"}'
echo "============================================================"
