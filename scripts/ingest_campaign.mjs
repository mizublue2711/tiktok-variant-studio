#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const CAMPAIGNS_DIR = path.join(ROOT_DIR, 'campaigns');
const PRESETS_DIR = path.join(ROOT_DIR, 'configs', 'presets');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const MEDIA_EXTS = new Set([
  '.mp4',
  '.mov',
  '.webm',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
]);
const VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.m4a', '.aac', '.ogg']);

const FOLDERS = [
  '01_hook',
  '02_body',
  '03_proof_usecase',
  '04_outro_cta',
];

const FOLDER_TO_BUCKET = {
  '01_hook': 'hook',
  '02_body': 'body',
  '03_proof_usecase': 'proof',
  '04_outro_cta': 'cta',
};

const BUCKET_TO_FOLDER = {
  hook: '01_hook',
  body: '02_body',
  proof: '03_proof_usecase',
  cta: '04_outro_cta',
};

/**
 * Relative keyword classification (checked case-insensitively on filename tokens).
 * Order prioritizes hook / proof / cta / body carefully so specific cues win.
 */
const RELATIVE_KEYWORD_BUCKETS = [
  {
    bucket: 'hook',
    folder: '01_hook',
    keywords: ['hook', 'intro', 'open', 'mo_dau', 'prompt'],
  },
  {
    bucket: 'proof',
    folder: '03_proof_usecase',
    keywords: ['proof', 'result', 'usecase', 'use_case', 'ketqua', 'outcome', 'scale'],
  },
  {
    bucket: 'cta',
    folder: '04_outro_cta',
    keywords: ['cta', 'outro', 'end', 'logo', 'publish', 'launch', 'chot'],
  },
  {
    bucket: 'body',
    folder: '02_body',
    keywords: ['body', 'product', 'sp', 'demo', 'feature', 'problem', 'solution', 'how', 'edit', 'build'],
  },
];

const BEAT_TYPE_TO_FOLDER = {
  // 01_hook
  opening: '01_hook',
  hook: '01_hook',
  intro: '01_hook',
  introduction: '01_hook',
  logo_intro: '01_hook',
  prompt: '01_hook',
  // 02_body
  problem: '02_body',
  solution: '02_body',
  reveal: '02_body',
  product: '02_body',
  key_benefits: '02_body',
  value: '02_body',
  features: '02_body',
  set_up: '02_body',
  how_it_works: '02_body',
  templates: '02_body',
  controls: '02_body',
  edits: '02_body',
  build: '02_body',
  // 03_proof_usecase
  use_case: '03_proof_usecase',
  proof: '03_proof_usecase',
  outcome: '03_proof_usecase',
  scale: '03_proof_usecase',
  // 04_outro_cta
  cta: '04_outro_cta',
  call_to_action: '04_outro_cta',
  outro: '04_outro_cta',
  logo_ending: '04_outro_cta',
  publish: '04_outro_cta',
  launch: '04_outro_cta',
  handoff: '04_outro_cta',
};

function parseCliArgs(argv) {
  const clean = argv.filter((arg) => arg !== '--');
  let campaignName = '';
  let variantFilterRaw = null;
  let all = false;
  // Default to copy for maximum Remotion Chromium compatibility; opt into --symlink.
  let useCopy = true;

  for (const arg of clean) {
    if (arg === '--all') {
      all = true;
    } else if (arg === '--copy') {
      useCopy = true;
    } else if (arg === '--symlink') {
      useCopy = false;
    } else if (arg.startsWith('--variants=')) {
      variantFilterRaw = arg.slice('--variants='.length).trim();
    } else if (!arg.startsWith('--') && !campaignName) {
      campaignName = arg;
    }
  }

  return { campaignName, variantFilterRaw, all, useCopy };
}

function getVariantOffset(variantId) {
  const match = String(variantId).match(/(\d+)$/);
  if (!match) return 0;
  return Math.max(0, Number.parseInt(match[1], 10) - 1);
}

