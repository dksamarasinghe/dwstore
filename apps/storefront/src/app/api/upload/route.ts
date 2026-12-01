import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getLiveMediaDir, getRepoRoot } from '@/lib/data-paths';

export const dynamic = 'force-dynamic';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Private-Network': 'true',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

const ALLOWED_FOLDERS = [
  'products',
  'categories',
  'category-icons',
  'brands',
  'home-customizer',
  'gallery',
  'general',
];

/**
 * Returns all candidate directories where public/media lives across local dev & VPS deployments
 */
function getMediaBaseDirs(): string[] {
  const root = getRepoRoot();
  const candidates = [
    getLiveMediaDir(),
    path.join(root, 'apps', 'storefront', 'public', 'media'),
    path.join(process.cwd(), 'apps', 'storefront', 'public', 'media'),
    path.join(process.cwd(), 'public', 'media'),
    '/var/www/dwstore.lk/apps/storefront/public/media',
    '/var/www/dwstore.lk/public/media',
    '/var/www/dwstore/apps/storefront/public/media',
    '/var/www/dwstore/public/media',
    path.resolve(process.cwd(), '..', 'storefront', 'public', 'media'),
    path.resolve(process.cwd(), '..', 'public', 'media'),
  ];
  return Array.from(new Set(candidates));
}

/**
 * Returns all candidate directory paths for a specific folder, including legacy product image paths
 */
function getTargetFolderDirs(folder: string): string[] {
  const safeFolder = ALLOWED_FOLDERS.includes(folder) ? folder : 'products';
  const dirs = getMediaBaseDirs().map((base) => path.join(base, safeFolder));

  // If products folder, also include products/images directories
  if (safeFolder === 'products') {
    dirs.push(
      path.join(process.cwd(), 'apps', 'storefront', 'public', 'products', 'images'),
      path.join(process.cwd(), 'public', 'products', 'images'),
      '/var/www/dwstore/apps/storefront/public/products/images',
      '/var/www/dwstore/public/products/images',
      path.resolve(process.cwd(), '..', 'storefront', 'public', 'products', 'images'),
      path.resolve(process.cwd(), '..', 'public', 'products', 'images')
    );
  }

  return Array.from(new Set(dirs));
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const safeIndex = Math.min(sizes.length - 1, Math.max(0, i));
  return `${parseFloat((bytes / Math.pow(k, safeIndex)).toFixed(1))} ${sizes[safeIndex]}`;
}

export interface ScannedFileItem {
  name: string;
  url: string;
  size: number;
  sizeFormatted: string;
  createdAt: Date;
  folder: string;
}

/**
 * Scans ALL existing candidate directories for a folder and merges files into a deduplicated list
 */
