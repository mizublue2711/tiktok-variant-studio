#!/usr/bin/env node
/**
 * Headless Chromium Verification Script for Kingfoodmart Campaign Engine Demo
 * - Uses bundled Remotion chrome-headless-shell + native Node 24 WebSocket CDP
 * - Audits Desktop (1440x900) and Mobile (390x844):
 *   1. Zero horizontal overflow (scrollWidth <= innerWidth)
 *   2. Zero stuck opacity: 0 sections
 *   3. Fonts loaded & Vietnamese copy intact
 *   4. Interactive clicks across 9:16 / 4:5 / 1:1, TikTok UI overlay,
 *      all 6 variants (v01, v03, v05, v06, v08, v11), Hook Playground inputs,
 *      and TimelineProgressPill beats with 0 console/page errors
 * - Saves PNG screenshots for visual inspection
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDemoServer } from './serve_demo.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const SCREENSHOT_DIR =
  process.env.SCREENSHOT_DIR ||
  path.join(ROOT, 'out', 'kingfoodmart_dai_tiec', '_qa', 'demo_screenshots');

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function findChromeBinary() {
  const remotionDir = path.join(ROOT, 'node_modules', '.remotion', 'chrome-headless-shell');
  if (fs.existsSync(remotionDir)) {
    const stack = [remotionDir];
    while (stack.length > 0) {
      const cur = stack.pop();
      for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
        const full = path.join(cur, entry.name);
        if (entry.isDirectory()) {
          stack.push(full);
        } else if (entry.name === 'chrome-headless-shell') {
          return full;
        }
      }
    }
  }
  const fallbacks = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  ];
  for (const bin of fallbacks) {
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        const handlers = this.listeners.get(msg.method) || [];
        for (const h of handlers) h(msg.params);
      }
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          'Runtime evaluate error'
      );
    }
    return res.result?.value;
  }

  async screenshot(filePath) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
  }

  close() {
    try {
      this.ws.close();
    } catch {}
  }
}

async function launchBrowser() {
  const chromeBin = findChromeBinary();
  if (!chromeBin) {
    throw new Error('Could not find chrome-headless-shell or Chrome binary.');
  }
  const port = 9300 + Math.floor(Math.random() * 400);
  const proc = spawn(
    chromeBin,
    [
      '--headless',
      `--remote-debugging-port=${port}`,
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--mute-audio',
      'about:blank',
    ],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }
  );

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('CDP startup timeout')), 12000);
    proc.stderr.on('data', (chunk) => {
      if (chunk.toString().includes('DevTools listening on')) {
        clearTimeout(timer);
        resolve();
      }
    });
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Browser exited early (${code})`));
    });
  });

  const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
  let pageTarget = targets.find((t) => t.type === 'page');
  if (!pageTarget) {
    pageTarget = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`).then((r) => r.json());
  }

  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();
  await client.send('Page.enable');
  await client.send('Runtime.enable');

  return {
    client,
    close: () => {
      client.close();
      if (!proc.killed) proc.kill('SIGTERM');
    },
  };
}

async function auditViewport(client, url, vp) {
  const consoleErrors = [];
  const pageErrors = [];

  client.listeners.clear();
  client.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') {
      const txt = (p.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
      consoleErrors.push(txt || 'console.error');
    }
  });
  client.on('Runtime.exceptionThrown', (p) => {
    pageErrors.push(
      p.exceptionDetails?.exception?.description ||
        p.exceptionDetails?.text ||
        'Uncaught exception'
    );
  });

  await client.send('Emulation.setDeviceMetricsOverride', {
    width: vp.width,
    height: vp.height,
    deviceScaleFactor: vp.mobile ? 2 : 1,
    mobile: vp.mobile,
  });

  await client.send('Page.navigate', { url });
  await sleep(1800);
  await client.evaluate(`document.fonts ? document.fonts.ready : Promise.resolve()`);
  await sleep(600);

  // Screenshot 1: Hero
  await client.evaluate(`window.scrollTo(0, 0)`);
  await sleep(400);
  await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-01-hero.png`));

  // Check fonts & overflow & opacity across all sections
  const baseMetrics = await client.evaluate(`(() => {
    const sections = Array.from(document.querySelectorAll('section[id]')).map((s) => ({
      id: s.id,
      opacity: parseFloat(getComputedStyle(s).opacity || '1'),
      height: Math.round(s.getBoundingClientRect().height),
    }));
    const fonts = Array.from(document.fonts || []).map((f) => ({
      family: f.family.replace(/['"]/g, ''),
      status: f.status,
    }));
    const loadedFamilies = [...new Set(fonts.filter((f) => f.status === 'loaded').map((f) => f.family))];
    const h1Text = document.querySelector('h1')?.textContent?.trim() || '';
    const hasVietDiacritics = /[ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/i.test(h1Text);
    const bodyText = document.body.innerText || '';
    const rawHtml = document.documentElement.innerHTML || '';
    const forbiddenStrings = ['8 video', '6 BẢN DEMO', 'KINGFOODmart'];
    const foundForbidden = forbiddenStrings.filter(
      (s) => bodyText.includes(s) || rawHtml.includes(s)
    );
    const requiredStrings = [
      'KINGFOODMART',
      'LIVE PREVIEW · 3S HOOK',
      'Trình chiếu 6 bản tiêu biểu',
      'tách lớp âm thanh',
      'trạm tăng tốc độc lập',
    ];
    const missingRequired = requiredStrings.filter(
      (s) => !bodyText.includes(s) && !rawHtml.includes(s)
    );

    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      sections,
      loadedFamilies,
      hasVietDiacritics,
      foundForbidden,
      missingRequired,
    };
  })()`);

  // Scroll to Playground & exercise ALL interactive states
  await client.evaluate(`document.getElementById('playground').scrollIntoView({ behavior: 'instant', block: 'start' })`);
  await sleep(1000);

  // Test ratio switching 9:16 -> 4:5 -> 1:1 -> 9:16
  const ratioChecks = [];
  for (const ratio of ['4:5', '1:1', '9:16']) {
    const res = await client.evaluate(`(async () => {
      const btn = document.querySelector('.ratio-tab[data-ratio="${ratio}"]');
      btn.click();
      await new Promise((r) => setTimeout(r, 450));
      const vpEl = document.getElementById('video-viewport');
      const vEl = document.getElementById('demo-video');
      return {
        ratio: "${ratio}",
        viewportAttr: vpEl.dataset.ratio,
        src: vEl.getAttribute('src'),
        rectWidth: Math.round(vpEl.getBoundingClientRect().width),
        rectHeight: Math.round(vpEl.getBoundingClientRect().height),
      };
    })()`);
    ratioChecks.push(res);

    if (!vp.mobile && ratio === '4:5') {
      await sleep(500);
      await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-03-playground-4x5.png`));
    }
  }

  // Test TikTok UI overlay ON + verify visibility
  const tiktokOnState = await client.evaluate(`(async () => {
    const toggle = document.getElementById('tiktok-toggle');
    toggle.click();
    await new Promise((r) => setTimeout(r, 350));
    const overlay = document.getElementById('tiktok-overlay');
    return {
      pressed: toggle.getAttribute('aria-pressed'),
      visibleClass: overlay.classList.contains('is-visible'),
      opacity: parseFloat(getComputedStyle(overlay).opacity || '0'),
    };
  })()`);

  // Wait briefly for video frame/poster paint, then capture Playground + TikTok UI screenshot
  await client.evaluate(`(() => {
    const tb = document.querySelector('.ratio-toolbar');
    if (tb) {
      const top = tb.getBoundingClientRect().top + window.scrollY - 72;
      window.scrollTo({ top, behavior: 'instant' });
    }
  })()`);
  await sleep(900);
  await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-02-playground-tiktok.png`));

  // Toggle TikTok UI OFF
  const tiktokOffState = await client.evaluate(`(async () => {
    const toggle = document.getElementById('tiktok-toggle');
    toggle.click();
    await new Promise((r) => setTimeout(r, 250));
    return { pressed: toggle.getAttribute('aria-pressed') };
  })()`);

  // Test switching across ALL 6 variants (v01, v03, v05, v06, v08, v11)
  const variantChecks = [];
  for (const vId of ['v01', 'v05', 'v06', 'v08', 'v11', 'v03']) {
    const res = await client.evaluate(`(async () => {
      const row = document.querySelector('.variant-row[data-variant-id="${vId}"]');
      row.click();
      await new Promise((r) => setTimeout(r, 450));
      const vEl = document.getElementById('demo-video');
      const chip = document.getElementById('active-video-chip').textContent;
      const beats = document.querySelectorAll('#timeline-progress-pill .timeline-pill__beat').length;
      return {
        vId: "${vId}",
        active: row.classList.contains('is-active'),
        src: vEl.getAttribute('src'),
        chip,
        beats,
      };
    })()`);
    variantChecks.push(res);
  }

  // Test the 3 Supermarket Quick-Select Hook preset buttons + Copy Hook Config button
  const hookPresetChecks = [];
  for (const preset of [
    { id: 'price-shock', vId: 'v01', eyebrow: 'ĐI CHỢ TIỆC CUỐI NĂM', offer: 'TỪ 9.9K' },
    { id: 'gift-tet', vId: 'v06', eyebrow: 'TRÁI CÂY & QUÀ TẾT', offer: 'DEAL HỜI' },
    { id: 'combo-save', vId: 'v03', eyebrow: 'MÂM TIỆC 5 NGƯỜI', offer: 'GIẢM 50%' },
  ]) {
    const res = await client.evaluate(`(async () => {
      const btn = document.querySelector('.kfm-preset-btn[data-preset-id="${preset.id}"]');
      btn.click();
      await new Promise((r) => setTimeout(r, 350));
      return {
        id: "${preset.id}",
        active: btn.classList.contains('is-active'),
        eyebrow: document.getElementById('hook-preview-eyebrow').textContent,
        offer: document.getElementById('hook-preview-offer').textContent,
        subline: document.getElementById('hook-preview-subline').textContent,
        src: document.getElementById('demo-video').getAttribute('src'),
      };
    })()`);
    hookPresetChecks.push({ expected: preset, actual: res });
  }

  // Test Copy Hook Config button feedback
  const copyHookCheck = await client.evaluate(`(async () => {
    const btn = document.getElementById('copy-hook-config-btn');
    btn.click();
    await new Promise((r) => setTimeout(r, 250));
    return {
      label: document.getElementById('copy-hook-config-label').textContent.trim(),
      hasCopiedClass: btn.classList.contains('is-copied'),
    };
  })()`);

  // Capture Hook Playground with the 3 authentic banner preset buttons + Live Preview
  await client.evaluate(`document.getElementById('hook-pills').scrollIntoView({ behavior: 'instant', block: 'center' })`);
  await sleep(350);
  await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-03b-hook-playground.png`));

  // Also test custom input edit + run brief drawer + TimelineProgressPill beat click
  const playgroundCheck = await client.evaluate(`(async () => {
    const titleInput = document.getElementById('hook-title-input');
    const offerInput = document.getElementById('hook-offer-input');
    titleInput.value = 'ĐẠI TIỆC CUỐI NĂM';
    titleInput.dispatchEvent(new Event('input', { bubbles: true }));
    offerInput.value = '-35%';
    offerInput.dispatchEvent(new Event('input', { bubbles: true }));

    document.getElementById('run-custom-campaign-btn').click();
    const beat2 = document.querySelector('#timeline-progress-pill .timeline-pill__beat[data-beat-index="1"]');
    if (beat2) beat2.click();

    await new Promise((r) => setTimeout(r, 250));
    return {
      previewEyebrow: document.getElementById('hook-preview-eyebrow').textContent,
      previewOffer: document.getElementById('hook-preview-offer').textContent,
      drawerOpen: document.getElementById('campaign-brief-drawer').classList.contains('is-open'),
      overflowAfterActions: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    };
  })()`);

  // Capture Comparison & Workflow + Footer CTA screenshots
  await client.evaluate(`document.getElementById('comparison').scrollIntoView({ behavior: 'instant', block: 'start' })`);
  await sleep(450);
  await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-04-comparison.png`));

  await client.evaluate(`document.getElementById('contact').scrollIntoView({ behavior: 'instant', block: 'end' })`);
  await sleep(450);
  await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-05-footer-cta.png`));

  const passed =
    baseMetrics.overflowPx === 0 &&
    playgroundCheck.overflowAfterActions === 0 &&
    baseMetrics.hasVietDiacritics &&
    baseMetrics.foundForbidden.length === 0 &&
    baseMetrics.missingRequired.length === 0 &&
    baseMetrics.sections.every((s) => s.opacity >= 0.99) &&
    tiktokOnState.visibleClass &&
    tiktokOffState.pressed === 'false' &&
    variantChecks.every((v) => v.active && v.src && v.src.includes(`/${v.vId}.mp4`) && v.beats === 4) &&
    hookPresetChecks.every(
      (p) =>
        p.actual.active &&
        p.actual.eyebrow === p.expected.eyebrow &&
        p.actual.offer === p.expected.offer &&
        p.actual.src &&
        p.actual.src.includes(`/${p.expected.vId}.mp4`)
    ) &&
    copyHookCheck.label === 'Đã sao chép' &&
    copyHookCheck.hasCopiedClass &&
    playgroundCheck.previewEyebrow === 'ĐẠI TIỆC CUỐI NĂM' &&
    playgroundCheck.previewOffer === '-35%' &&
    playgroundCheck.drawerOpen &&
    consoleErrors.length === 0 &&
    pageErrors.length === 0;

  return {
    viewport: vp.name,
    passed,
    consoleErrors,
    pageErrors,
    baseMetrics,
    ratioChecks,
    tiktokOnState,
    tiktokOffState,
    variantChecks,
    hookPresetChecks,
    copyHookCheck,
    playgroundCheck,
  };
}

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  const server = createDemoServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const url = `http://127.0.0.1:${addr.port}/`;

  let browser = null;
  try {
    browser = await launchBrowser();
    const viewports = [
      { name: 'Desktop 1440x900', prefix: 'desktop', width: 1440, height: 900, mobile: false },
      { name: 'Mobile 390x844', prefix: 'mobile', width: 390, height: 844, mobile: true },
    ];

    const reports = [];
    for (const vp of viewports) {
      reports.push(await auditViewport(browser.client, url, vp));
    }

    console.log('\n=== KINGFOODMART DEMO VERIFICATION REPORT ===');
    for (const r of reports) {
      console.log(
        `\n[${r.passed ? 'PASS' : 'FAIL'}] ${r.viewport}` +
          ` | overflow=${r.baseMetrics.overflowPx}px` +
          ` | consoleErrors=${r.consoleErrors.length}` +
          ` | pageErrors=${r.pageErrors.length}` +
          ` | fonts=${r.baseMetrics.loadedFamilies.join(', ')}`
      );
      if (!r.passed) {
        console.log(JSON.stringify(r, null, 2));
      }
    }

    const reportPath = path.join(SCREENSHOT_DIR, 'verification_report.json');
    fs.writeFileSync(reportPath, JSON.stringify({ url, reports }, null, 2) + '\n', 'utf8');
    console.log(`\nScreenshots & report saved to: ${SCREENSHOT_DIR}`);

    if (!reports.every((r) => r.passed)) {
      process.exitCode = 1;
    }
  } finally {
    if (browser) browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