function loadPresets() {
  if (!fs.existsSync(PRESETS_DIR)) {
    throw new Error(`Không tìm thấy thư mục presets: ${PRESETS_DIR}`);
  }
  const files = fs
    .readdirSync(PRESETS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();

  return files.map((file) => {
    const fullPath = path.join(PRESETS_DIR, file);
    const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    return { file, fullPath, data };
  });
}

function resolveSelectedVariants(presets, variantFilterRaw, all) {
  if (all || !variantFilterRaw || variantFilterRaw === 'all') {
    return presets;
  }
  const requested = variantFilterRaw
    .split(',')
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
  const requestedSet = new Set(requested);

  const selected = presets.filter((p) =>
    requestedSet.has(String(p.data.variantId).toLowerCase())
  );

  const foundIds = new Set(selected.map((p) => String(p.data.variantId).toLowerCase()));
  const missing = requested.filter((id) => !foundIds.has(id));
  if (missing.length > 0) {
    throw new Error(`Không tìm thấy preset cho variant: ${missing.join(', ')}`);
  }
  return selected;
}

function probeVideoDurationSec(filePath, cache) {
  if (cache.has(filePath)) return cache.get(filePath);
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
    if (Number.isFinite(duration) && duration > 0) {
      cache.set(filePath, duration);
      return duration;
    }
  } catch (err) {
    console.warn(
      `[warn] ffprobe không đọc được duration của ${path.basename(filePath)}: ${err.message}`
    );
  }
  cache.set(filePath, undefined);
  return undefined;
}

function detectKeywordBucket(baseName) {
  const normalized = baseName.toLowerCase();
  const tokens = normalized.split(/[_\-\s.]+/).filter(Boolean);

  for (const group of RELATIVE_KEYWORD_BUCKETS) {
    for (const kw of group.keywords) {
      if (kw.includes('_')) {
        if (normalized.includes(kw)) {
          return { bucket: group.bucket, folder: group.folder, keyword: kw };
        }
      } else {
        // Match exact token, prefix like "open1", or compound words like "ketqua"
        if (
          tokens.some(
            (tok) =>
              tok === kw ||
              (kw.length >= 3 && tok.startsWith(kw)) ||
              (kw.length >= 4 && tok.includes(kw))
          )
        ) {
          return { bucket: group.bucket, folder: group.folder, keyword: kw };
        }
      }
    }
  }
  return null;
}

function scanMediaFolder(folderPath, folderName) {
  if (!fs.existsSync(folderPath)) return [];
  return fs
    .readdirSync(folderPath, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => {
      if (name.startsWith('.')) return false;
      return MEDIA_EXTS.has(path.extname(name).toLowerCase());
    })
    .sort((a, b) => a.localeCompare(b))
    .map((fileName) => {
      const ext = path.extname(fileName).toLowerCase();
      const baseName = path.basename(fileName, ext).toLowerCase();
      const kwMatch = detectKeywordBucket(baseName);
      const defaultBucket = FOLDER_TO_BUCKET[folderName] ?? 'body';
      const bucketFolder = kwMatch ? kwMatch.folder : BUCKET_TO_FOLDER[defaultBucket];
      return {
        folderName,
        bucketFolder,
        bucket: kwMatch ? kwMatch.bucket : defaultBucket,
        bucketKeyword: kwMatch ? kwMatch.keyword : null,
        fileName,
        fullPath: path.join(folderPath, fileName),
        ext,
        baseName,
        mediaType: VIDEO_EXTS.has(ext) ? 'video' : 'image',
        publicRelPath: '',
      };
    });
}

