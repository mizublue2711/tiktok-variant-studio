#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const CAMPAIGNS_DIR = path.join(ROOT_DIR, 'campaigns');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const OUT_DIR = path.join(ROOT_DIR, 'out');
const ENTRY_POINT = path.join(ROOT_DIR, 'src', 'index.ts');

const VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

const RATIO_META = {
  '9:16': { slug: '9x16', width: 1080, height: 1920 },
  '4:5': { slug: '4x5', width: 1080, height: 1350 },
  '1:1': { slug: '1x1', width: 1080, height: 1080 },
};

const ALL_RATIOS = ['9:16', '4:5', '1:1'];

function parseRatios(raw) {
  if (!raw) return ['9:16'];
  if (raw.toLowerCase() === 'all') return ALL_RATIOS;
  const parsed = raw
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean);
  for (const ratio of parsed) {
    if (!RATIO_META[ratio]) {
      throw new Error(
        `Tỷ lệ không hợp lệ: "${ratio}". Chỉ hỗ trợ: 9:16, 4:5, 1:1, all.`
      );
    }
  }
  return [...new Set(parsed)];
}

function parseCliArgs(argv) {
  const clean = argv.filter((arg) => arg !== '--');
  let campaignName = '';
  let hookArg = '';
  let variantFilterRaw = null;
  let ratiosRaw = null;
  let all = false;
  let shouldRender = false;
  let useCopy = true;

  for (const arg of clean) {
    if (arg === '--all') {
      all = true;
    } else if (arg === '--render') {
      shouldRender = true;
    } else if (arg === '--symlink') {
      useCopy = false;
    } else if (arg === '--copy') {
      useCopy = true;
    } else if (arg.startsWith('--hook=')) {
      hookArg = arg.slice('--hook='.length).trim();
    } else if (arg.startsWith('--variants=')) {
      variantFilterRaw = arg.slice('--variants='.length).trim();
    } else if (arg.startsWith('--ratios=')) {
      ratiosRaw = arg.slice('--ratios='.length).trim();
    } else if (!arg.startsWith('--') && !campaignName) {
      campaignName = arg;
    }
  }

  return {
    campaignName,
    hookArg,
    variantFilterRaw,
    ratios: parseRatios(ratiosRaw),
    all,
    shouldRender,
    useCopy,
  };
}

function slugifyHook(raw) {
  const ext = path.extname(raw);
  const base = ext ? path.basename(raw, ext) : raw;
  return (
    base
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'hook'
  );
}

function probeVideoDurationSec(filePath) {
  try {
    const out = execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        filePath,
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    ).trim();
    const duration = Number.parseFloat(out);
    if (Number.isFinite(duration) && duration > 0) return duration;
  } catch (err) {
    console.warn(
      `[warn] ffprobe không đọc được duration của ${path.basename(filePath)}: ${err.message}`
    );
  }
  return undefined;
}

function syncAssetToPublic(srcPath, destPath, preferCopy) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  if (fs.existsSync(destPath) || fs.lstatSync(destPath, { throwIfNoEntry: false })) {
    fs.rmSync(destPath, { force: true });
  }
  if (!preferCopy) {
    try {
      fs.symlinkSync(srcPath, destPath);
      return 'symlink';
    } catch {
      // Fallback to copy
    }
  }
  fs.copyFileSync(srcPath, destPath);
  return 'copy';
}

function resolveHookFile(campaignDir, hookArg, bankEntry) {
  const hookDir = path.join(campaignDir, '01_hook');
  const candidateName = bankEntry?.mediaFile ?? hookArg;

  // Direct path checks: 01_hook/<file>, then campaignDir/<file>
  const directCandidates = [
    path.join(hookDir, candidateName),
    path.join(campaignDir, candidateName),
  ];
  for (const candidate of directCandidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }

  // Fuzzy lookup inside 01_hook/ by basename (without extension)
  if (fs.existsSync(hookDir)) {
    const targetLower = candidateName.toLowerCase();
    const entries = fs
      .readdirSync(hookDir, { withFileTypes: true })
      .filter((d) => d.isFile() && !d.name.startsWith('.'))
      .map((d) => d.name);

    const exactBase = entries.find((name) => {
      const ext = path.extname(name);
      return (
        name.toLowerCase() === targetLower ||
        path.basename(name, ext).toLowerCase() === targetLower
      );
    });
    if (exactBase) return path.join(hookDir, exactBase);
  }

  throw new Error(
    `Không tìm thấy file hook "${candidateName}" trong campaigns/${path.basename(campaignDir)}/01_hook/ (hoặc hooksBank).`
  );
}

