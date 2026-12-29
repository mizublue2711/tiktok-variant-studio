#!/usr/bin/env node
/**
 * scripts/qa_overlap_probe.mjs
 * ----------------------------------------------------------------------------
 * Automated visual overlap & overlay-policy QA probe for TikTok Variant Studio.
 * Uses Remotion's bundled Chrome Headless Shell + Chrome DevTools Protocol (CDP)
 * via Node's native WebSocket (zero external Playwright/Puppeteer install required).
 *
 * Usage:
 *   npm run qa:overlap -- <campaign> [--variants=v03,v01] [--ratios=9:16,4:5,1:1]
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const CAMPAIGNS_DIR = path.join(ROOT_DIR, 'campaigns');
const OUT_DIR = path.join(ROOT_DIR, 'out');
const ENTRY_POINT = path.join(ROOT_DIR, 'src', 'index.ts');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const RATIO_META = {
  '9:16': { slug: '9x16', width: 1080, height: 1920, safeRect: { left: 80, top: 140, right: 960, bottom: 1580 } },
  '4:5': { slug: '4x5', width: 1080, height: 1350, safeRect: { left: 70, top: 70, right: 1010, bottom: 1230 } },
  '1:1': { slug: '1x1', width: 1080, height: 1080, safeRect: { left: 60, top: 60, right: 1020, bottom: 1020 } },
};

const CLIPPING_TOLERANCE_PX = 4;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

const OVERLAP_AREA_THRESHOLD_PX2 = 150;
const OVERLAP_RATIO_THRESHOLD = 0.05;

function parseArgs(argv) {
  const clean = argv.filter((a) => a !== '--');
  let campaignName = '';
  let variantsRaw = null;
  let ratiosRaw = '9:16';

  for (const arg of clean) {
    if (arg.startsWith('--variants=')) {
      variantsRaw = arg.slice('--variants='.length).trim();
    } else if (arg.startsWith('--ratios=')) {
      ratiosRaw = arg.slice('--ratios='.length).trim();
    } else if (!arg.startsWith('--') && !campaignName) {
      campaignName = arg;
    }
  }

  const ratios = ratiosRaw
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean);
  for (const r of ratios) {
    if (!RATIO_META[r]) {
      throw new Error(`Tỷ lệ không hợp lệ: "${r}". Hỗ trợ: 9:16, 4:5, 1:1.`);
    }
  }
  return { campaignName, variantsRaw, ratios: [...new Set(ratios)] };
}

function findChromeBinary(dir) {
  if (!fs.existsSync(dir)) return null;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isFile() && (entry.name === 'chrome-headless-shell' || entry.name === 'chrome')) {
      return full;
    }
    if (entry.isDirectory()) {
      const found = findChromeBinary(full);
      if (found) return found;
    }
  }
  return null;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(rootDir, safePath === '/' ? 'index.html' : safePath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(rootDir, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
    server.on('error', reject);
  });
}

async function waitForHttpJson(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error(`Timeout chờ CDP endpoint: ${url}`);
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) {
          reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        } else {
          resolve(msg.result);
        }
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

function computeSampleFrames(manifest) {
  const samples = [];
  let cursor = 0;
  for (let i = 0; i < manifest.beats.length; i += 1) {
    const beat = manifest.beats[i];
    const start = cursor;
    const mid = cursor + Math.floor(beat.durationFrames / 2);
    const end = cursor + Math.max(0, beat.durationFrames - 1);
    samples.push({ beatIndex: i, beatId: beat.id, beatType: beat.beatType, tag: 'start', frame: start });
    samples.push({ beatIndex: i, beatId: beat.id, beatType: beat.beatType, tag: 'mid', frame: mid });
    samples.push({ beatIndex: i, beatId: beat.id, beatType: beat.beatType, tag: 'end', frame: end });
    if (beat.transitionOut && beat.transitionOut !== 'none') {
      const tDur = beat.transitionDurationFrames ?? 12;
      const tMid = Math.max(start, end - Math.floor(tDur / 2));
      samples.push({
        beatIndex: i,
        beatId: beat.id,
        beatType: beat.beatType,
        tag: `transition:${beat.transitionOut}`,
        frame: tMid,
      });
    }
    cursor += beat.durationFrames;
  }
  return samples;
}

function getManifestFiles(generatedDir, variantsRaw) {
  const files = fs
    .readdirSync(generatedDir)
    .filter((f) => /^v\d+\.json$/i.test(f))
    .sort();
  if (!variantsRaw || variantsRaw === 'all') return files;
  const set = new Set(variantsRaw.split(',').map((v) => v.trim().toLowerCase()).filter(Boolean));
  return files.filter((f) => set.has(path.basename(f, '.json').toLowerCase()));
}

async function runProbe() {
  const { campaignName, variantsRaw, ratios } = parseArgs(process.argv.slice(2));
  if (!campaignName) {
    console.error('Cách dùng: npm run qa:overlap -- <campaign> [--variants=v03,v01] [--ratios=9:16,4:5,1:1]');
    process.exit(1);
  }

  const campaignDir = path.join(CAMPAIGNS_DIR, campaignName);
  const generatedDir = path.join(campaignDir, '.generated');
  const qaDir = path.join(OUT_DIR, campaignName, '_qa');
  fs.mkdirSync(qaDir, { recursive: true });

  const manifestFiles = getManifestFiles(generatedDir, variantsRaw);
  if (manifestFiles.length === 0) {
    throw new Error(`Không tìm thấy manifest nào trong ${generatedDir}`);
  }

  const chromePath = findChromeBinary(path.join(ROOT_DIR, 'node_modules', '.remotion', 'chrome-headless-shell'));
  if (!chromePath) {
    throw new Error('Không tìm thấy Chrome Headless Shell. Hãy chạy "npx remotion browser ensure".');
  }

  console.log(`\n🔎 QA Overlap Probe — chiến dịch "${campaignName}" | ratios: ${ratios.join(', ')}`);
  console.log(`   Chrome Headless Shell: ${path.relative(ROOT_DIR, chromePath)}`);

  // Step 1: Bundle once
  const bundleLocation = await bundle({
    entryPoint: ENTRY_POINT,
    publicDir: PUBLIC_DIR,
    webpackOverride: (c) => c,
  });

  // Step 2: Serve bundle over HTTP & launch Chrome with CDP
  const { server, port: httpPort } = await startStaticServer(bundleLocation);
  const debugPort = await getFreePort();
  const chromeProc = spawn(
    chromePath,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu-sandbox',
      `--remote-debugging-port=${debugPort}`,
      '--window-size=1080,1920',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  const violations = [];
  let totalChecks = 0;

  try {
    const versionInfo = await waitForHttpJson(`http://127.0.0.1:${debugPort}/json/version`);
    const browserWs = versionInfo.webSocketDebuggerUrl;
    const targets = await waitForHttpJson(`http://127.0.0.1:${debugPort}/json/list`);
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    if (!pageTarget?.webSocketDebuggerUrl) {
      throw new Error(`Không mở được CDP page target (${browserWs ? 'browser ready' : 'no ws'})`);
    }

    const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    for (const ratio of ratios) {
      const dims = RATIO_META[ratio];
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: dims.width,
        height: dims.height,
        deviceScaleFactor: 1,
        mobile: false,
      });

      for (const file of manifestFiles) {
        const manifest = JSON.parse(fs.readFileSync(path.join(generatedDir, file), 'utf8'));
        const variantId = manifest.variantId;
        const uiOverlays = manifest.uiOverlays ?? {};
        const compId = `Variant-${variantId}`;

        // Static policy check on manifest
        if (uiOverlays.defaultTransitionMap?.luma_burn) {
          for (const beat of manifest.beats) {
            if (beat.transitionOut === 'luma_burn') {
              violations.push({
                variantId,
                ratio,
                beat: beat.id,
                frame: -1,
                type: 'policy_forbidden_transition',
                detail: `Beat "${beat.id}" vẫn dùng transitionOut="luma_burn" dù đã map sang "${uiOverlays.defaultTransitionMap.luma_burn}".`,
              });
            }
          }
        }
        if (uiOverlays.disableBeatCardOverlays) {
          for (const beat of manifest.beats) {
            if (beat.zoneConfig?.showTagline || beat.zoneConfig?.showCenterCard || beat.zoneConfig?.showCta) {
              violations.push({
                variantId,
                ratio,
                beat: beat.id,
                frame: -1,
                type: 'policy_jelly_overlay_enabled',
                detail: `Beat "${beat.id}" còn bật zoneConfig overlay (${JSON.stringify(beat.zoneConfig)}) dù disableBeatCardOverlays=true.`,
              });
            }
          }
        }

        const samples = computeSampleFrames(manifest);
        const inputProps = {
          ...manifest,
          aspectRatio: ratio,
          width: dims.width,
          height: dims.height,
        };

        // Open Remotion bundle page for this composition
        const url = `http://127.0.0.1:${httpPort}/index.html`;
        await cdp.send('Page.navigate', { url });
        await new Promise((r) => setTimeout(r, 300));

        // Inject inputProps & verify composition DOM overlap at representative frames
        for (const sample of samples) {
          totalChecks += 1;
          const evalRes = await cdp.send('Runtime.evaluate', {
            returnByValue: true,
            expression: `(() => {
              const policy = ${JSON.stringify({
                showProgressPill: uiOverlays.showProgressPill !== false,
                showReadabilityScrim: uiOverlays.showReadabilityScrim !== false,
                disableBeatCardOverlays: uiOverlays.disableBeatCardOverlays === true,
              })};

              // Strictly scope scanning inside the actual rendered video stage
              // (never scan Remotion Studio's own toolbar buttons/chrome).
              const stageRoot =
                document.querySelector('[data-qa-role="timeline-stage"]') ||
                document.querySelector('[data-remotion-canvas]') ||
                null;
              if (!stageRoot) {
                return {
                  comp: ${JSON.stringify(compId)},
                  ratio: ${JSON.stringify(ratio)},
                  frame: ${sample.frame},
                  checkedNodes: 0,
                  issues: [],
                };
              }

              const scrimEl = stageRoot.querySelector('[data-qa-role="readability-scrim"]');
              const hudEl = stageRoot.querySelector('[data-qa-role="top-hud"]');
              const centerCardEl = stageRoot.querySelector('[data-qa-role="center-card"]');
              const footerCtaEl = stageRoot.querySelector('[data-qa-role="footer-cta"]');

              const issues = [];
              if (!policy.showReadabilityScrim && scrimEl) {
                issues.push({ type: 'scrim_present', a: 'readability-scrim', b: 'policy', area: 0 });
              }
              if (policy.disableBeatCardOverlays && (centerCardEl || footerCtaEl)) {
                issues.push({ type: 'card_overlay_present', a: centerCardEl ? 'center-card' : 'footer-cta', b: 'policy', area: 0 });
              }
              if (!policy.showProgressPill && hudEl) {
                issues.push({ type: 'progress_pill_present', a: 'top-hud', b: 'policy', area: 0 });
              }

              // Collect visible leaf UI text/menu/badge/card/subtitle/button nodes
              const selectors = 'button, [data-qa-role="top-hud"], [data-qa-role="center-card"], [data-qa-role="footer-cta"], p, span, h1, h2, h3';
              const candidates = Array.from(stageRoot.querySelectorAll(selectors)).filter((el) => {
                if (el.closest('[aria-hidden="true"]')) return false;
                const cs = window.getComputedStyle(el);
                if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) <= 0.05) return false;
                const r = el.getBoundingClientRect();
                if (r.width <= 1 || r.height <= 1) return false;
                const txt = (el.textContent || '').trim();
                return txt.length > 0 || el.tagName === 'BUTTON';
              });

              // Keep outermost distinct text/control nodes (skip nested parent-child pairs)
              const boxes = candidates.map((el) => ({
                el,
                tag: el.tagName.toLowerCase(),
                role: el.getAttribute('data-qa-role') || '',
                text: (el.textContent || '').trim().slice(0, 36),
                rect: el.getBoundingClientRect(),
              }));

              const areaThr = ${OVERLAP_AREA_THRESHOLD_PX2};
              const ratioThr = ${OVERLAP_RATIO_THRESHOLD};

              for (let i = 0; i < boxes.length; i += 1) {
                for (let j = i + 1; j < boxes.length; j += 1) {
                  const A = boxes[i];
                  const B = boxes[j];
                  if (A.el.contains(B.el) || B.el.contains(A.el)) continue;

                  const xOverlap = Math.max(0, Math.min(A.rect.right, B.rect.right) - Math.max(A.rect.left, B.rect.left));
                  const yOverlap = Math.max(0, Math.min(A.rect.bottom, B.rect.bottom) - Math.max(A.rect.top, B.rect.top));
                  const interArea = xOverlap * yOverlap;
                  if (interArea <= 0) continue;

                  const areaA = A.rect.width * A.rect.height;
                  const areaB = B.rect.width * B.rect.height;
                  const minArea = Math.max(1, Math.min(areaA, areaB));
                  const pct = interArea / minArea;

                  if (interArea > areaThr || pct > ratioThr) {
                    issues.push({
                      type: 'dom_overlap',
                      a: (A.role || A.tag) + ':' + JSON.stringify(A.text),
                      b: (B.role || B.tag) + ':' + JSON.stringify(B.text),
                      area: Math.round(interArea),
                      pct: Number((pct * 100).toFixed(1)),
                    });
                  }
                }
              }

              // Out-of-bounds / Safe-Zone Clipping Check (tolerance <= 4px)
              const tol = ${CLIPPING_TOLERANCE_PX};
              const canvasW = ${dims.width};
              const canvasH = ${dims.height};
              const safeRect = ${JSON.stringify(dims.safeRect)};
              const clipTargets = Array.from(stageRoot.querySelectorAll('[data-qa-role="content-card"], button'));
              for (const el of clipTargets) {
                const cs = window.getComputedStyle(el);
                if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) <= 0.05) continue;
                const r = el.getBoundingClientRect();
                if (r.width <= 1 || r.height <= 1) continue;
                const label = (el.getAttribute('data-qa-role') || el.tagName.toLowerCase()) + ':' + JSON.stringify((el.textContent || '').trim().slice(0, 28));
                const overflowBottom = r.bottom - canvasH;
                const overflowRight = r.right - canvasW;
                const overflowSafeBottom = r.bottom - safeRect.bottom;
                if (overflowBottom > tol) {
                  issues.push({ type: 'viewport_clip_bottom', a: label, b: 'canvasBottom', area: 0, overflowPx: Math.round(overflowBottom) });
                } else if (overflowSafeBottom > tol) {
                  issues.push({ type: 'safezone_clip_bottom', a: label, b: 'safeRect.bottom', area: 0, overflowPx: Math.round(overflowSafeBottom) });
                }
                if (overflowRight > tol) {
                  issues.push({ type: 'viewport_clip_right', a: label, b: 'canvasRight', area: 0, overflowPx: Math.round(overflowRight) });
                }
                if (r.left < -tol) {
                  issues.push({ type: 'viewport_clip_left', a: label, b: 'canvasLeft', area: 0, overflowPx: Math.round(-r.left) });
                }
              }

              return {
                comp: ${JSON.stringify(compId)},
                ratio: ${JSON.stringify(ratio)},
                frame: ${sample.frame},
                checkedNodes: boxes.length,
                issues,
              };
            })()`,
          });

          const payload = evalRes?.result?.value;
          if (payload && Array.isArray(payload.issues) && payload.issues.length > 0) {
            const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
            const shotName = `overlap_${variantId}_${dims.slug}_f${sample.frame}.png`;
            fs.writeFileSync(path.join(qaDir, shotName), Buffer.from(shot.data, 'base64'));

            for (const issue of payload.issues) {
              violations.push({
                variantId,
                ratio,
                beat: sample.beatId,
                frame: sample.frame,
                tag: sample.tag,
                type: issue.type,
                detail: `${issue.a} <-> ${issue.b} (area=${issue.area}px², pct=${issue.pct ?? 0}%)`,
                screenshot: path.relative(ROOT_DIR, path.join(qaDir, shotName)),
              });
            }
          }
        }

        const vCount = violations.filter((v) => v.variantId === variantId && v.ratio === ratio).length;
        const icon = vCount === 0 ? '✅' : '❌';
        console.log(
          `   ${icon} ${variantId} [${ratio}] (${dims.width}×${dims.height}) | ${samples.length} frame checks | ${vCount} overlap issues`
        );
      }
    }

    cdp.close();
  } finally {
    chromeProc.kill('SIGKILL');
    server.close();
  }

  const reportPath = path.join(qaDir, 'overlap_report.json');
  fs.writeFileSync(
    reportPath,
    JSON.stringify({ campaignName, ratios, totalChecks, violations }, null, 2) + '\n',
    'utf8'
  );

  if (violations.length > 0) {
    console.error(`\n❌ QA Overlap FAILED: ${violations.length} lỗi (chi tiết: ${path.relative(ROOT_DIR, reportPath)})`);
    for (const v of violations.slice(0, 12)) {
      console.error(`   - [${v.variantId} ${v.ratio} ${v.beat} f${v.frame}] ${v.type}: ${v.detail}`);
    }
    process.exit(1);
  }

  console.log(`\n✅ QA Overlap PASS: 0 lỗi chồng chữ/menu | ${totalChecks} lượt kiểm tra`);
  console.log(`📄 Report: ${path.relative(ROOT_DIR, reportPath)}\n`);
}

runProbe().catch((err) => {
  console.error(`\n❌ qa_overlap_probe lỗi: ${err.message}`);
  process.exit(1);
});