function scanBrandAudio(brandAudioDir) {
  const result = {
    logoFile: null,
    voFile: null,
    bgmFile: null,
    captionsFile: null,
  };
  if (!fs.existsSync(brandAudioDir)) return result;

  const files = fs
    .readdirSync(brandAudioDir, { withFileTypes: true })
    .filter((d) => d.isFile() && !d.name.startsWith('.'))
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b));

  for (const name of files) {
    const ext = path.extname(name).toLowerCase();
    const base = path.basename(name, ext).toLowerCase();
    const fullPath = path.join(brandAudioDir, name);

    if (IMAGE_EXTS.has(ext) && (base === 'logo' || base.startsWith('logo_') || base.startsWith('logo-'))) {
      result.logoFile = result.logoFile ?? { fileName: name, fullPath };
    } else if (AUDIO_EXTS.has(ext) && (base === 'vo' || base.startsWith('vo_') || base.startsWith('vo-') || base.includes('voice'))) {
      result.voFile = result.voFile ?? { fileName: name, fullPath };
    } else if (AUDIO_EXTS.has(ext) && (base === 'bgm' || base.startsWith('bgm_') || base.startsWith('bgm-') || base.includes('music'))) {
      result.bgmFile = result.bgmFile ?? { fileName: name, fullPath };
    } else if (name.toLowerCase() === 'captions.json') {
      result.captionsFile = { fileName: name, fullPath };
    }
  }
  return result;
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
      // Fallback to copy if symlink is unsupported or blocked.
    }
  }
  fs.copyFileSync(srcPath, destPath);
  return 'copy';
}

