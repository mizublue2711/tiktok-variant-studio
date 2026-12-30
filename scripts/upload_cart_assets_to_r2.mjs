#!/usr/bin/env node
/**
 * Uploads the clean 96-frame RGBA cart_sequence/*.webp, manifest.json,
 * and 1080x1920 assets/hook05_store_bg.webp to Cloudflare R2 bucket
 * `agent-image-storage` under `kingfoodmart-demo/` using the pre-authenticated
 * Wrangler CLI binary with --remote.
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
const R2_PUBLIC_BASE = 'https://pub-b61e4ba5294d47b594f0d427db0aa7b5.r2.dev';
const CACHE_CONTROL = 'public, max-age=31536000, immutable';
const CONCURRENCY = 6;

const DEMO_DIR = path.join(ROOT, 'public', 'demo', 'kingfoodmart');
const SEQ_DIR = path.join(DEMO_DIR, 'cart_sequence');
const BG_PATH = path.join(DEMO_DIR, 'assets', 'hook05_store_bg.webp');

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function uploadOnce(job) {
  return new Promise((resolve, reject) => {
    const args = [
      'r2',
      'object',
      'put',
      `${BUCKET}/${job.r2Key}`,
      '--file',
      job.localFile,
      '--content-type',
      job.contentType,
      '--cache-control',
      job.cacheControl || CACHE_CONTROL,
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
      if (code === 0) resolve();
      else reject(new Error(`Exit ${code} for ${job.r2Key}: ${(stderr || stdout).trim().slice(0, 300)}`));
    });
  });
}

async function uploadWithRetry(job, maxAttempts = 3) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await uploadOnce(job);
      return job;
    } catch (err) {
      if (attempt === maxAttempts) throw err;
      console.warn(`[RETRY ${attempt}/${maxAttempts}] ${job.r2Key}: ${err.message}`);
      await sleep(1000 * attempt);
    }
  }
}

async function runPool(items, worker, limit) {
  const results = [];
  let idx = 0;
  let done = 0;
  async function next() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current]);
      done += 1;
      if (done % 16 === 0 || done === items.length) {
        console.log(`    Uploaded ${done}/${items.length}`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
  return results;
}

async function verifyHead(job) {
  const url = `${R2_PUBLIC_BASE}/${job.r2Key}`;
  const res = await fetch(url, { method: 'HEAD' });
  if (!res.ok) {
    throw new Error(`HEAD ${url} returned HTTP ${res.status}`);
  }
  return { r2Key: job.r2Key, status: res.status, contentType: res.headers.get('content-type') || '' };
}

async function main() {
  const jobs = [
    {
      r2Key: 'kingfoodmart-demo/assets/hook05_store_bg.webp',
      localFile: BG_PATH,
      contentType: 'image/webp',
    },
    {
      r2Key: 'kingfoodmart-demo/assets/hook05_store_bg_tall.webp',
      localFile: path.join(DEMO_DIR, 'assets', 'hook05_store_bg_tall.webp'),
      contentType: 'image/webp',
    },
    {
      r2Key: 'kingfoodmart-demo/cart_sequence/manifest.json',
      localFile: path.join(SEQ_DIR, 'manifest.json'),
      contentType: 'application/json',
      cacheControl: 'public, max-age=300',
    },
  ];

  const frames = fs
    .readdirSync(SEQ_DIR)
    .filter((f) => /^frame_\d{3}\.webp$/.test(f))
    .sort();

  for (const fname of frames) {
    jobs.push({
      r2Key: `kingfoodmart-demo/cart_sequence/${fname}`,
      localFile: path.join(SEQ_DIR, fname),
      contentType: 'image/webp',
    });
  }

  console.log(`Uploading ${jobs.length} clean cart/bg assets to R2 (${BUCKET})...`);
  // Warm up single upload first to prevent OAuth token refresh races
  await uploadWithRetry(jobs[0]);
  console.log(`    Warmup OK: ${jobs[0].r2Key}`);
  await runPool(jobs.slice(1), uploadWithRetry, CONCURRENCY);

  console.log('\nVerifying sample R2 URLs via HTTP HEAD...');
  const sampleChecks = [jobs[0], jobs[1], jobs[2], jobs[Math.floor(jobs.length / 2)], jobs[jobs.length - 1]];
  const verified = await Promise.all(sampleChecks.map(verifyHead));
  for (const v of verified) {
    console.log(`[HTTP ${v.status}] ${v.r2Key} (${v.contentType})`);
  }
  console.log(`\nALL ${jobs.length} OBJECTS SYNCED TO R2.`);
}

main().catch((err) => {
  console.error('R2 sync failed:', err);
  process.exit(1);
});
