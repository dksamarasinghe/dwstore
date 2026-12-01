import path from 'path';
import fs from 'fs';

/**
 * Resolve the repository root consistently regardless of whether process.cwd()
 * is the monorepo root (/var/www/dwstore.lk) or apps/storefront.
 */
export function getRepoRoot(): string {
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, 'apps', 'storefront'))) {
    return cwd;
  }
  const parent2 = path.resolve(cwd, '..', '..');
  if (fs.existsSync(path.join(parent2, 'apps', 'storefront'))) {
    return parent2;
  }
  return cwd;
}

/**
 * Persistent live data directory that is strictly excluded from Git (.live-data).
 * Can be overridden with LIVE_DATA_DIR env var (e.g. /var/www/dwstore-data).
 * Because runtime data lives here and NEVER modifies git-tracked src/data/*.json,
 * git pull and deployments can NEVER overwrite live orders, products, banners,
 * payment gateway API keys, or settings.
 */
export function getLiveDataDir(): string {
  if (process.env.LIVE_DATA_DIR && process.env.LIVE_DATA_DIR.trim()) {
    return path.resolve(process.env.LIVE_DATA_DIR.trim());
  }
  // On Linux production VPS, prefer external persistent directory completely outside the Git repo
  if (process.platform === 'linux' && fs.existsSync('/var/www/dwstore-data')) {
    return '/var/www/dwstore-data';
  }
  return path.join(getRepoRoot(), '.live-data');
}

export function getLiveMediaDir(): string {
  return path.join(getLiveDataDir(), 'media');
}

export function getLiveDataFilePath(filename: string): string {
  return path.join(getLiveDataDir(), filename);
}

/**
 * Seed file inside the Git repository (read-only initial fallback for fresh setups).
 */
export function getDataFilePath(filename: string): string {
  const root = getRepoRoot();
  const p1 = path.join(root, 'apps', 'storefront', 'src', 'data', filename);
  if (fs.existsSync(p1)) return p1;
  const p2 = path.join(process.cwd(), 'src', 'data', filename);
  if (fs.existsSync(p2)) return p2;
  if (fs.existsSync(path.join(root, 'apps', 'storefront'))) {
    return p1;
  }
  return p2;
}

export function getPersistentBackupPath(filename: string): string {
  return getLiveDataFilePath(filename);
}

function getLegacyBackupCandidates(filename: string): string[] {
  const baseName = path.basename(filename, '.json');
  const root = getRepoRoot();
  const candidates = [
    path.join(root, `${baseName}-persistent-backup.json`),
    path.join(root, 'apps', 'storefront', `${baseName}-persistent-backup.json`),
    path.join(process.cwd(), `${baseName}-persistent-backup.json`),
    path.join(root, `${baseName}-live-backup.json`),
    path.join(root, 'apps', 'storefront', `${baseName}-live-backup.json`),
  ];
  return Array.from(new Set(candidates));
}

function atomicWriteFile(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  try {
    fs.writeFileSync(tmpPath, content, 'utf-8');
    fs.renameSync(tmpPath, filePath);
  } catch {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {}
    fs.writeFileSync(filePath, content, 'utf-8');
  }
}

function normalizeProductSlugs(data: any): boolean {
  if (!Array.isArray(data)) return false;
  let modified = false;
  data.forEach((item: any) => {
    if (item && item.slug && /-\d+$/.test(item.slug)) {
      item.slug = item.slug.replace(/-\d+$/, '');
      modified = true;
    }
  });
  return modified;
}

export function readDataJson<T = any>(filename: string, defaultValue: T): T {
  try {
    const livePath = getLiveDataFilePath(filename);

    // 1. Authoritative source of truth: persistent .live-data/<filename>
    if (fs.existsSync(livePath)) {
      const content = fs.readFileSync(livePath, 'utf-8');
      const data = JSON.parse(content);
      if (filename === 'products.json' && normalizeProductSlugs(data)) {
        try {
          atomicWriteFile(livePath, JSON.stringify(data, null, 2));
        } catch {}
      }
      return (data !== null ? data : defaultValue) as T;
    }

    // 2. First-time migration: check legacy *-persistent-backup.json files (pick newest)
    let migratedData: any = null;
    let newestMtime = -1;
    for (const legacyPath of getLegacyBackupCandidates(filename)) {
      if (!fs.existsSync(legacyPath)) continue;
      try {
        const stat = fs.statSync(legacyPath);
        if (stat.mtimeMs > newestMtime) {
          const parsed = JSON.parse(fs.readFileSync(legacyPath, 'utf-8'));
          if (parsed !== null && (!Array.isArray(parsed) || parsed.length > 0)) {
            migratedData = parsed;
            newestMtime = stat.mtimeMs;
          }
        }
      } catch (e) {
        console.warn(`[DataPaths] Skipping unreadable legacy backup ${legacyPath}:`, e);
      }
    }

    // 3. Initial seed from repo src/data/<filename> if no legacy backup exists
    if (migratedData === null) {
      const seedPath = getDataFilePath(filename);
      if (fs.existsSync(seedPath)) {
        const seedContent = fs.readFileSync(seedPath, 'utf-8');
        migratedData = JSON.parse(seedContent);
      } else {
        migratedData = defaultValue;
      }
    }

    if (filename === 'products.json') {
      normalizeProductSlugs(migratedData);
    }

    // Persist into .live-data/ immediately so all future reads & writes stay isolated from Git
    if (migratedData !== null && migratedData !== undefined) {
      try {
        atomicWriteFile(livePath, JSON.stringify(migratedData, null, 2));
      } catch (e) {
        console.warn(`[DataPaths] Could not seed live data file ${livePath}:`, e);
      }
    }

    return (migratedData !== null ? migratedData : defaultValue) as T;
  } catch (err) {
    console.error(`[DataPaths] Error reading ${filename}:`, err);
  }
  return defaultValue;
}

export function writeDataJson(filename: string, data: any): boolean {
  try {
    if (filename === 'products.json') {
      normalizeProductSlugs(data);
    }
    const livePath = getLiveDataFilePath(filename);
    const jsonStr = JSON.stringify(data, null, 2);
    atomicWriteFile(livePath, jsonStr);
    return true;
  } catch (err) {
    console.error(`[DataPaths] Error writing ${filename}:`, err);
    return false;
  }
}