function matchesTag(baseName, tag) {
  if (!tag) return false;
  const normalized = tag.toLowerCase();
  if (baseName === normalized) return true;
  if (
    baseName.startsWith(`${normalized}__`) ||
    baseName.startsWith(`${normalized}_`) ||
    baseName.startsWith(`${normalized}-`)
  ) {
    return true;
  }
  const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(?:^|__|_|-)${escaped}(?:__|_|-$|$)`);
  return pattern.test(baseName);
}

function findTagMatchedMedia(beat, allMedia) {
  const candidates = [beat.id, beat.beatType].filter(Boolean);
  for (const tag of candidates) {
    const exact = allMedia.find((item) => matchesTag(item.baseName, tag));
    if (exact) return exact;
  }
  // Secondary loose check: e.g. use_case_1__foo matches beatType use_case
  const beatTypeLower = String(beat.beatType).toLowerCase();
  const loose = allMedia.find((item) => {
    const prefix = item.baseName.split('__')[0];
    return prefix.startsWith(`${beatTypeLower}_`) || prefix.startsWith(`${beatTypeLower}-`);
  });
  return loose ?? null;
}

function resolveBeatOverride(configOverrides, beat) {
  if (!configOverrides || typeof configOverrides !== 'object') return undefined;
  return (
    configOverrides[beat.id] ??
    configOverrides[beat.beatType] ??
    configOverrides[`beat_${beat.beatType}`] ??
    undefined
  );
}

/**
 * Resolve a deterministic Beat 0 hook override from campaign.config.json's variantHookMap.
 * Accepts either a direct filename (e.g. "hook_05_dai_tiec_combo.mp4") or a key in hooksBank.
 */
function resolvePinnedHookMedia(variantId, campaignConfig, allMedia) {
  const hookMap = campaignConfig?.variantHookMap;
  if (!hookMap || typeof hookMap !== 'object') return null;
  const rawRef = hookMap[variantId];
  if (!rawRef || typeof rawRef !== 'string') return null;

  const trimmed = rawRef.trim();
  const bankEntry = campaignConfig?.hooksBank?.[trimmed];
  const targetFile = (bankEntry?.mediaFile ?? trimmed).trim();
  const targetLower = targetFile.toLowerCase();
  const targetBase = path.basename(targetFile, path.extname(targetFile)).toLowerCase();

  // Prefer matches inside 01_hook first
  const hookItems = allMedia.filter((m) => m.folderName === '01_hook');
  const pool = hookItems.length > 0 ? [...hookItems, ...allMedia] : allMedia;
  const match = pool.find(
    (m) => m.fileName.toLowerCase() === targetLower || m.baseName === targetBase
  );

  if (!match) {
    throw new Error(
      `variantHookMap["${variantId}"] trỏ tới "${trimmed}" (file "${targetFile}") nhưng không tìm thấy trong chiến dịch.`
    );
  }
  return match;
}

function computeVideoTiming(media, beatDurationFrames, fps, variantOffset, durationCache) {
  if (media.mediaType !== 'video') {
    return { mediaDurationSec: undefined, startFromFrame: 0, loop: false };
  }
  const durationSec = probeVideoDurationSec(media.fullPath, durationCache);
  if (!durationSec) {
    return { mediaDurationSec: undefined, startFromFrame: 0, loop: true };
  }
  const videoFrames = Math.floor(durationSec * fps);
  if (videoFrames < beatDurationFrames) {
    return {
      mediaDurationSec: Number(durationSec.toFixed(3)),
      startFromFrame: 0,
      loop: true,
    };
  }
  const slackFrames = videoFrames - beatDurationFrames;
  // Distribute startFromFrame deterministically across variants so each gets a distinct moment.
  let startFromFrame = 0;
  if (slackFrames > 0) {
    const slotRatio = (variantOffset % 5) / 4; // 0, 0.25, 0.5, 0.75, 1.0
    startFromFrame = Math.min(slackFrames, Math.floor(slackFrames * slotRatio));
  }
  return {
    mediaDurationSec: Number(durationSec.toFixed(3)),
    startFromFrame,
    loop: false,
  };
}

function buildBeatSubtitles(beats, beatSubtitlesMap, durationInFrames) {
  const cues = [];
  let cursor = 0;

  for (const beat of beats) {
    const startFrame = cursor;
    const endFrame = Math.min(durationInFrames, cursor + beat.durationFrames);
    cursor += beat.durationFrames;

    if (endFrame <= startFrame) continue;

    const bucketFolder = BEAT_TYPE_TO_FOLDER[beat.beatType] ?? '02_body';
    const bucketName = FOLDER_TO_BUCKET[bucketFolder] ?? 'body';
    const lines =
      beatSubtitlesMap[beat.id] ??
      beatSubtitlesMap[beat.beatType] ??
      beatSubtitlesMap[bucketName];

    if (!Array.isArray(lines) || lines.length === 0) continue;

    const cleanLines = lines.map((l) => String(l).trim()).filter(Boolean);
    if (cleanLines.length === 0) continue;

    const span = endFrame - startFrame;
    const step = span / cleanLines.length;

    for (let i = 0; i < cleanLines.length; i += 1) {
      const cueStart = Math.round(startFrame + i * step);
      const cueEnd =
        i === cleanLines.length - 1
          ? endFrame
          : Math.round(startFrame + (i + 1) * step);
      if (cueEnd > cueStart) {
        cues.push({
          startFrame: cueStart,
          endFrame: cueEnd,
          text: cleanLines[i],
        });
      }
    }
  }

  return cues;
}

function scaleGlobalSubtitles(rawSubtitles, durationInFrames) {
  if (!Array.isArray(rawSubtitles) || rawSubtitles.length === 0) return [];
  const maxEnd = rawSubtitles.reduce(
    (max, cue) => Math.max(max, Number(cue.endFrame) || 0),
    0
  );
  // Treat 540 (18s) as canonical base unless cues already extend beyond 540.
  const sourceBase = maxEnd > 540 ? maxEnd : 540;
  const ratio = durationInFrames / sourceBase;

  const scaled = [];
  for (const cue of rawSubtitles) {
    const startRaw = Math.round((Number(cue.startFrame) || 0) * ratio);
    const endRaw = Math.round((Number(cue.endFrame) || 0) * ratio);
    const startFrame = Math.max(0, Math.min(durationInFrames - 1, startRaw));
    const endFrame = Math.max(startFrame + 1, Math.min(durationInFrames, endRaw));
    const text = String(cue.text ?? '').trim();
    if (text && endFrame > startFrame) {
      scaled.push({ startFrame, endFrame, text });
    }
  }
  return scaled;
}

function resolveSubtitlesForVariant(campaignConfig, captionsFallback, preset) {
  const beatSubs = campaignConfig.beatSubtitles;
  if (beatSubs && typeof beatSubs === 'object' && Object.keys(beatSubs).length > 0) {
    const built = buildBeatSubtitles(preset.beats, beatSubs, preset.durationInFrames);
    if (built.length > 0) {
      return { subtitles: built, mode: 'beatSubtitles' };
    }
  }

  const globalSubs =
    Array.isArray(campaignConfig.subtitles) && campaignConfig.subtitles.length > 0
      ? campaignConfig.subtitles
      : captionsFallback;

  return {
    subtitles: scaleGlobalSubtitles(globalSubs, preset.durationInFrames),
    mode: 'scaled_global',
  };
}

function main() {
  const { campaignName, variantFilterRaw, all, useCopy } = parseCliArgs(
    process.argv.slice(2)
  );

  if (!campaignName) {
    console.error('Lỗi: Vui lòng truyền tên chiến dịch.');
    console.error(
      'Cách dùng: npm run ingest -- <campaign_name> [--variants=v01,v03 | --all] [--copy | --symlink]'
    );
    process.exit(1);
  }

  const campaignDir = path.join(CAMPAIGNS_DIR, campaignName);
  if (!fs.existsSync(campaignDir)) {
    console.error(`Lỗi: Không tìm thấy chiến dịch "${campaignName}" tại ${campaignDir}`);
    console.error(`Gợi ý: Chạy "npm run new-campaign -- ${campaignName}" trước.`);
    process.exit(1);
  }

  const configPath = path.join(campaignDir, 'campaign.config.json');
  if (!fs.existsSync(configPath)) {
    console.error(`Lỗi: Thiếu file cấu hình ${configPath}`);
    process.exit(1);
  }

  const campaignConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const presets = loadPresets();
  const selectedPresets = resolveSelectedVariants(presets, variantFilterRaw, all);

  // Sync media to public/campaigns/<campaignName>/
  const publicCampaignDir = path.join(PUBLIC_DIR, 'campaigns', campaignName);
  fs.mkdirSync(publicCampaignDir, { recursive: true });

  // Scan all 4 folders: separate _4x5 / _1x1 ratio variants from canonical 9:16 bucket items
  const mediaByBucketFolder = {
    '01_hook': [],
    '02_body': [],
    '03_proof_usecase': [],
    '04_outro_cta': [],
  };
  const ratioVariantMap = new Map(); // key: "folder/baseWithoutRatio" -> { '4:5'?: relPath, '1:1'?: relPath }
  const allMedia = [];
  let reclassifiedCount = 0;

  for (const folder of FOLDERS) {
    const items = scanMediaFolder(path.join(campaignDir, folder), folder);
    for (const item of items) {
      const destPath = path.join(publicCampaignDir, folder, item.fileName);
      syncAssetToPublic(item.fullPath, destPath, useCopy);
      item.publicRelPath = path.posix.join('campaigns', campaignName, folder, item.fileName);

      const ratioMatch = item.baseName.match(/^(.*)_(4x5|1x1)$/);
      if (ratioMatch) {
        const canonicalKey = `${folder}/${ratioMatch[1]}`;
        const ratioId = ratioMatch[2] === '4x5' ? '4:5' : '1:1';
        const entry = ratioVariantMap.get(canonicalKey) ?? {};
        entry[ratioId] = item.publicRelPath;
        ratioVariantMap.set(canonicalKey, entry);
        continue;
      }

      mediaByBucketFolder[item.bucketFolder].push(item);
      allMedia.push(item);
      if (item.bucketFolder !== item.folderName) {
        reclassifiedCount += 1;
      }
    }
  }

  // Sort each bucket deterministically by filename
  for (const folder of FOLDERS) {
    mediaByBucketFolder[folder].sort((a, b) => a.fileName.localeCompare(b.fileName));
  }

  // Scan 00_brand_audio
  const brandAudio = scanBrandAudio(path.join(campaignDir, '00_brand_audio'));
  let logoPath;
  let voPath;
  let bgmPath;

  if (brandAudio.logoFile) {
    const dest = path.join(publicCampaignDir, '00_brand_audio', brandAudio.logoFile.fileName);
    syncAssetToPublic(brandAudio.logoFile.fullPath, dest, useCopy);
    logoPath = path.posix.join('campaigns', campaignName, '00_brand_audio', brandAudio.logoFile.fileName);
  }
  if (brandAudio.voFile) {
    const dest = path.join(publicCampaignDir, '00_brand_audio', brandAudio.voFile.fileName);
    syncAssetToPublic(brandAudio.voFile.fullPath, dest, useCopy);
    voPath = path.posix.join('campaigns', campaignName, '00_brand_audio', brandAudio.voFile.fileName);
  }
  if (brandAudio.bgmFile) {
    const dest = path.join(publicCampaignDir, '00_brand_audio', brandAudio.bgmFile.fileName);
    syncAssetToPublic(brandAudio.bgmFile.fullPath, dest, useCopy);
    bgmPath = path.posix.join('campaigns', campaignName, '00_brand_audio', brandAudio.bgmFile.fileName);
  }

  let captionsFallback = [];
  if (brandAudio.captionsFile) {
    const captionsData = JSON.parse(
      fs.readFileSync(brandAudio.captionsFile.fullPath, 'utf8')
    );
    if (Array.isArray(captionsData)) {
      captionsFallback = captionsData;
    }
  }

  const generatedDir = path.join(campaignDir, '.generated');
  fs.mkdirSync(generatedDir, { recursive: true });

  const durationCache = new Map();
  const modeLabel = useCopy ? 'copy' : 'symlink';

  console.log(`\n📦 Ingest chiến dịch "${campaignName}" (${modeLabel} -> public/campaigns/${campaignName}/)`);
  console.log(
    `   Buckets sau phân loại tương đối: hook=${mediaByBucketFolder['01_hook'].length}, body=${mediaByBucketFolder['02_body'].length}, proof=${mediaByBucketFolder['03_proof_usecase'].length}, cta=${mediaByBucketFolder['04_outro_cta'].length}` +
      (reclassifiedCount > 0 ? ` (${reclassifiedCount} file tự phân loại lại theo từ khóa)` : '')
  );
  if (allMedia.length === 0) {
    console.warn(
      '   [warn] Chưa có file media nào trong 4 ngăn — manifest sẽ dùng nền gradient fallback.'
    );
  }

  const summaryRows = [];

  for (const { data: preset } of selectedPresets) {
    const variantOffset = getVariantOffset(preset.variantId);
    const bucketCursors = {
      '01_hook': 0,
      '02_body': 0,
      '03_proof_usecase': 0,
      '04_outro_cta': 0,
    };

    const resolvedBeats = preset.beats.map((beat, beatIndex) => {
      const targetFolder = BEAT_TYPE_TO_FOLDER[beat.beatType] ?? '02_body';
      let chosen = null;
      let matchedBy = 'tag';

      // Priority 1: deterministic per-variant hook override on Beat 0
      if (beatIndex === 0) {
        const pinned = resolvePinnedHookMedia(preset.variantId, campaignConfig, allMedia);
        if (pinned) {
          chosen = pinned;
          matchedBy = 'variantHookMap';
        }
      }

      // Priority 2: tag matching by beat.id / beat.beatType
      if (!chosen) {
        chosen = findTagMatchedMedia(beat, allMedia);
        matchedBy = 'tag';
      }

      if (!chosen) {
        const primaryPool = mediaByBucketFolder[targetFolder] ?? [];
        if (primaryPool.length > 0) {
          const idx = (bucketCursors[targetFolder] + variantOffset) % primaryPool.length;
          chosen = primaryPool[idx];
          bucketCursors[targetFolder] += 1;
          matchedBy = chosen.bucketKeyword
            ? `bucket:${chosen.bucket}(kw=${chosen.bucketKeyword})`
            : `bucket:${chosen.bucket}`;
        } else {
          // Fallback: 02_body -> 01_hook -> 03_proof_usecase -> 04_outro_cta
          const fallbackOrder = ['02_body', '01_hook', '03_proof_usecase', '04_outro_cta'];
          for (const fbFolder of fallbackOrder) {
            const pool = mediaByBucketFolder[fbFolder] ?? [];
            if (pool.length > 0) {
              const idx = (bucketCursors[fbFolder] + variantOffset) % pool.length;
              chosen = pool[idx];
              bucketCursors[fbFolder] += 1;
              matchedBy = `fallback:${FOLDER_TO_BUCKET[fbFolder]}`;
              break;
            }
          }
        }
      }

      const overrides = resolveBeatOverride(campaignConfig.beatOverrides, beat);
      const uiOverlays = campaignConfig.uiOverlays;
      const transitionMap = uiOverlays?.defaultTransitionMap;
      const resolvedTransitionOut =
        transitionMap && transitionMap[beat.transitionOut]
          ? transitionMap[beat.transitionOut]
          : beat.transitionOut;

      const resolvedZoneConfig = {
        ...beat.zoneConfig,
        ...(uiOverlays?.disableBeatCardOverlays
          ? { showTagline: false, showCenterCard: false, showCta: false }
          : {}),
        ...(uiOverlays?.disableSubtitles ||
        (Array.isArray(uiOverlays?.disableSubtitlesOnTypes) &&
          uiOverlays.disableSubtitlesOnTypes.includes(beat.beatType))
          ? { showSubtitle: false }
          : {}),
      };

      if (!chosen) {
        return {
          ...beat,
          zoneConfig: resolvedZoneConfig,
          transitionOut: resolvedTransitionOut,
          startFromFrame: 0,
          loop: true,
          ...(overrides ? { beatOverrides: overrides } : {}),
        };
      }

      const ratioSiblings = ratioVariantMap.get(`${chosen.folderName}/${chosen.baseName}`);
      const mediaSrcByRatio = ratioSiblings
        ? { '9:16': chosen.publicRelPath, ...ratioSiblings }
        : undefined;

      const timing = computeVideoTiming(
        chosen,
        beat.durationFrames,
        preset.fps,
        variantOffset,
        durationCache
      );

      summaryRows.push({
        variant: preset.variantId,
        beat: beat.id,
        file: `${chosen.folderName}/${chosen.fileName}`,
        by: matchedBy,
        mode:
          chosen.mediaType === 'image'
            ? 'image'
            : timing.loop
              ? `loop(${timing.mediaDurationSec ?? '?'}s)`
              : `start:${timing.startFromFrame}`,
      });

      return {
        ...beat,
        zoneConfig: resolvedZoneConfig,
        transitionOut: resolvedTransitionOut,
        mediaSrc: chosen.publicRelPath,
        ...(mediaSrcByRatio ? { mediaSrcByRatio } : {}),
        mediaType: chosen.mediaType,
        ...(timing.mediaDurationSec !== undefined
          ? { mediaDurationSec: timing.mediaDurationSec }
          : {}),
        startFromFrame: timing.startFromFrame,
        loop: timing.loop,
        ...(overrides ? { beatOverrides: overrides } : {}),
      };
    });

    const { subtitles, mode: subMode } = resolveSubtitlesForVariant(
      campaignConfig,
      captionsFallback,
      preset
    );

    const manifest = {
      ...preset,
      beats: resolvedBeats,
      ...(voPath ? { voPath } : {}),
      ...(bgmPath ? { bgmPath } : {}),
      ...(logoPath ? { logoPath } : {}),
      brandName: campaignConfig.brandName || 'Brand',
      brandColor: campaignConfig.brandColor || preset.jellyTheme.primary,
      ...(campaignConfig.tagline ? { tagline: campaignConfig.tagline } : {}),
      ...(campaignConfig.ctaText ? { ctaText: campaignConfig.ctaText } : {}),
      ...(campaignConfig.uiOverlays ? { uiOverlays: campaignConfig.uiOverlays } : {}),
      subtitles,
    };

    const outPath = path.join(generatedDir, `${preset.variantId}.json`);
    fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    console.log(
      `   [${preset.variantId}] offset=${variantOffset} | ${preset.beats.length} beats | ${preset.durationInFrames}f (${(preset.durationInFrames / preset.fps).toFixed(0)}s) | subs=${subtitles.length} (${subMode})`
    );
  }

  console.log(
    `\n✅ Đã xuất ${selectedPresets.length} manifest vào campaigns/${campaignName}/.generated/`
  );
  if (summaryRows.length > 0) {
    const maxPreview = 24;
    console.log('\nMẫu mapping beat -> media:');
    for (const row of summaryRows.slice(0, maxPreview)) {
      console.log(
        `  [${row.variant}] ${row.beat.padEnd(22)} -> ${row.file.padEnd(36)} (${row.by}, ${row.mode})`
      );
    }
    if (summaryRows.length > maxPreview) {
      console.log(`  ... và ${summaryRows.length - maxPreview} beat khác.`);
    }
  }
  console.log('');
}

try {
  main();
} catch (err) {
  console.error(`\n❌ Ingest thất bại: ${err.message}`);
  process.exit(1);
}