function scanFilesForFolder(folderName: string): ScannedFileItem[] {
  const fileMap = new Map<string, ScannedFileItem>();
  const dirs = getTargetFolderDirs(folderName);

  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    try {
      const names = fs.readdirSync(dir);
      for (const name of names) {
        if (!/\.(jpg|jpeg|png|webp|svg|gif|avif|mp4)$/i.test(name)) continue;
        const key = name.toLowerCase();
        if (fileMap.has(key)) continue;

        const filePath = path.join(dir, name);
        let size = 0;
        let createdAt = new Date();
        try {
          const stats = fs.statSync(filePath);
          size = stats.size;
          createdAt = stats.birthtime || stats.mtime;
        } catch {}

        fileMap.set(key, {
          name,
          url: `/media/${folderName}/${name}`,
          size,
          sizeFormatted: formatBytes(size),
          createdAt,
          folder: folderName,
        });
      }
    } catch {}
  }

  return Array.from(fileMap.values());
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const folder = searchParams.get('folder') || 'products';
    const action = searchParams.get('action');
    const search = (searchParams.get('search') || '').toLowerCase().trim();
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));

    const limitParam = searchParams.get('limit');
    let limit = 48;
    if (limitParam === 'all' || limitParam === '-1') {
      limit = 10000;
    } else if (limitParam) {
      const parsed = parseInt(limitParam, 10);
      if (!isNaN(parsed) && parsed > 0) {
        limit = Math.min(10000, parsed);
      }
    }

    // Return overview of all folders if explicitly requested via action=folders
    if (action === 'folders') {
      const folderStats: any[] = [];
      let totalFiles = 0;
      let totalBytes = 0;

      for (const f of ALLOWED_FOLDERS) {
        const fileList = scanFilesForFolder(f);
        const count = fileList.length;
        const bytes = fileList.reduce((acc, curr) => acc + curr.size, 0);

        totalFiles += count;
        totalBytes += bytes;
        folderStats.push({
          name: f,
          count,
          sizeBytes: bytes,
          sizeFormatted: formatBytes(bytes),
        });
      }

      // Prepend 'all' folder stat for the All Media Files sidebar item
      folderStats.unshift({
        name: 'all',
        count: totalFiles,
        sizeBytes: totalBytes,
        sizeFormatted: formatBytes(totalBytes),
      });

      return NextResponse.json(
        {
          success: true,
          folders: folderStats,
          stats: {
            totalFiles,
            totalSizeBytes: totalBytes,
            totalSizeFormatted: formatBytes(totalBytes),
          },
        },
        { headers: CORS_HEADERS }
      );
    }

    // List files: either from 'all' folders or a specific folder
    let files: ScannedFileItem[] = [];
    let targetFolder = folder;

    if (folder === 'all') {
      targetFolder = 'all';
      const fileMap = new Map<string, ScannedFileItem>();
      for (const f of ALLOWED_FOLDERS) {
        const folderFiles = scanFilesForFolder(f);
        for (const item of folderFiles) {
          const key = `${item.folder}/${item.name}`.toLowerCase();
          if (!fileMap.has(key)) {
            fileMap.set(key, item);
          }
        }
      }
      files = Array.from(fileMap.values());
    } else {
      targetFolder = ALLOWED_FOLDERS.includes(folder) ? folder : 'products';
      files = scanFilesForFolder(targetFolder);
    }

    if (search) {
      files = files.filter((f) => f.name.toLowerCase().includes(search));
    }

    // Sort newest first (or by filename if timestamps match)
    files.sort((a, b) => {
      const timeDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (timeDiff !== 0) return timeDiff;
      return a.name.localeCompare(b.name);
    });

    const total = files.length;
    const totalPages = Math.ceil(total / limit) || 1;
    const paginated = files.slice((page - 1) * limit, page * limit);

    return NextResponse.json(
      {
        success: true,
        folder: targetFolder,
        files: paginated,
        total,
        page,
        totalPages,
        limit,
      },
      { headers: CORS_HEADERS }
    );
  } catch (err: any) {
    console.error('[Upload API GET] Error:', err);
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const folder = (formData.get('folder') as string) || 'products';
    const targetFolder = ALLOWED_FOLDERS.includes(folder) ? folder : 'products';

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No file provided in form data' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Sanitize and create unique filename
    const originalName = file.name || 'image.jpg';
    const ext = path.extname(originalName).toLowerCase() || '.jpg';

    // Anti-Malware: Only allow genuine image and video extensions
    const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.svg', '.gif', '.avif', '.mp4'];
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return NextResponse.json(
        { success: false, error: 'Security Warning: Only image files (JPG, PNG, WebP, SVG, AVIF) and MP4 are permitted.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Maximum file size limit: 30MB
    if (buffer.length > 30 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, error: 'File size exceeds the 30MB upload limit.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const baseName =
      path
        .basename(originalName, ext)
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/\s+/g, '-')
        .slice(0, 40) || 'media';

    const uniqueName = `${baseName}-${Date.now()}${ext}`;

    // Ensure written to all candidate locations for the folder
    const targetDirs = getTargetFolderDirs(targetFolder);
    let writtenCount = 0;

    for (const dir of targetDirs) {
      try {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, uniqueName), buffer);
        writtenCount++;
      } catch (writeErr) {
        // Silently skip paths that cannot be accessed in current environment
      }
    }

    if (writtenCount === 0) {
      // Fallback: write to default process.cwd() public/media
      const fallbackDir = path.join(process.cwd(), 'public', 'media', targetFolder);
      fs.mkdirSync(fallbackDir, { recursive: true });
      fs.writeFileSync(path.join(fallbackDir, uniqueName), buffer);
    }

    const relativeUrl = `/media/${targetFolder}/${uniqueName}`;

    return NextResponse.json(
      {
        success: true,
        url: relativeUrl,
        filename: uniqueName,
        folder: targetFolder,
        size: buffer.length,
        sizeFormatted: formatBytes(buffer.length),
      },
      { headers: CORS_HEADERS }
    );
  } catch (err: any) {
    console.error('[Upload API POST] Error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'File upload failed' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    let targetUrl = searchParams.get('url') || '';
    let targetFolder = searchParams.get('folder') || '';
    let targetFile = searchParams.get('filename') || '';

    // If json body provided
    try {
      const body = await req.json();
      if (body) {
        targetUrl = body.url || targetUrl;
        targetFolder = body.folder || targetFolder;
        targetFile = body.filename || targetFile;
      }
    } catch {}

    if (targetUrl) {
      // Parse /media/<folder>/<filename>
      const cleanUrl = targetUrl.replace(/^\/media\//, '');
      const parts = cleanUrl.split('/');
      if (parts.length >= 2) {
        targetFolder = parts[0];
        targetFile = parts.slice(1).join('/');
      }
    }

    if (!targetFolder || !targetFile) {
      return NextResponse.json(
        { success: false, error: 'Folder and filename are required to delete' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Security check: prevent directory traversal
    const safeFile = path.basename(targetFile);
    const targetDirs = getTargetFolderDirs(targetFolder);
    let deletedCount = 0;

    for (const dir of targetDirs) {
      const fullPath = path.join(dir, safeFile);
      if (fs.existsSync(fullPath)) {
        try {
          fs.unlinkSync(fullPath);
          deletedCount++;
        } catch {}
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: deletedCount > 0 ? 'File deleted successfully' : 'File was already removed',
        deletedCount,
      },
      { headers: CORS_HEADERS }
    );
  } catch (err: any) {
    console.error('[Upload API DELETE] Error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'File deletion failed' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
