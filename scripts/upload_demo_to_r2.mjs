#!/usr/bin/env node
/**
 * Uploads the 8 original Kingfoodmart MP4 videos, 8 f68 JPEG posters, and brand logo
 * to Cloudflare R2 bucket `agent-image-storage` via the pre-authenticated Wrangler CLI (--remote).
 * Runs a single warmup upload first to avoid OAuth refresh-token races, then uploads in parallel
 * with retries, and finally verifies every public R2 URL with HTTP HEAD.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const WRANGLER_BIN =
  '/Users/macbookpro/PROJECTS/auto-video-engine/node_modules/.bin/wrangler';
const BUCKET = 'agent-image-storage';
const MANIFEST_PATH = path.join(
  ROOT,
  'public',
  'demo',
  'kingfoodmart',
  'media-manifest.json'
);

const CACHE_CONTROL = 'public, max-age=31536000, immutable';
const CONCURRENCY = 4;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function uploadOnce({ r2Key, localFile, contentType }) {
  return new Promise((resolve, reject) => {
    const args = [
      'r2',
      'object',
      'put',
      `${BUCKET}/${r2Key}`,
      '--file',
      localFile,
      '--content-type',
      contentType,
      '--cache-control',
      CACHE_CONTROL,
      '--remote',
    ];
    const child = spawn(WRANGLER_BIN, args, {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d.toString()));
    child.stderr.on('data', (d) => (stderr += d.toString()));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Exit ${code} for ${r2Key}: ${(stderr || stdout).trim().slice(0, 300)}`));
      }
    });
  });
}

async function uploadWithRetry(job, maxAttempts = 3) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await uploadOnce(job);
      console.log(`[UPLOADED] ${job.label} -> ${job.r2Url}`);
      return job;
    } catch (err) {
      if (attempt === maxAttempts) throw err;
      console.warn(`[RETRY ${attempt}/${maxAttempts}] ${job.label}: ${err.message}`);
      await sleep(1200 * attempt);
    }
  }
}

async function runPool(items, worker, limit) {
  const results = [];
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current]);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => next())
  );
  return results;
}

async function verifyHead(job) {
  const res = await fetch(job.r2Url, { method: 'HEAD' });
  const ct = res.headers.get('content-type') || '';
  const cl = res.headers.get('content-length') || '';
  if (!res.ok) {
    throw new Error(`HEAD ${job.r2Url} returned HTTP ${res.status}`);
  }
  console.log(`[VERIFIED HTTP ${res.status}] ${job.label} | ${ct} | ${cl} bytes`);
  return { label: job.label, url: job.r2Url, status: res.status, contentType: ct, contentLength: Number(cl) };
}

async function main() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error(
      `Missing ${MANIFEST_PATH}. Run node scripts/prepare_demo_media.mjs first.`
    );
  }
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

  const jobs = [];
  for (const [id, meta] of Object.entries(manifest.videos)) {
    jobs.push({
      label: `video:${id}`,
      r2Key: meta.r2Key,
      localFile: path.join(ROOT, meta.localSource),
      contentType: 'video/mp4',
      r2Url: meta.r2Url,
    });
  }
  for (const [id, meta] of Object.entries(manifest.posters)) {
    jobs.push({
      label: `poster:${id}`,
      r2Key: meta.r2Key,
      localFile: path.join(ROOT, meta.localPath),
      contentType: meta.localPath.endsWith('.jpg') ? 'image/jpeg' : 'image/webp',
      r2Url: meta.r2Url,
    });
  }
  for (const [id, meta] of Object.entries(manifest.assets || {})) {
    jobs.push({
      label: `asset:${id}`,
      r2Key: meta.r2Key,
      localFile: path.join(ROOT, meta.localPath),
      contentType: meta.localPath.endsWith('.png') ? 'image/png' : 'image/webp',
      r2Url: meta.r2Url,
    });
  }

  console.log(`Uploading ${jobs.length} files to R2 bucket "${BUCKET}"...`);
  if (jobs.length > 0) {
    // Warm up single upload first so Wrangler OAuth token is fresh
    await uploadWithRetry(jobs[0]);
    await runPool(jobs.slice(1), uploadWithRetry, CONCURRENCY);
  }

  console.log('\nVerifying public R2 URLs via HTTP HEAD...');
  const verified = await runPool(jobs, verifyHead, 6);
  console.log(`\nALL ${verified.length} R2 OBJECTS UPLOADED & VERIFIED (HTTP 200).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
