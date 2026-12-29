#!/usr/bin/env tsx
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ResolvedTimelineSchema } from '../configs/schemas/ResolvedTimeline.schema';
import {
  VariantIdEnum,
  VariantPresetSchema,
} from '../configs/schemas/TikTokVariant.schema';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PRESETS_DIR = path.join(ROOT_DIR, 'configs', 'presets');
const CAMPAIGNS_DIR = path.join(ROOT_DIR, 'campaigns');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

function isExternalUrl(src: string): boolean {
  return (
    src.startsWith('http://') ||
    src.startsWith('https://') ||
    src.startsWith('data:') ||
    src.startsWith('blob:')
  );
}

function checkPublicFileExists(relPath: string): boolean {
  if (isExternalUrl(relPath)) return true;
  const cleanRel = relPath.startsWith('/') ? relPath.slice(1) : relPath;
  const fullPath = path.join(PUBLIC_DIR, cleanRel);
  return fs.existsSync(fullPath);
}

function formatZodIssues(
  issues: Array<{ path: Array<string | number>; message: string }>
): string {
  return issues
    .map((issue) => {
      const loc = issue.path.length > 0 ? issue.path.join('.') : '<root>';
      return `    - [${loc}] ${issue.message}`;
    })
    .join('\n');
}

function validatePresets(): { ok: boolean; count: number } {
  console.log('\n🔍 Kiểm tra presets trong configs/presets/ ...');

  if (!fs.existsSync(PRESETS_DIR)) {
    console.error(`❌ Không tìm thấy thư mục ${PRESETS_DIR}`);
    return { ok: false, count: 0 };
  }

  const files = fs
    .readdirSync(PRESETS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();

  if (files.length === 0) {
    console.error('❌ Không có file preset nào trong configs/presets/.');
    return { ok: false, count: 0 };
  }

  const seenIds = new Set<string>();
  let hasError = false;

  for (const file of files) {
    const fullPath = path.join(PRESETS_DIR, file);
    let json: unknown;
    try {
      json = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    } catch (err) {
      console.error(`  ❌ ${file}: JSON không hợp lệ (${(err as Error).message})`);
      hasError = true;
      continue;
    }

    const parsed = VariantPresetSchema.safeParse(json);
    if (!parsed.success) {
      console.error(`  ❌ ${file}:`);
      console.error(formatZodIssues(parsed.error.issues));
      hasError = true;
      continue;
    }

    const id = parsed.data.variantId;
    if (seenIds.has(id)) {
      console.error(`  ❌ ${file}: Trùng lặp variantId "${id}".`);
      hasError = true;
      continue;
    }
    seenIds.add(id);

    console.log(
      `  ✅ ${id} (${file}) — ${parsed.data.beats.length} beats, ${parsed.data.durationInFrames} frames (${(parsed.data.durationInFrames / parsed.data.fps).toFixed(1)}s)`
    );
  }

  const expectedIds = VariantIdEnum.options;
  const missingIds = expectedIds.filter((id) => !seenIds.has(id));
  if (missingIds.length > 0) {
    console.error(`  ❌ Thiếu preset cho các variantId: ${missingIds.join(', ')}`);
    hasError = true;
  }

  return { ok: !hasError, count: seenIds.size };
}

function validateCampaign(campaignName: string): boolean {
  const generatedDir = path.join(CAMPAIGNS_DIR, campaignName, '.generated');
  console.log(
    `\n🔍 Kiểm tra manifest chiến dịch "${campaignName}" tại campaigns/${campaignName}/.generated/ ...`
  );

  if (!fs.existsSync(generatedDir)) {
    console.error(
      `❌ Không tìm thấy thư mục ${generatedDir}. Hãy chạy "npm run ingest -- ${campaignName}" trước.`
    );
    return false;
  }

  const files = fs
    .readdirSync(generatedDir)
    .filter((f) => f.endsWith('.json'))
    .sort();

  if (files.length === 0) {
    console.error(`❌ Không có file manifest nào trong ${generatedDir}.`);
    return false;
  }

  let hasError = false;
  let totalAssetChecks = 0;

  for (const file of files) {
    const fullPath = path.join(generatedDir, file);
    let json: unknown;
    try {
      json = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    } catch (err) {
      console.error(`  ❌ ${file}: JSON không hợp lệ (${(err as Error).message})`);
      hasError = true;
      continue;
    }

    const parsed = ResolvedTimelineSchema.safeParse(json);
    if (!parsed.success) {
      console.error(`  ❌ ${file}: Không khớp ResolvedTimelineSchema`);
      console.error(formatZodIssues(parsed.error.issues));
      hasError = true;
      continue;
    }

    const timeline = parsed.data;
    const missingAssets: string[] = [];

    const checkRef = (label: string, src?: string) => {
      if (!src) return;
      totalAssetChecks += 1;
      if (!checkPublicFileExists(src)) {
        missingAssets.push(`${label}: public/${src}`);
      }
    };

    checkRef('voPath', timeline.voPath);
    checkRef('bgmPath', timeline.bgmPath);
    checkRef('logoPath', timeline.logoPath);

    for (const beat of timeline.beats) {
      checkRef(`beat[${beat.id}].mediaSrc`, beat.mediaSrc);
    }

    if (missingAssets.length > 0) {
      console.error(`  ❌ ${file}: Thiếu tài nguyên trong public/:`);
      for (const item of missingAssets) {
        console.error(`    - ${item}`);
      }
      hasError = true;
      continue;
    }

    console.log(
      `  ✅ ${file} — ${timeline.beats.length} beats, ${timeline.durationInFrames} frames, 100% media hợp lệ`
    );
  }

  console.log(`   Tổng số lượt kiểm tra file media/audio trong public/: ${totalAssetChecks}`);
  return !hasError;
}

function main() {
  const args = process.argv.slice(2).filter((arg) => arg !== '--');
  const campaignName = args.find((arg) => !arg.startsWith('--'));

  const presetResult = validatePresets();
  let campaignOk = true;

  if (campaignName) {
    campaignOk = validateCampaign(campaignName);
  }

  if (!presetResult.ok || !campaignOk) {
    console.error('\n❌ Validation thất bại.\n');
    process.exit(1);
  }

  console.log(
    `\n✅ Validation thành công (${presetResult.count} presets${campaignName ? ` + chiến dịch "${campaignName}"` : ''}).\n`
  );
}

main();