function getBaseManifestFiles(generatedDir, variantFilterRaw, all) {
  // Only base manifests like v01.json..v11.json (exclude already-swapped v01__hook.json)
  const files = fs
    .readdirSync(generatedDir)
    .filter((f) => /^v\d+\.json$/i.test(f))
    .sort();

  if (all || !variantFilterRaw || variantFilterRaw === 'all') {
    return files;
  }

  const requested = new Set(
    variantFilterRaw
      .split(',')
      .map((v) => v.trim().toLowerCase())
      .filter(Boolean)
  );

  const selected = files.filter((f) =>
    requested.has(path.basename(f, '.json').toLowerCase())
  );

  const found = new Set(selected.map((f) => path.basename(f, '.json').toLowerCase()));
  const missing = [...requested].filter((id) => !found.has(id));
  if (missing.length > 0) {
    throw new Error(
      `Không tìm thấy manifest gốc cho: ${missing.join(', ')}. Hãy chạy "npm run ingest" trước.`
    );
  }
  return selected;
}

async function main() {
  const {
    campaignName,
    hookArg,
    variantFilterRaw,
    ratios,
    all,
    shouldRender,
    useCopy,
  } = parseCliArgs(process.argv.slice(2));

  if (!campaignName || !hookArg) {
    console.error('Lỗi: Thiếu tên chiến dịch hoặc tham số --hook.');
    console.error(
      'Cách dùng: npm run swap-hook -- <campaign_name> --hook=<hook_id_or_filename> [--variants=v01,v03 | --all] [--ratios=9:16,4:5,1:1 | --ratios=all] [--render] [--symlink]'
    );
    process.exit(1);
  }

  const campaignDir = path.join(CAMPAIGNS_DIR, campaignName);
  const generatedDir = path.join(campaignDir, '.generated');
  const configPath = path.join(campaignDir, 'campaign.config.json');

  if (!fs.existsSync(generatedDir)) {
    console.error(
      `Lỗi: Chưa tìm thấy thư mục manifest ${generatedDir}.`
    );
    console.error(`Gợi ý: Chạy "npm run ingest -- ${campaignName} --all" trước.`);
    process.exit(1);
  }

  const campaignConfig = fs.existsSync(configPath)
    ? JSON.parse(fs.readFileSync(configPath, 'utf8'))
    : {};
  const hooksBank =
    campaignConfig.hooksBank && typeof campaignConfig.hooksBank === 'object'
      ? campaignConfig.hooksBank
      : {};
  const bankEntry = hooksBank[hookArg] ?? null;

  const hookFilePath = resolveHookFile(campaignDir, hookArg, bankEntry);
  const hookFileName = path.basename(hookFilePath);
  const ext = path.extname(hookFileName).toLowerCase();

  if (!VIDEO_EXTS.has(ext) && !IMAGE_EXTS.has(ext)) {
    throw new Error(`Định dạng file hook không được hỗ trợ: ${hookFileName}`);
  }

  const mediaType = VIDEO_EXTS.has(ext) ? 'video' : 'image';
  const hookDurationSec =
    mediaType === 'video' ? probeVideoDurationSec(hookFilePath) : undefined;
  const hookSlug = slugifyHook(bankEntry ? hookArg : hookFileName);

  // Ensure hook asset exists in public/campaigns/<campaign>/01_hook/<hookFileName>
  const publicHookDest = path.join(
    PUBLIC_DIR,
    'campaigns',
    campaignName,
    '01_hook',
    hookFileName
  );
  syncAssetToPublic(hookFilePath, publicHookDest, useCopy);
  const publicHookRelPath = path.posix.join(
    'campaigns',
    campaignName,
    '01_hook',
    hookFileName
  );

  const manifestFiles = getBaseManifestFiles(
    generatedDir,
    variantFilterRaw,
    all
  );
  if (manifestFiles.length === 0) {
    throw new Error(
      `Không có manifest gốc nào trong campaigns/${campaignName}/.generated/. Hãy chạy "npm run ingest" trước.`
    );
  }

  console.log(`\n🪝 Đổi Hook 1-Click cho chiến dịch "${campaignName}"`);
  console.log(
    `   Hook: "${hookArg}" -> ${publicHookRelPath} (${mediaType}${hookDurationSec ? `, ${hookDurationSec.toFixed(2)}s` : ''})`
  );

  const generatedOutputs = [];

  for (const file of manifestFiles) {
    const manifestPath = path.join(generatedDir, file);
    const original = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const cloned = structuredClone(original);

    if (!Array.isArray(cloned.beats) || cloned.beats.length === 0) {
      throw new Error(`Manifest ${file} không có beat nào.`);
    }

    const beat0 = cloned.beats[0];
    const fps = cloned.fps ?? 30;
    const requestedStartFrame =
      typeof bankEntry?.startFromSec === 'number' && bankEntry.startFromSec > 0
        ? Math.floor(bankEntry.startFromSec * fps)
        : 0;

    let startFromFrame = requestedStartFrame;
    let loop = false;

    if (mediaType === 'video') {
      if (hookDurationSec) {
        const availableFrames =
          Math.floor(hookDurationSec * fps) - requestedStartFrame;
        if (availableFrames < beat0.durationFrames) {
          loop = true;
          if (availableFrames <= 0) startFromFrame = 0;
        }
      } else {
        loop = true;
        startFromFrame = 0;
      }
    }

    beat0.mediaSrc = publicHookRelPath;
    beat0.mediaType = mediaType;
    if (hookDurationSec !== undefined) {
      beat0.mediaDurationSec = Number(hookDurationSec.toFixed(3));
    } else {
      delete beat0.mediaDurationSec;
    }
    beat0.startFromFrame = startFromFrame;
    beat0.loop = loop;

    if (bankEntry?.headline || bankEntry?.subtext) {
      beat0.beatOverrides = {
        ...(beat0.beatOverrides ?? {}),
        ...(bankEntry.headline ? { headline: bankEntry.headline } : {}),
        ...(bankEntry.subtext ? { subtext: bankEntry.subtext } : {}),
      };
    }

    // Update first subtitle cue if hooksBank provides subtitle
    if (bankEntry?.subtitle) {
      if (Array.isArray(cloned.subtitles) && cloned.subtitles.length > 0) {
        cloned.subtitles[0] = {
          ...cloned.subtitles[0],
          text: bankEntry.subtitle,
        };
      } else {
        cloned.subtitles = [
          {
            startFrame: 0,
            endFrame: Math.min(cloned.durationInFrames, beat0.durationFrames),
            text: bankEntry.subtitle,
          },
        ];
      }
    }

    const outName = `${cloned.variantId}__${hookSlug}.json`;
    const outPath = path.join(generatedDir, outName);
    fs.writeFileSync(outPath, JSON.stringify(cloned, null, 2) + '\n', 'utf8');

    generatedOutputs.push({
      variantId: cloned.variantId,
      outName,
      outPath,
      manifest: cloned,
      startFromFrame,
      loop,
    });

    console.log(
      `   ✅ ${file} -> .generated/${outName} (beat0=${beat0.id}, start:${startFromFrame}, loop:${loop})`
    );
  }

  if (shouldRender && generatedOutputs.length > 0) {
    const totalJobs = generatedOutputs.length * ratios.length;
    console.log(
      `\n▶ Đang bundle & render ${totalJobs} video (${generatedOutputs.length} biến thể hook × ${ratios.length} tỷ lệ: ${ratios.join(', ')})...`
    );
    const serveUrl = await bundle({
      entryPoint: ENTRY_POINT,
      publicDir: PUBLIC_DIR,
    });

    let jobIndex = 0;
    for (const ratio of ratios) {
      const meta = RATIO_META[ratio];
      const outRatioDir = path.join(OUT_DIR, campaignName, meta.slug);
      fs.mkdirSync(outRatioDir, { recursive: true });

      for (const item of generatedOutputs) {
        jobIndex += 1;
        const manifestWithRatio = {
          ...item.manifest,
          aspectRatio: ratio,
          width: meta.width,
          height: meta.height,
        };
        const compositionId = `Variant-${item.variantId}`;
        const outputLocation = path.join(
          outRatioDir,
          `${item.variantId}__${hookSlug}.mp4`
        );

        console.log(
          `\n🎬 [${jobIndex}/${totalJobs}] Render ${meta.slug}/${item.variantId}__${hookSlug}.mp4 (${meta.width}×${meta.height})...`
        );
        const startMs = Date.now();
        const composition = await selectComposition({
          serveUrl,
          id: compositionId,
          inputProps: manifestWithRatio,
        });

        await renderMedia({
          composition,
          serveUrl,
          codec: 'h264',
          pixelFormat: 'yuv420p',
          outputLocation,
          inputProps: manifestWithRatio,
          overwrite: true,
          concurrency: 4,
          chromiumOptions: {
            gl: 'angle',
          },
          onProgress: ({ progress }) => {
            const pct = Math.round(progress * 100);
            process.stdout.write(`\r   Tiến độ: ${String(pct).padStart(3, ' ')}%`);
          },
        });
        process.stdout.write('\n');

        const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(1);
        const sizeMb = fs.existsSync(outputLocation)
          ? (fs.statSync(outputLocation).size / (1024 * 1024)).toFixed(2)
          : '0.00';
        console.log(
          `   ✅ Xuất thành công: ${path.relative(ROOT_DIR, outputLocation)} (${sizeMb} MB, ${elapsedSec}s)`
        );
      }
    }
  }

  console.log('');
}

main().catch((err) => {
  console.error(`\n❌ swap-hook thất bại: ${err.message}`);
  process.exit(1);
});
