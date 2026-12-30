#!/usr/bin/env node
/**
 * Exports KFM-Hook05-AlphaForeground (105 frames @ 30fps, transparent RGBA) +
 * KFM-Hook05-StoreBg (1 static parallax background still) via Remotion at native
 * 1080x1920 layout and resizes crisply with Pillow Lanczos to 720x1280 WebP
 * (quality=85, method=4, alpha_quality=92) into public/demo/kingfoodmart/.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderFrames, renderStill, selectComposition } from '@remotion/renderer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const ENTRY_POINT = path.join(ROOT, 'src', 'index.ts');
const PUBLIC_DIR = path.join(ROOT, 'public');
const OUT_SEQ_DIR = path.join(ROOT, 'public', 'demo', 'kingfoodmart', 'cart_sequence');
const OUT_ASSETS_DIR = path.join(ROOT, 'public', 'demo', 'kingfoodmart', 'assets');
const FG_COMP_ID = 'KFM-CartAlphaSequence';
const BG_COMP_ID = 'KFM-Hook05-StoreBg';
const BG_TALL_COMP_ID = 'KFM-Hook05-StoreBg-Tall';
const BG_TARGET_W = 1080;
const BG_TARGET_H = 1920;
const BG_TALL_W = 1440;
const BG_TALL_H = 2400;
const TARGET_W = 720;
const TARGET_H = 1280;
const WEBP_QUALITY = Number.parseInt(process.env.WEBP_QUALITY || '84', 10);
const BG_WEBP_QUALITY = Number.parseInt(process.env.BG_WEBP_QUALITY || '88', 10);

async function main() {
  const startMs = Date.now();
  const bgOnly = process.env.BG_ONLY === '1' || process.argv.includes('--bg-only');
  fs.mkdirSync(OUT_SEQ_DIR, { recursive: true });
  fs.mkdirSync(OUT_ASSETS_DIR, { recursive: true });

  // Clear previous frame exports cleanly only when re-rendering foreground sequence
  if (!bgOnly) {
    for (const name of fs.readdirSync(OUT_SEQ_DIR)) {
      if (name.endsWith('.webp') || name === 'manifest.json') {
        fs.unlinkSync(path.join(OUT_SEQ_DIR, name));
      }
    }
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kfm-hook05-alpha-'));
  const tmpFgDir = path.join(tmpDir, 'fg');
  const tmpBgPng = path.join(tmpDir, 'store_bg.png');
  const tmpBgTallPng = path.join(tmpDir, 'store_bg_tall.png');
  fs.mkdirSync(tmpFgDir, { recursive: true });

  console.log(`1/4 Bundling Remotion entry (${BG_COMP_ID} + ${BG_TALL_COMP_ID} + ${FG_COMP_ID})...`);
  const serveUrl = await bundle({
    entryPoint: ENTRY_POINT,
    publicDir: PUBLIC_DIR,
  });

  // Render static StorePhotoBackground still + Tall vertical-pan background (1440x2400)
  console.log(`2/4 Rendering static background stills (${BG_COMP_ID} & ${BG_TALL_COMP_ID})...`);
  const bgComp = await selectComposition({ serveUrl, id: BG_COMP_ID });
  await renderStill({
    composition: bgComp,
    serveUrl,
    frame: 0,
    output: tmpBgPng,
    imageFormat: 'png',
    chromiumOptions: { gl: 'angle' },
  });
  const bgTallComp = await selectComposition({ serveUrl, id: BG_TALL_COMP_ID });
  await renderStill({
    composition: bgTallComp,
    serveUrl,
    frame: 0,
    output: tmpBgTallPng,
    imageFormat: 'png',
    chromiumOptions: { gl: 'angle' },
  });

  // Fast path: only re-render and encode hook05_store_bg_tall.webp when BG_ONLY=1
  if (bgOnly) {
    const bgTallOutPath = path.join(OUT_ASSETS_DIR, 'hook05_store_bg_tall.webp');
    const bgTallBytes = Number(
      execFileSync(
        'python3',
        [
          '-c',
          `import os, sys
from PIL import Image
src, dst, tw, th, q = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
with Image.open(src) as im:
    rgb = im.convert("RGB")
    if rgb.size != (tw, th):
        rgb = rgb.resize((tw, th), Image.Resampling.LANCZOS)
    rgb.save(dst, format="WEBP", quality=q, method=4)
print(os.path.getsize(dst))`,
          tmpBgTallPng,
          bgTallOutPath,
          String(BG_TALL_W),
          String(BG_TALL_H),
          String(BG_WEBP_QUALITY),
        ],
        { encoding: 'utf8' }
      ).trim()
    );
    fs.rmSync(tmpDir, { recursive: true, force: true });
    const elapsed = ((Date.now() - startMs) / 1000).toFixed(1);
    console.log(`\nDONE (BG_ONLY) in ${elapsed}s | hook05_store_bg_tall.webp ${(bgTallBytes / 1024).toFixed(1)} KB (${BG_TALL_W}x${BG_TALL_H})`);
    return;
  }

  // Render all transparent RGBA PNG frames matching KFM-CartAlphaSequence
  const fgComp = await selectComposition({ serveUrl, id: FG_COMP_ID });
  console.log(
    `3/4 Rendering ${fgComp.durationInFrames} transparent PNG frames (${fgComp.width}x${fgComp.height} -> ${TARGET_W}x${TARGET_H} @ ${fgComp.fps}fps)...`
  );

  let lastLogged = -1;
  await renderFrames({
    composition: fgComp,
    serveUrl,
    outputDir: tmpFgDir,
    imageFormat: 'png',
    concurrency: 4,
    chromiumOptions: { gl: 'angle' },
    onFrameUpdate: (framesRendered) => {
      const pct = Math.floor((framesRendered / fgComp.durationInFrames) * 100);
      if (pct >= lastLogged + 10 || framesRendered === fgComp.durationInFrames) {
        lastLogged = pct;
        console.log(`    PNG frames: ${framesRendered}/${fgComp.durationInFrames} (${pct}%)`);
      }
    },
    onStart: () => {
      console.log('    Remotion Chromium render started...');
    },
    inputProps: {},
  });

  const pngFiles = fs
    .readdirSync(tmpFgDir)
    .filter((f) => f.toLowerCase().endsWith('.png'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  if (pngFiles.length !== fgComp.durationInFrames) {
    throw new Error(
      `Expected ${fgComp.durationInFrames} PNG frames, got ${pngFiles.length}`
    );
  }

  console.log(
    `4/4 Resizing & encoding 1 bg + ${pngFiles.length} RGBA WebP frames (${TARGET_W}x${TARGET_H}, quality=${WEBP_QUALITY}, method=4)...`
  );

  const bgOutPath = path.join(OUT_ASSETS_DIR, 'hook05_store_bg.webp');
  const bgTallOutPath = path.join(OUT_ASSETS_DIR, 'hook05_store_bg_tall.webp');

  const pyScript = `
import concurrent.futures
import json
import os
import sys
from PIL import Image

tmp_bg = sys.argv[1]
bg_out = sys.argv[2]
src_dir = sys.argv[3]
dst_dir = sys.argv[4]
tw = int(sys.argv[5])
th = int(sys.argv[6])
quality = int(sys.argv[7])
png_files = json.loads(sys.argv[8])
bg_w = int(sys.argv[9])
bg_h = int(sys.argv[10])
bg_quality = int(sys.argv[11])
tmp_bg_tall = sys.argv[12]
bg_tall_out = sys.argv[13]
bg_tall_w = int(sys.argv[14])
bg_tall_h = int(sys.argv[15])

with Image.open(tmp_bg) as bg:
    bg_rgb = bg.convert("RGB")
    if bg_rgb.size != (bg_w, bg_h):
        bg_rgb = bg_rgb.resize((bg_w, bg_h), Image.Resampling.LANCZOS)
    bg_rgb.save(bg_out, format="WEBP", quality=bg_quality, method=4)
bg_bytes = os.path.getsize(bg_out)

with Image.open(tmp_bg_tall) as bg_t:
    bg_t_rgb = bg_t.convert("RGB")
    if bg_t_rgb.size != (bg_tall_w, bg_tall_h):
        bg_t_rgb = bg_t_rgb.resize((bg_tall_w, bg_tall_h), Image.Resampling.LANCZOS)
    bg_t_rgb.save(bg_tall_out, format="WEBP", quality=bg_quality, method=4)
bg_tall_bytes = os.path.getsize(bg_tall_out)

def convert(item):
    idx, fname = item
    src = os.path.join(src_dir, fname)
    out_name = f"frame_{idx:03d}.webp"
    dst = os.path.join(dst_dir, out_name)
    with Image.open(src) as img:
        rgba = img.convert("RGBA")
        if rgba.size != (tw, th):
            rgba = rgba.resize((tw, th), Image.Resampling.LANCZOS)
        extrema = rgba.getextrema()
        has_transparency = extrema[3][0] < 255
        rgba.save(dst, format="WEBP", quality=quality, method=4, alpha_quality=90)
    size = os.path.getsize(dst)
    return {"index": idx, "file": out_name, "bytes": size, "hasTransparency": has_transparency}

items = list(enumerate(png_files))
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
    results = list(ex.map(convert, items))

print(json.dumps({"bgBytes": bg_bytes, "bgTallBytes": bg_tall_bytes, "frames": results}))
`;

  const pyOut = execFileSync(
    'python3',
    [
      '-c',
      pyScript,
      tmpBgPng,
      bgOutPath,
      tmpFgDir,
      OUT_SEQ_DIR,
      String(TARGET_W),
      String(TARGET_H),
      String(WEBP_QUALITY),
      JSON.stringify(pngFiles),
      String(BG_TARGET_W),
      String(BG_TARGET_H),
      String(BG_WEBP_QUALITY),
      tmpBgTallPng,
      bgTallOutPath,
      String(BG_TALL_W),
      String(BG_TALL_H),
    ],
    { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
  );

  const parsed = JSON.parse(pyOut.trim());
  const results = parsed.frames;
  const totalBytes = results.reduce((sum, r) => sum + r.bytes, 0);
  const allTransparent = results.every((r) => r.hasTransparency);

  const manifest = {
    compositionId: FG_COMP_ID,
    backgroundAsset: './assets/hook05_store_bg.webp',
    backgroundBytes: parsed.bgBytes,
    backgroundTallAsset: './assets/hook05_store_bg_tall.webp',
    backgroundTallBytes: parsed.bgTallBytes,
    backgroundTallSize: [BG_TALL_W, BG_TALL_H],
    generatedAt: new Date().toISOString(),
    width: TARGET_W,
    height: TARGET_H,
    fps: fgComp.fps,
    frameCount: results.length,
    webpQuality: WEBP_QUALITY,
    allFramesHaveAlpha: allTransparent,
    totalBytes,
    totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    avgFrameKB: Number((totalBytes / Math.max(1, results.length) / 1024).toFixed(1)),
    frames: results.map((r) => `./cart_sequence/${r.file}`),
  };

  fs.writeFileSync(
    path.join(OUT_SEQ_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf8'
  );

  fs.rmSync(tmpDir, { recursive: true, force: true });

  const elapsed = ((Date.now() - startMs) / 1000).toFixed(1);
  console.log(
    `\nDONE in ${elapsed}s | BG ${(parsed.bgBytes / 1024).toFixed(1)} KB | ${manifest.frameCount} RGBA WebP frames | ${manifest.totalMB} MB total (avg ${manifest.avgFrameKB} KB/frame) | allAlpha=${allTransparent}`
  );
}

main().catch((err) => {
  console.error('Export failed:', err);
  process.exit(1);
});
