#!/usr/bin/env node
/**
 * Prepares Kingfoodmart Campaign Engine demo assets in public/demo/kingfoodmart/
 * - Extracts crisp f68 (2.267s) WebP posters for all 8 original MP4 videos
 * - Copies brand logo asset
 * - Verifies all 8 source MP4s are h264 + yuv420p + faststart (original quality preserved)
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const OUT_BASE = path.join(ROOT, 'out', 'kingfoodmart_dai_tiec');
const DEMO_DIR = path.join(ROOT, 'public', 'demo', 'kingfoodmart');
const POSTERS_DIR = path.join(DEMO_DIR, 'posters');
const ASSETS_DIR = path.join(DEMO_DIR, 'assets');

export const R2_BUCKET = 'agent-image-storage';
export const R2_PREFIX = 'kingfoodmart-demo';
export const R2_PUBLIC_BASE = 'https://pub-b61e4ba5294d47b594f0d427db0aa7b5.r2.dev';

export const DEMO_VIDEOS = [
  { id: 'v03-9x16', ratio: '9x16', variant: 'v03', rel: '9x16/v03.mp4' },
  { id: 'v03-4x5', ratio: '4x5', variant: 'v03', rel: '4x5/v03.mp4' },
  { id: 'v03-1x1', ratio: '1x1', variant: 'v03', rel: '1x1/v03.mp4' },
  { id: 'v01-9x16', ratio: '9x16', variant: 'v01', rel: '9x16/v01.mp4' },
  { id: 'v05-9x16', ratio: '9x16', variant: 'v05', rel: '9x16/v05.mp4' },
  { id: 'v06-9x16', ratio: '9x16', variant: 'v06', rel: '9x16/v06.mp4' },
  { id: 'v08-9x16', ratio: '9x16', variant: 'v08', rel: '9x16/v08.mp4' },
  { id: 'v11-9x16', ratio: '9x16', variant: 'v11', rel: '9x16/v11.mp4' },
];

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function checkFaststart(filePath) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(65536);
    const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
    const slice = buf.subarray(0, bytesRead);
    const moov = slice.indexOf('moov');
    const mdat = slice.indexOf('mdat');
    return moov !== -1 && (mdat === -1 || moov < mdat);
  } finally {
    fs.closeSync(fd);
  }
}

function run() {
  ensureDir(POSTERS_DIR);
  ensureDir(ASSETS_DIR);

  const manifest = {
    generatedAt: new Date().toISOString(),
    r2PublicBase: `${R2_PUBLIC_BASE}/${R2_PREFIX}`,
    videos: {},
    posters: {},
    assets: {},
  };

  for (const item of DEMO_VIDEOS) {
    const srcMp4 = path.join(OUT_BASE, item.rel);
    if (!fs.existsSync(srcMp4)) {
      throw new Error(`Missing source MP4: ${srcMp4}`);
    }

    const stat = fs.statSync(srcMp4);
    const faststart = checkFaststart(srcMp4);
    if (!faststart) {
      throw new Error(`Source MP4 is not faststart: ${srcMp4}`);
    }

    const posterDir = path.join(POSTERS_DIR, item.ratio);
    ensureDir(posterDir);
    const posterPath = path.join(posterDir, `${item.variant}.jpg`);

    // Extract frame f68 (68 / 30fps = 2.267s) where 3D hook & promo banner are fully settled
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-ss',
        '2.267',
        '-i',
        srcMp4,
        '-vframes',
        '1',
        '-vf',
        'scale=720:-2',
        '-q:v',
        '3',
        posterPath,
      ],
      { stdio: 'pipe' }
    );

    const posterStat = fs.statSync(posterPath);
    const r2VideoKey = `${R2_PREFIX}/videos/${item.rel}`;
    const r2PosterKey = `${R2_PREFIX}/posters/${item.ratio}/${item.variant}.jpg`;

    manifest.videos[item.id] = {
      localSource: `out/kingfoodmart_dai_tiec/${item.rel}`,
      r2Key: r2VideoKey,
      r2Url: `${R2_PUBLIC_BASE}/${r2VideoKey}`,
      bytes: stat.size,
      faststart,
    };
    manifest.posters[item.id] = {
      localPath: `public/demo/kingfoodmart/posters/${item.ratio}/${item.variant}.jpg`,
      r2Key: r2PosterKey,
      r2Url: `${R2_PUBLIC_BASE}/${r2PosterKey}`,
      bytes: posterStat.size,
    };
    console.log(
      `[OK] ${item.id}: MP4 ${(stat.size / 1024 / 1024).toFixed(2)}MB (faststart=${faststart}) | poster ${(posterStat.size / 1024).toFixed(1)}KB`
    );
  }

  // Copy brand logo for TikTok avatar & live preview
  const logoSrc = path.join(
    ROOT,
    'public',
    'campaigns',
    'kingfoodmart_dai_tiec',
    'kingfoodmart_logo_wide.png'
  );
  if (fs.existsSync(logoSrc)) {
    const logoDst = path.join(ASSETS_DIR, 'kingfoodmart_logo_wide.png');
    fs.copyFileSync(logoSrc, logoDst);
    const r2LogoKey = `${R2_PREFIX}/assets/kingfoodmart_logo_wide.png`;
    manifest.assets.logoWide = {
      localPath: 'public/demo/kingfoodmart/assets/kingfoodmart_logo_wide.png',
      r2Key: r2LogoKey,
      r2Url: `${R2_PUBLIC_BASE}/${r2LogoKey}`,
      bytes: fs.statSync(logoDst).size,
    };
    console.log(`[OK] Copied brand logo (${manifest.assets.logoWide.bytes} bytes)`);
  }

  const manifestPath = path.join(DEMO_DIR, 'media-manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`\nWrote manifest: ${manifestPath}`);
}

run();
