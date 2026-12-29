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
const OUT_DIR = path.join(ROOT_DIR, 'out');
const ENTRY_POINT = path.join(ROOT_DIR, 'src', 'index.ts');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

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
  let variantFilterRaw = null;
  let ratiosRaw = null;
  let all = false;
  let skipQa = false;
  let useCopy = true;

  for (const arg of clean) {
    if (arg === '--all') {
      all = true;
    } else if (arg === '--skip-qa') {
      skipQa = true;
    } else if (arg === '--copy') {
      useCopy = true;
    } else if (arg === '--symlink') {
      useCopy = false;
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
    variantFilterRaw,
    ratios: parseRatios(ratiosRaw),
    all,
    skipQa,
    useCopy,
  };
}

function runStep(label, command, args) {
  console.log(`\n▶ ${label}`);
  execFileSync(command, args, {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  });
}

function getManifestFiles(generatedDir, variantFilterRaw, all) {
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

  return files.filter((file) =>
    requested.has(path.basename(file, '.json').toLowerCase())
  );
}

function formatDuration(sec) {
  return `${sec.toFixed(1)}s`;
}

async function main() {
  const { campaignName, variantFilterRaw, ratios, all, skipQa, useCopy } =
    parseCliArgs(process.argv.slice(2));

  if (!campaignName) {
    console.error('Lỗi: Vui lòng truyền tên chiến dịch.');
    console.error(
      'Cách dùng: npm run render:variants -- <campaign_name> [--variants=v01,v03 | --all] [--ratios=9:16,4:5,1:1 | --ratios=all] [--skip-qa] [--symlink]'
    );
    process.exit(1);
  }

  const variantArgs = [];
  if (all) variantArgs.push('--all');
  if (variantFilterRaw) variantArgs.push(`--variants=${variantFilterRaw}`);
  if (!useCopy) variantArgs.push('--symlink');

  // 1. Ingest
  runStep(
    `Bước 1/4: Ingest chiến dịch "${campaignName}"`,
    process.execPath,
    [path.join(__dirname, 'ingest_campaign.mjs'), campaignName, ...variantArgs]
  );

  // 2. Validate
  const tsxBin = path.join(ROOT_DIR, 'node_modules', '.bin', 'tsx');
  const validateCmd = fs.existsSync(tsxBin) ? tsxBin : 'npx';
  const validateArgs = fs.existsSync(tsxBin)
    ? [path.join(__dirname, 'validate_variants.ts'), campaignName]
    : ['tsx', path.join(__dirname, 'validate_variants.ts'), campaignName];
  runStep(
    `Bước 2/4: Validate presets & manifest "${campaignName}"`,
    validateCmd,
    validateArgs
  );

  // 3. QA Safe Zone across requested ratios
  if (!skipQa) {
    const qaArgs = [
      path.join(__dirname, 'qa_safezone_probe.mjs'),
      campaignName,
      `--ratios=${ratios.join(',')}`,
    ];
    if (all) qaArgs.push('--all');
    if (variantFilterRaw) qaArgs.push(`--variants=${variantFilterRaw}`);
    runStep(
      `Bước 3/4: Kiểm tra Safe Zone (${ratios.join(', ')})`,
      process.execPath,
      qaArgs
    );
  }

  // 4. Batch Render via shared Remotion bundle
  const generatedDir = path.join(CAMPAIGNS_DIR, campaignName, '.generated');
  const manifestFiles = getManifestFiles(generatedDir, variantFilterRaw, all);
  if (manifestFiles.length === 0) {
    throw new Error('Không có manifest nào để render.');
  }

  const totalJobs = manifestFiles.length * ratios.length;
  console.log(
    `\n▶ Bước 4/4: Bundle & Render ${totalJobs} video (${manifestFiles.length} biến thể × ${ratios.length} tỷ lệ) -> out/${campaignName}/`
  );
  const bundleStart = Date.now();
  const serveUrl = await bundle({
    entryPoint: ENTRY_POINT,
    publicDir: PUBLIC_DIR,
  });
  console.log(
    `   Bundle xong sau ${formatDuration((Date.now() - bundleStart) / 1000)}`
  );

  const results = [];
  let jobIndex = 0;

  for (const ratio of ratios) {
    const meta = RATIO_META[ratio];
    const outRatioDir = path.join(OUT_DIR, campaignName, meta.slug);
    fs.mkdirSync(outRatioDir, { recursive: true });

    for (const file of manifestFiles) {
      jobIndex += 1;
      const manifestPath = path.join(generatedDir, file);
      const baseManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const manifest = {
        ...baseManifest,
        aspectRatio: ratio,
        width: meta.width,
        height: meta.height,
      };
      const variantId = manifest.variantId;
      const compositionId = `Variant-${variantId}`;
      const outputLocation = path.join(outRatioDir, `${variantId}.mp4`);

      console.log(
        `\n🎬 [${jobIndex}/${totalJobs}] Render ${compositionId} [${ratio}] (${meta.width}×${meta.height}, ${manifest.durationInFrames}f @ ${manifest.fps}fps)...`
      );

      const startMs = Date.now();
      const composition = await selectComposition({
        serveUrl,
        id: compositionId,
        inputProps: manifest,
      });

      await renderMedia({
        composition,
        serveUrl,
        codec: 'h264',
        pixelFormat: 'yuv420p',
        outputLocation,
        inputProps: manifest,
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

      const elapsedSec = (Date.now() - startMs) / 1000;
      const sizeBytes = fs.existsSync(outputLocation)
        ? fs.statSync(outputLocation).size
        : 0;
      const sizeMb = sizeBytes / (1024 * 1024);

      results.push({
        variantId,
        ratio,
        videoSec: (manifest.durationInFrames / manifest.fps).toFixed(1),
        renderSec: elapsedSec.toFixed(1),
        sizeMb: sizeMb.toFixed(2),
        output: path.relative(ROOT_DIR, outputLocation),
      });

      console.log(
        `   ✅ Hoàn thành ${meta.slug}/${variantId}.mp4 (${sizeMb.toFixed(2)} MB) trong ${formatDuration(elapsedSec)}`
      );
    }
  }

  console.log('\n===========================================================================');
  console.log(`🏁 TỔNG KẾT RENDER — Chiến dịch "${campaignName}"`);
  console.log('===========================================================================');
  console.log(
    `${'Variant'.padEnd(9)} ${'Ratio'.padEnd(7)} ${'Video'.padEnd(8)} ${'Render'.padEnd(9)} ${'Size'.padEnd(10)} Output`
  );
  console.log('---------------------------------------------------------------------------');
  let totalRenderSec = 0;
  for (const row of results) {
    totalRenderSec += Number.parseFloat(row.renderSec);
    console.log(
      `${row.variantId.padEnd(9)} ${row.ratio.padEnd(7)} ${(row.videoSec + 's').padEnd(8)} ${(row.renderSec + 's').padEnd(9)} ${(row.sizeMb + ' MB').padEnd(10)} ${row.output}`
    );
  }
  console.log('---------------------------------------------------------------------------');
  console.log(
    `Tổng cộng: ${results.length} video | Tổng thời gian render: ${formatDuration(totalRenderSec)}\n`
  );
}

main().catch((err) => {
  console.error(`\n❌ Render thất bại: ${err.message}`);
  process.exit(1);
});
