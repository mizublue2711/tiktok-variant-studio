#!/usr/bin/env node
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const CAMPAIGNS_DIR = path.join(ROOT_DIR, 'campaigns');
const OUT_DIR = path.join(ROOT_DIR, 'out');
const ENTRY_POINT = path.join(ROOT_DIR, 'src', 'index.ts');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

/**
 * Mirrors src/lego/motion/safeZones.ts and src/engine/ratioLayout.ts exactly.
 */
const RATIO_SAFE_ZONES = {
  '9:16': {
    slug: '9x16',
    canvasWidth: 1080,
    canvasHeight: 1920,
    left: 80,
    right: 960,
    maxWidth: 880,
    top: 140,
    bottom: 1580,
    zones: {
      topHud: { minY: 140, maxY: 320 },
      centerStage: { minY: 320, maxY: 1300 },
      subtitle: { minY: 1300, maxY: 1450 },
      footer: { minY: 1450, maxY: 1580 },
    },
  },
  '4:5': {
    slug: '4x5',
    canvasWidth: 1080,
    canvasHeight: 1350,
    left: 70,
    right: 1010,
    maxWidth: 940,
    top: 70,
    bottom: 1230,
    zones: {
      topHud: { minY: 70, maxY: 220 },
      centerStage: { minY: 220, maxY: 920 },
      subtitle: { minY: 920, maxY: 1070 },
      footer: { minY: 1070, maxY: 1230 },
    },
  },
  '1:1': {
    slug: '1x1',
    canvasWidth: 1080,
    canvasHeight: 1080,
    left: 60,
    right: 1020,
    maxWidth: 960,
    top: 60,
    bottom: 1020,
    zones: {
      topHud: { minY: 60, maxY: 190 },
      centerStage: { minY: 190, maxY: 730 },
      subtitle: { minY: 730, maxY: 870 },
      footer: { minY: 870, maxY: 1020 },
    },
  },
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
    if (!RATIO_SAFE_ZONES[ratio]) {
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
  let renderStills = false;

  for (const arg of clean) {
    if (arg === '--all') {
      all = true;
    } else if (arg === '--render-stills') {
      renderStills = true;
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
    renderStills,
  };
}

function getManifestFiles(generatedDir, variantFilterRaw, all) {
  const files = fs
    .readdirSync(generatedDir)
    .filter((f) => f.endsWith('.json'))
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

function assertZoneInSafeBounds(name, rect, safeZone, issues) {
  if (rect.left < safeZone.left) {
    issues.push(`${name}: left (${rect.left}) < safeZone.left (${safeZone.left})`);
  }
  if (rect.right > safeZone.right) {
    issues.push(`${name}: right (${rect.right}) > safeZone.right (${safeZone.right})`);
  }
  if (rect.top < safeZone.top) {
    issues.push(`${name}: top (${rect.top}) < safeZone.top (${safeZone.top})`);
  }
  if (rect.bottom > safeZone.bottom) {
    issues.push(`${name}: bottom (${rect.bottom}) > safeZone.bottom (${safeZone.bottom})`);
  }
}

function probeManifestLayout(manifest, ratio) {
  const safeZone = RATIO_SAFE_ZONES[ratio];
  const errors = [];
  const warnings = [];
  const beatReports = [];

  const zoneBoxes = {
    TimelineProgressPill: {
      left: safeZone.left,
      right: safeZone.left + safeZone.maxWidth,
      top: safeZone.zones.topHud.minY,
      bottom: Math.min(safeZone.zones.topHud.maxY, safeZone.zones.topHud.minY + 66),
    },
    JellyPillBadge: {
      left: safeZone.left,
      right: safeZone.left + safeZone.maxWidth,
      top: safeZone.zones.topHud.minY + 70,
      bottom: safeZone.zones.topHud.maxY,
    },
    JellyGlassCard: {
      left: safeZone.left,
      right: safeZone.left + safeZone.maxWidth,
      top: safeZone.zones.centerStage.minY,
      bottom: safeZone.zones.centerStage.maxY,
    },
    JellySubtitleBar: {
      left: safeZone.left,
      right: safeZone.left + safeZone.maxWidth,
      top: safeZone.zones.subtitle.minY,
      bottom: safeZone.zones.subtitle.maxY,
    },
    CTA: {
      left: safeZone.left,
      right: safeZone.left + safeZone.maxWidth,
      top: safeZone.zones.footer.minY,
      bottom: safeZone.zones.footer.maxY,
    },
  };

  for (const [componentName, rect] of Object.entries(zoneBoxes)) {
    assertZoneInSafeBounds(componentName, rect, safeZone, errors);
  }

  let cursor = 0;
  for (let i = 0; i < manifest.beats.length; i += 1) {
    const beat = manifest.beats[i];
    const startFrame = cursor;
    const endFrame = cursor + beat.durationFrames;
    const sampleFrame = Math.min(
      manifest.durationInFrames - 1,
      startFrame + Math.floor(beat.durationFrames / 2)
    );
    cursor = endFrame;

    const beatWarnings = [];
    const overrides = beat.beatOverrides ?? {};

    if (manifest.beats.length > 7) {
      beatWarnings.push(
        `TimelineProgressPill có ${manifest.beats.length} đoạn, label có thể bị nén ngắn.`
      );
    }

    const tagline = overrides.tagline ?? manifest.tagline ?? beat.label;
    if (beat.zoneConfig.showTagline && tagline.length > 56) {
      beatWarnings.push(
        `JellyPillBadge text quá dài (${tagline.length} ký tự > 56), có nguy cơ ellipsis.`
      );
    }

    if (beat.zoneConfig.showCenterCard) {
      const bullets = overrides.bullets ?? (overrides.subtext ? [overrides.subtext] : []);
      const maxBullets = ratio === '1:1' ? 4 : 5;
      if (bullets.length > maxBullets) {
        beatWarnings.push(
          `JellyGlassCard có ${bullets.length} bullets (> ${maxBullets} cho tỷ lệ ${ratio}), dễ vượt chiều cao centerStage.`
        );
      }
      const title = overrides.title ?? overrides.headline ?? beat.label;
      if (title.length > 64) {
        beatWarnings.push(
          `JellyGlassCard title dài (${title.length} ký tự > 64).`
        );
      }
    }

    if (beat.zoneConfig.showSubtitle && Array.isArray(manifest.subtitles)) {
      const sub = manifest.subtitles.find(
        (cue) => sampleFrame >= cue.startFrame && sampleFrame < cue.endFrame
      );
      if (sub && sub.text.length > 90) {
        beatWarnings.push(
          `JellySubtitleBar cue dài (${sub.text.length} ký tự > 90), có thể vượt chiều cao band subtitle.`
        );
      }
    }

    const ctaText = overrides.ctaText ?? manifest.ctaText ?? 'Get Started';
    if (beat.zoneConfig.showCta && ctaText.length > 36) {
      beatWarnings.push(`CTA label dài (${ctaText.length} ký tự > 36).`);
    }

    warnings.push(...beatWarnings.map((w) => `[${beat.id}] ${w}`));

    beatReports.push({
      index: i,
      beatId: beat.id,
      beatType: beat.beatType,
      sampleFrame,
      activeZones: {
        progressPill: true,
        taglineBadge: Boolean(beat.zoneConfig.showTagline),
        centerCard: Boolean(beat.zoneConfig.showCenterCard),
        subtitle: Boolean(beat.zoneConfig.showSubtitle),
        cta: Boolean(beat.zoneConfig.showCta),
      },
      warnings: beatWarnings,
      status: 'pass',
    });
  }

  return {
    variantId: manifest.variantId,
    aspectRatio: ratio,
    canvas: {
      width: safeZone.canvasWidth,
      height: safeZone.canvasHeight,
    },
    durationInFrames: manifest.durationInFrames,
    safeZone: {
      left: safeZone.left,
      right: safeZone.right,
      top: safeZone.top,
      bottom: safeZone.bottom,
    },
    zoneBoxes,
    errors,
    warnings,
    beats: beatReports,
    stills: [],
    status: errors.length === 0 ? 'pass' : 'fail',
  };
}

async function main() {
  const { campaignName, variantFilterRaw, ratios, all, renderStills } =
    parseCliArgs(process.argv.slice(2));

  if (!campaignName) {
    console.error('Lỗi: Vui lòng truyền tên chiến dịch.');
    console.error(
      'Cách dùng: npm run qa:layout -- <campaign_name> [--variants=v01,v03 | --all] [--ratios=9:16,4:5,1:1 | --ratios=all] [--render-stills]'
    );
    process.exit(1);
  }

  const generatedDir = path.join(CAMPAIGNS_DIR, campaignName, '.generated');
  if (!fs.existsSync(generatedDir)) {
    console.error(
      `Lỗi: Không tìm thấy ${generatedDir}. Hãy chạy "npm run ingest -- ${campaignName}" trước.`
    );
    process.exit(1);
  }

  const manifestFiles = getManifestFiles(generatedDir, variantFilterRaw, all);
  if (manifestFiles.length === 0) {
    console.error('Lỗi: Không có file manifest nào khớp bộ lọc.');
    process.exit(1);
  }

  const qaOutDir = path.join(OUT_DIR, campaignName, '_qa');
  fs.mkdirSync(qaOutDir, { recursive: true });

  console.log(`\n🧪 QA Safe Zone cho chiến dịch "${campaignName}" — tỷ lệ: ${ratios.join(', ')}`);

  let serveUrl = null;
  if (renderStills) {
    console.log('   Đang bundle Remotion project để chụp still frame đại diện...');
    serveUrl = await bundle({
      entryPoint: ENTRY_POINT,
      publicDir: PUBLIC_DIR,
    });
  }

  const variantReports = [];
  let hasFailure = false;

  for (const ratio of ratios) {
    const safeZone = RATIO_SAFE_ZONES[ratio];
    console.log(
      `\n   ▸ Ratio ${ratio} (${safeZone.canvasWidth}×${safeZone.canvasHeight}, safe: x=${safeZone.left}..${safeZone.right}, y=${safeZone.top}..${safeZone.bottom})`
    );

    for (const file of manifestFiles) {
      const baseManifest = JSON.parse(
        fs.readFileSync(path.join(generatedDir, file), 'utf8')
      );
      const manifest = {
        ...baseManifest,
        aspectRatio: ratio,
        width: safeZone.canvasWidth,
        height: safeZone.canvasHeight,
      };
      const report = probeManifestLayout(manifest, ratio);

      if (renderStills && serveUrl) {
        const ratioDir = path.join(qaOutDir, safeZone.slug);
        fs.mkdirSync(ratioDir, { recursive: true });

        const compositionId = `Variant-${manifest.variantId}`;
        const composition = await selectComposition({
          serveUrl,
          id: compositionId,
          inputProps: manifest,
        });

        for (const beatReport of report.beats) {
          const stillPath = path.join(
            ratioDir,
            `${manifest.variantId}_beat_${String(beatReport.index + 1).padStart(2, '0')}_${beatReport.beatId}.jpeg`
          );
          await renderStill({
            composition,
            serveUrl,
            output: stillPath,
            frame: beatReport.sampleFrame,
            inputProps: manifest,
            imageFormat: 'jpeg',
            scale: 0.5,
            chromiumOptions: {
              gl: 'angle',
            },
          });
          report.stills.push(path.relative(ROOT_DIR, stillPath));
        }
      }

      variantReports.push(report);
      if (report.status !== 'pass') hasFailure = true;

      const icon = report.status === 'pass' ? '✅' : '❌';
      console.log(
        `     ${icon} ${report.variantId} [${ratio}]: ${report.beats.length} beats | ${report.errors.length} errors | ${report.warnings.length} warnings${report.stills.length > 0 ? ` | ${report.stills.length} stills` : ''}`
      );
      for (const err of report.errors) {
        console.error(`        [ERROR] ${err}`);
      }
      for (const warn of report.warnings) {
        console.warn(`        [WARN]  ${warn}`);
      }
    }
  }

  const reportPath = path.join(qaOutDir, 'safezone_report.json');
  fs.writeFileSync(
    reportPath,
    JSON.stringify(
      {
        campaignName,
        checkedAt: new Date().toISOString(),
        ratios,
        overallStatus: hasFailure ? 'fail' : 'pass',
        results: variantReports,
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  console.log(`\n📄 Đã xuất báo cáo QA: ${path.relative(ROOT_DIR, reportPath)}\n`);

  if (hasFailure) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`\n❌ QA Safe Zone thất bại: ${err.message}`);
  process.exit(1);
});
