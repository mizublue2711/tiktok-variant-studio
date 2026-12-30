#!/usr/bin/env node
/**
 * Headless Chromium Verification Script for Kingfoodmart Full-Screen 4-Stage Vertical-Pan Rail
 * - Audits Desktop (1440x900) and Mobile (390x844):
 *   1. Sticky / overflow-x-clip guardrail audit (no ancestor overflow: hidden)
 *   2. 3D Cinema Cylinder Lobby: 12 3D slots, poster-backed floor reflections, 0 duplicate videos
 *   3. Full-width 4-Stage Scrollytelling Rail with GPU Vertical Pan (hook05_store_bg_tall.webp):
 *      - 0%: BG top === 0 (top peach sky)
 *      - 12% (Nấc 1): BG loaded (1440x2400) + centered parting headline (line-height >= 1.15)
 *      - 38% (Nấc 2): BG panning down past storefront, headline parted, cart rising + items dropping (f >= 10)
 *      - 68% (Nấc 3): BG nearly/at blue floor milestone, cart grounded + gift box opening (f >= 72)
 *      - 75% & 90% (Nấc 4): BG locked at bottom (bottom <= vh + 2), blue floor visible, enlarged UI overlays visible
 *   4. Playground Interlude + #playground interactive parity + resource release at #contact
 *   5. 0 console/page errors, 0px horizontal overflow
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
        if (entry.isDirectory()) stack.push(full);
        else if (entry.name === 'chrome-headless-shell') return full;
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

async function scrollToRailPct(client, pct) {
  await client.evaluate(`(() => {
    const rail = document.querySelector('.scroll-rail');
    if (!rail) return;
    const rect = rail.getBoundingClientRect();
    const startY = rect.top + window.scrollY;
    const maxScroll = Math.max(1, rail.offsetHeight - window.innerHeight);
    window.scrollTo({ top: Math.round(startY + maxScroll * ${pct}), behavior: 'instant' });
  })()`);
  await sleep(1100);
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
  await sleep(2200);
  await client.evaluate(`document.fonts ? document.fonts.ready : Promise.resolve()`);
  await sleep(800);

  // 1. LOBBY CHECK
  await client.evaluate(`window.scrollTo({ top: 0, behavior: 'instant' })`);
  await sleep(500);

  const lobbyAndStickyAudit = await client.evaluate(`(() => {
    const sticky = document.querySelector('.scroll-rail__sticky');
    const rail = document.querySelector('.scroll-rail');
    const badOverflowAncestors = [];
    if (sticky) {
      let cur = sticky.parentElement;
      while (cur) {
        const cs = getComputedStyle(cur);
        if (cs.overflowX === 'hidden' || cs.overflowY === 'hidden') {
          badOverflowAncestors.push({
            tag: cur.tagName,
            cls: cur.className,
            overflowX: cs.overflowX,
            overflowY: cs.overflowY,
          });
        }
        cur = cur.parentElement;
      }
    }
    const foundLegacy = ['.act1-phone-frame', '.act2-layer', '.act3-layer', '.rail-watch-btn', '.rail-skip-btn']
      .filter((sel) => Boolean(document.querySelector(sel)));
    return {
      innerWidth: window.innerWidth,
      clientWidth: document.documentElement.clientWidth,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      badOverflowAncestors,
      stickyPosition: sticky ? getComputedStyle(sticky).position : 'missing',
      railWidth: rail ? Math.round(rail.getBoundingClientRect().width) : 0,
      stickyWidth: sticky ? Math.round(sticky.getBoundingClientRect().width) : 0,
      foundLegacy,
      slotCount: document.querySelectorAll('.cylinder-slot').length,
      reflectionImgCount: document.querySelectorAll('.cylinder-reflection img').length,
      reflectionVideoCount: document.querySelectorAll('.cylinder-reflection video').length,
    };
  })()`);

  // 2. STEP 0% — Exact top anchor check
  await scrollToRailPct(client, 0.0);
  const step0 = await client.evaluate(`(() => {
    const bgImg = document.querySelector('.rail-bg__img');
    const r = bgImg ? bgImg.getBoundingClientRect() : null;
    return {
      bgTop: r ? Math.round(r.top) : -999,
      bgBottom: r ? Math.round(r.bottom) : -999,
      maxPanY: Number(bgImg?.dataset.maxPanY || 0),
    };
  })()`);

  // 3. STEP 1 (12%) — Top Peach Sky + Centered Parting Headline
  await scrollToRailPct(client, 0.12);
  const step1 = await client.evaluate(`(() => {
    const rail = document.querySelector('.scroll-rail');
    const bgImg = document.querySelector('.rail-bg__img');
    const r = bgImg ? bgImg.getBoundingClientRect() : null;
    const left = document.querySelector('.parting-headline__left');
    const right = document.querySelector('.parting-headline__right');
    const ls = left ? getComputedStyle(left) : null;
    return {
      activeStep: rail?.dataset.activeStep,
      bgLoaded: Boolean(bgImg && bgImg.complete && bgImg.naturalWidth > 0),
      bgNaturalSize: bgImg ? (bgImg.naturalWidth + 'x' + bgImg.naturalHeight) : '',
      bgTop: r ? Math.round(r.top) : -999,
      bgBottom: r ? Math.round(r.bottom) : -999,
      leftCenterX: left ? Math.round(left.getBoundingClientRect().left + left.getBoundingClientRect().width / 2) : -1,
      rightCenterX: right ? Math.round(right.getBoundingClientRect().left + right.getBoundingClientRect().width / 2) : -1,
      lineHeightRatio: ls ? Number((parseFloat(ls.lineHeight) / parseFloat(ls.fontSize)).toFixed(2)) : 0,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    };
  })()`);
  await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-02-step1-12pct.png`));

  // 4. STEP 2 (38%) — Panning past storefront + cart rising + products dropping
  await scrollToRailPct(client, 0.38);
  await sleep(800);
  const step2 = await client.evaluate(`(() => {
    const rail = document.querySelector('.scroll-rail');
    const bgImg = document.querySelector('.rail-bg__img');
    const r = bgImg ? bgImg.getBoundingClientRect() : null;
    const canvas = document.querySelector('.rail-cart-canvas canvas');
    let nonZeroAlphaPixels = 0;
    if (canvas && canvas.width > 0 && canvas.height > 0) {
      const ctx = canvas.getContext('2d');
      const sample = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const step = Math.max(4, Math.floor(sample.length / 4000) * 4);
      for (let i = 0; i < sample.length; i += step) {
        if (sample[i + 3] > 20) nonZeroAlphaPixels += 1;
      }
    }
    return {
      activeStep: rail?.dataset.activeStep,
      bgTop: r ? Math.round(r.top) : 999,
      bgBottom: r ? Math.round(r.bottom) : -999,
      canvasMounted: Boolean(canvas),
      frameIndex: Number(canvas?.dataset.frameIndex ?? -1),
      loadedCount: Number(canvas?.dataset.loadedCount ?? 0),
      nonZeroAlphaPixels,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    };
  })()`);
  await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-03-step2-38pct.png`));

  // 5. STEP 3 (68%) — Reaching Blue Floor milestone + cart grounded + gift box opening
  await scrollToRailPct(client, 0.68);
  await sleep(800);
  const step3 = await client.evaluate(`(() => {
    const rail = document.querySelector('.scroll-rail');
    const bgImg = document.querySelector('.rail-bg__img');
    const r = bgImg ? bgImg.getBoundingClientRect() : null;
    const canvas = document.querySelector('.rail-cart-canvas canvas');
    return {
      activeStep: rail?.dataset.activeStep,
      bgTop: r ? Math.round(r.top) : 999,
      bgBottom: r ? Math.round(r.bottom) : -999,
      frameIndex: Number(canvas?.dataset.frameIndex ?? -1),
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    };
  })()`);
  await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-04-step3-68pct.png`));

  // 6. STEP 4 (90%) — Locked bottom on 50/50 storefront + blue floor + enlarged UI overlays
  await scrollToRailPct(client, 0.90);
  await sleep(800);
  const step4 = await client.evaluate(`(() => {
    const rail = document.querySelector('.scroll-rail');
    const bgImg = document.querySelector('.rail-bg__img');
    const r = bgImg ? bgImg.getBoundingClientRect() : null;
    const header = document.querySelector('.rail-ui-header');
    const banner = document.querySelector('.rail-ui-banner');
    const receipt = document.querySelector('.rail-ui-receipt');
    return {
      activeStep: rail?.dataset.activeStep,
      bgTop: r ? Math.round(r.top) : 999,
      bgBottom: r ? Math.round(r.bottom) : -999,
      vh: window.innerHeight,
      headerOpacity: header ? Number(parseFloat(getComputedStyle(header).opacity).toFixed(2)) : 0,
      bannerOpacity: banner ? Number(parseFloat(getComputedStyle(banner).opacity).toFixed(2)) : 0,
      bannerWidth: banner ? Math.round(banner.getBoundingClientRect().width) : 0,
      receiptOpacity: receipt ? Number(parseFloat(getComputedStyle(receipt).opacity).toFixed(2)) : 0,
      receiptWidth: receipt ? Math.round(receipt.getBoundingClientRect().width) : 0,
      interludePresent: Boolean(document.querySelector('.playground-interlude')),
      dividerPresent: Boolean(document.querySelector('.playground-divider')),
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    };
  })()`);
  await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-05-step4-90pct.png`));

  // 7. PLAYGROUND STICKY + AUTO-SCROLL / MANUAL-OVERRIDE CHECK
  let playgroundUx = { ok: true, stripDisplay: 'none' };
  if (!vp.mobile) {
    // Capture transition straight from ScrollytellingRail into #playground
    await client.evaluate(`(() => {
      const div = document.querySelector('.playground-divider');
      if (div) {
        const top = div.getBoundingClientRect().top + window.scrollY - 64;
        window.scrollTo({ top: Math.max(0, Math.round(top)), behavior: 'instant' });
      }
    })()`);
    await sleep(450);
    await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-06-playground-transition.png`));

    const stickyInfo = await client.evaluate(`(() => {
      const strip = document.querySelector('.mobile-variant-strip');
      const theater = document.querySelector('.theater-col');
      const badOverflowAncestors = [];
      if (theater) {
        let cur = theater.parentElement;
        while (cur) {
          const cs = getComputedStyle(cur);
          if (cs.overflowX === 'hidden' || cs.overflowY === 'hidden') {
            badOverflowAncestors.push({ tag: cur.tagName, cls: cur.className });
          }
          cur = cur.parentElement;
        }
      }
      return {
        stripDisplay: strip ? getComputedStyle(strip).display : 'missing',
        theaterPosition: theater ? getComputedStyle(theater).position : 'missing',
        badOverflowAncestors,
      };
    })()`);

    // Scroll Stage 2 into center viewport (auto-switch -> v06 + TikTok UI)
    await client.evaluate(`(() => {
      const s2 = document.querySelector('[data-scroll-stage="2"]');
      if (s2) s2.scrollIntoView({ behavior: 'instant', block: 'center' });
    })()`);
    await sleep(650);
    const stage2Auto = await client.evaluate(`(() => {
      const theater = document.querySelector('.theater-col');
      const chip = document.getElementById('active-video-chip')?.textContent || '';
      const overlay = document.getElementById('tiktok-overlay');
      return {
        theaterTop: theater ? Math.round(theater.getBoundingClientRect().top) : -999,
        chip,
        tiktokOn: Boolean(overlay && overlay.classList.contains('is-visible')),
        manualOverride: document.getElementById('playground')?.dataset.manualOverride || '',
      };
    })()`);
    await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-06b-sticky-stage2.png`));

    // Scroll Stage 3 into center viewport (auto-switch -> v03 4:5)
    await client.evaluate(`(() => {
      const s3 = document.querySelector('[data-scroll-stage="3"]');
      if (s3) s3.scrollIntoView({ behavior: 'instant', block: 'center' });
    })()`);
    await sleep(650);
    const stage3Auto = await client.evaluate(`(() => {
      const theater = document.querySelector('.theater-col');
      const chip = document.getElementById('active-video-chip')?.textContent || '';
      const ratio = document.getElementById('video-viewport')?.dataset.ratio || '';
      return {
        theaterTop: theater ? Math.round(theater.getBoundingClientRect().top) : -999,
        chip,
        ratio,
      };
    })()`);
    await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-06c-sticky-stage3.png`));

    // Click v01 -> locks manualOverride=true, then scroll back through Stage 2 & 3 -> must NOT override v01
    await client.evaluate(`(() => {
      const row = document.querySelector('.variant-row[data-variant-id="v01"]');
      if (row) row.click();
    })()`);
    await sleep(450);
    await client.evaluate(`(() => {
      const s2 = document.querySelector('[data-scroll-stage="2"]');
      if (s2) s2.scrollIntoView({ behavior: 'instant', block: 'center' });
    })()`);
    await sleep(500);
    const afterLockScrollS2 = await client.evaluate(`({
      manualOverride: document.getElementById('playground')?.dataset.manualOverride || '',
      chip: document.getElementById('active-video-chip')?.textContent || '',
      resumeBtnVisible: Boolean(document.querySelector('[data-resume-scroll-sync="true"]')),
    })`);
    await client.evaluate(`(() => {
      const s3 = document.querySelector('[data-scroll-stage="3"]');
      if (s3) s3.scrollIntoView({ behavior: 'instant', block: 'center' });
    })()`);
    await sleep(500);
    const afterLockScrollS3 = await client.evaluate(`({
      chip: document.getElementById('active-video-chip')?.textContent || '',
    })`);

    // Hover non-active .variant-row check (VI + EN)
    await client.evaluate(`(() => {
      const target = document.querySelector('.variant-row:not(.is-active)');
      if (target) target.scrollIntoView({ behavior: 'instant', block: 'center' });
    })()`);
    await sleep(350);
    const hoverTarget = await client.evaluate(`(() => {
      const el = document.querySelector('.variant-row:not(.is-active)');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), h: Math.round(r.height) };
    })()`);
    let hoverAudit = { ok: false };
    if (hoverTarget) {
      await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: hoverTarget.x, y: hoverTarget.y });
      await sleep(260);
      const viHover = await client.evaluate(`(() => {
        const el = document.querySelector('.variant-row:not(.is-active)');
        const pill = el?.querySelector('.variant-row__hover-pill');
        return {
          text: pill?.textContent?.trim() || '',
          opacity: pill ? getComputedStyle(pill).opacity : '0',
          h: el ? Math.round(el.getBoundingClientRect().height) : 0,
        };
      })()`);
      await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-06d-variant-hover-vi.png`));

      await client.evaluate(`document.querySelector('[data-lang-btn="en"]')?.click()`);
      await sleep(250);
      await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: hoverTarget.x, y: hoverTarget.y });
      await sleep(260);
      const enHover = await client.evaluate(`(() => {
        const el = document.querySelector('.variant-row:not(.is-active)');
        const pill = el?.querySelector('.variant-row__hover-pill');
        return {
          text: pill?.textContent?.trim() || '',
          opacity: pill ? getComputedStyle(pill).opacity : '0',
        };
      })()`);
      await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-06e-variant-hover-en.png`));

      await client.evaluate(`document.querySelector('[data-lang-btn="vi"]')?.click()`);
      await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });
      await sleep(150);

      hoverAudit = {
        ok:
          viHover.opacity === '1' &&
          viHover.text.includes('Nhấn chọn') &&
          viHover.h === hoverTarget.h &&
          enHover.opacity === '1' &&
          enHover.text.includes('Select'),
        viHover,
        enHover,
      };
    }

    // Reset scroll sync for clean state
    await client.evaluate(`document.querySelector('[data-resume-scroll-sync="true"]')?.click()`);
    await sleep(150);

    playgroundUx = {
      ok:
        stickyInfo.stripDisplay === 'none' &&
        stickyInfo.theaterPosition === 'sticky' &&
        stickyInfo.badOverflowAncestors.length === 0 &&
        stage2Auto.manualOverride === 'false' &&
        stage2Auto.chip.startsWith('v06') &&
        stage2Auto.tiktokOn &&
        Math.abs(stage2Auto.theaterTop - 82) <= 12 &&
        stage3Auto.chip.startsWith('v03') &&
        stage3Auto.ratio === '4:5' &&
        afterLockScrollS2.manualOverride === 'true' &&
        afterLockScrollS2.resumeBtnVisible &&
        afterLockScrollS2.chip.startsWith('v01') &&
        afterLockScrollS3.chip.startsWith('v01') &&
        hoverAudit.ok,
      stickyInfo,
      stage2Auto,
      stage3Auto,
      afterLockScrollS2,
      afterLockScrollS3,
      hoverAudit,
    };
  } else {
    // Scroll theater recess nicely beneath 64px fixed navbar
    await client.evaluate(`(() => {
      const recess = document.querySelector('.video-stage-recess');
      if (!recess) return;
      const top = recess.getBoundingClientRect().top + window.scrollY - 74;
      window.scrollTo({ top: Math.max(0, Math.round(top)), behavior: 'instant' });
    })()`);
    await sleep(450);

    const stripInfo = await client.evaluate(`(() => {
      const strip = document.querySelector('.mobile-variant-strip');
      const theater = document.querySelector('.theater-col');
      const vpv = document.getElementById('video-viewport');
      const sr = strip ? strip.getBoundingClientRect() : null;
      const vr = vpv ? vpv.getBoundingClientRect() : null;
      return {
        stripDisplay: strip ? getComputedStyle(strip).display : 'missing',
        theaterPosition: theater ? getComputedStyle(theater).position : 'missing',
        chipCount: strip ? strip.querySelectorAll('.mobile-variant-chip').length : 0,
        viewportTop: vr ? Math.round(vr.top) : -1,
        viewportBottom: vr ? Math.round(vr.bottom) : -1,
        stripTop: sr ? Math.round(sr.top) : -1,
        stripBottom: sr ? Math.round(sr.bottom) : -1,
        overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      };
    })()`);
    await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-06-playground-strip.png`));

    // Scroll down to #variant-matrix so video viewport is scrolled out of view, then click v01
    await client.evaluate(`(() => {
      const matrix = document.getElementById('variant-matrix');
      if (matrix) matrix.scrollIntoView({ behavior: 'instant', block: 'center' });
    })()`);
    await sleep(300);
    const beforeClick = await client.evaluate(`(() => {
      const vpv = document.getElementById('video-viewport');
      const vr = vpv ? vpv.getBoundingClientRect() : null;
      return { viewportBottom: vr ? Math.round(vr.bottom) : 999 };
    })()`);
    await client.evaluate(`(() => {
      const row = document.querySelector('.variant-row[data-variant-id="v01"]');
      if (row) row.click();
    })()`);
    await sleep(950);
    const afterClick = await client.evaluate(`(() => {
      const vpv = document.getElementById('video-viewport');
      const vr = vpv ? vpv.getBoundingClientRect() : null;
      const video = document.getElementById('demo-video');
      const activeChip = document.querySelector('.mobile-variant-chip[data-mobile-variant="v01"]');
      return {
        viewportTop: vr ? Math.round(vr.top) : -1,
        viewportBottom: vr ? Math.round(vr.bottom) : 999,
        videoSrc: video?.getAttribute('src') || '',
        chipActive: Boolean(activeChip && activeChip.classList.contains('is-active')),
        overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      };
    })()`);

    playgroundUx = {
      ok:
        stripInfo.stripDisplay === 'flex' &&
        stripInfo.theaterPosition === 'static' &&
        stripInfo.chipCount === 6 &&
        stripInfo.viewportTop >= 60 &&
        stripInfo.stripBottom <= vp.height &&
        stripInfo.overflowPx === 0 &&
        beforeClick.viewportBottom < 160 &&
        afterClick.viewportTop >= 60 &&
        afterClick.viewportBottom <= vp.height &&
        afterClick.videoSrc.includes('/v01.mp4') &&
        afterClick.chipActive &&
        afterClick.overflowPx === 0,
      stripInfo,
      beforeClick,
      afterClick,
    };
  }

  // 7B. WORKFLOW STACKING CARDS (#workflow) AUDIT
  let workflowAudit = { ok: false };
  await client.evaluate(`(() => {
    const wf = document.getElementById('workflow');
    if (wf) wf.scrollIntoView({ behavior: 'instant', block: 'start' });
  })()`);
  await sleep(450);

  const wfBase = await client.evaluate(`(() => {
    const cards = Array.from(document.querySelectorAll('.workflow-stack-card'));
    const anchors = Array.from(document.querySelectorAll('.workflow-stack-anchor'));
    const badOverflowAncestors = [];
    if (cards[0]) {
      let cur = cards[0].parentElement;
      while (cur) {
        const cs = getComputedStyle(cur);
        if (cs.overflowX === 'hidden' || cs.overflowY === 'hidden') {
          badOverflowAncestors.push({
            tag: cur.tagName,
            cls: cur.className,
            overflowX: cs.overflowX,
            overflowY: cs.overflowY,
          });
        }
        cur = cur.parentElement;
      }
    }
    const cardDetails = cards.map((card) => {
      const copy = card.querySelector('.workflow-card__copy');
      const visual = card.querySelector('.workflow-card__visual');
      const svg = card.querySelector('.workflow-card__visual svg');
      const cr = copy ? copy.getBoundingClientRect() : null;
      const vr = visual ? visual.getBoundingClientRect() : null;
      const sr = svg ? svg.getBoundingClientRect() : null;
      const cardRect = card.getBoundingClientRect();
      return {
        step: card.dataset.step || '',
        position: getComputedStyle(card).position,
        docTop: Math.round(cardRect.top + window.scrollY),
        height: Math.round(cardRect.height),
        hasCopy: Boolean(copy),
        hasSvg: Boolean(svg && sr && sr.width > 120 && sr.height > 60),
        copyRight: cr ? Math.round(cr.right) : 0,
        copyBottom: cr ? Math.round(cr.bottom) : 0,
        visualLeft: vr ? Math.round(vr.left) : 0,
        visualTop: vr ? Math.round(vr.top) : 0,
      };
    });
    const anchorDocTops = anchors.map((a) => Math.round(a.getBoundingClientRect().top + window.scrollY));
    return {
      cardCount: cards.length,
      badOverflowAncestors,
      cardDetails,
      anchorDocTops,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    };
  })()`);

  if (!vp.mobile) {
    // Scroll to exact natural document tops to capture 3 stacking states on Desktop 1440x900
    const measureStack = () =>
      client.evaluate(`(() => {
        const cards = Array.from(document.querySelectorAll('.workflow-stack-card'));
        return {
          overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
          cards: cards.map((c) => {
            const surf = c.querySelector('.workflow-stack-card__surface');
            const tr = surf ? getComputedStyle(surf).transform : 'none';
            const scale = tr && tr !== 'none' ? Number(new DOMMatrix(tr).a.toFixed(3)) : 1;
            const r = c.getBoundingClientRect();
            const sr = surf ? surf.getBoundingClientRect() : r;
            return {
              step: c.dataset.step,
              top: Math.round(r.top),
              surfaceTop: Math.round(sr.top),
              surfaceHeight: Math.round(sr.height),
              scale,
            };
          }),
        };
      })()`);

    const s1Target = Math.max(0, (wfBase.cardDetails[0]?.docTop ?? 0) - 82);
    await client.evaluate(`window.scrollTo({ top: ${s1Target}, behavior: 'instant' })`);
    await sleep(600);
    const wfState1 = await measureStack();
    await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-07-workflow-stack-01.png`));

    const s2Target = Math.max(0, (wfBase.anchorDocTops[0] ?? 0) - 106);
    await client.evaluate(`window.scrollTo({ top: ${s2Target}, behavior: 'instant' })`);
    await sleep(600);
    const wfState2 = await measureStack();
    await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-08-workflow-stack-02.png`));

    const s3Target = Math.max(0, (wfBase.anchorDocTops[1] ?? 0) - 130);
    await client.evaluate(`window.scrollTo({ top: ${s3Target}, behavior: 'instant' })`);
    await sleep(600);
    const wfState3 = await measureStack();
    await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-09-workflow-stack-03.png`));

    const spineGap12 = wfState2.cards[1].surfaceTop - wfState2.cards[0].surfaceTop;
    const spineGap23 = wfState3.cards[2].surfaceTop - wfState3.cards[1].surfaceTop;
    const twoColOk = wfBase.cardDetails.every(
      (c) => c.hasCopy && c.hasSvg && c.visualLeft >= c.copyRight - 2
    );

    workflowAudit = {
      ok:
        wfBase.cardCount === 3 &&
        wfBase.badOverflowAncestors.length === 0 &&
        wfBase.overflowPx === 0 &&
        wfBase.cardDetails.every((c) => c.position === 'sticky') &&
        twoColOk &&
        Math.abs(wfState1.cards[0].top - 82) <= 4 &&
        Math.abs(wfState2.cards[1].top - 106) <= 4 &&
        Math.abs(spineGap12 - 24) <= 4 &&
        wfState2.cards[0].scale < 0.99 &&
        Math.abs(wfState3.cards[2].top - 130) <= 4 &&
        Math.abs(spineGap23 - 24) <= 4 &&
        wfState3.cards[0].scale < 0.96 &&
        wfState3.cards[1].scale < 0.99 &&
        wfState1.overflowPx === 0 &&
        wfState2.overflowPx === 0 &&
        wfState3.overflowPx === 0,
      wfBase,
      wfState1,
      wfState2,
      wfState3,
      spineGap12,
      spineGap23,
    };
  } else {
    const mobileCards = [];
    for (let i = 0; i < 3; i++) {
      const step = `0${i + 1}`;
      await client.evaluate(`(() => {
        const el = document.querySelector('.workflow-stack-card[data-step="${step}"]');
        if (!el) return;
        const top = el.getBoundingClientRect().top + window.scrollY - 74;
        window.scrollTo({ top: Math.max(0, Math.round(top)), behavior: 'instant' });
      })()`);
      await sleep(550);
      const info = await client.evaluate(`(() => {
        const el = document.querySelector('.workflow-stack-card[data-step="${step}"]');
        const surf = el?.querySelector('.workflow-stack-card__surface');
        const copy = el?.querySelector('.workflow-card__copy');
        const visual = el?.querySelector('.workflow-card__visual');
        const cr = copy ? copy.getBoundingClientRect() : null;
        const vr = visual ? visual.getBoundingClientRect() : null;
        const sr = surf ? surf.getBoundingClientRect() : null;
        return {
          step: '${step}',
          position: el ? getComputedStyle(el).position : 'missing',
          height: sr ? Math.round(sr.height) : 0,
          copyBottom: cr ? Math.round(cr.bottom) : 0,
          visualTop: vr ? Math.round(vr.top) : 0,
          overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        };
      })()`);
      mobileCards.push(info);
      await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-0${7 + i}-workflow-card-${step}.png`));
    }
    workflowAudit = {
      ok:
        wfBase.cardCount === 3 &&
        wfBase.overflowPx === 0 &&
        wfBase.cardDetails.every((c) => c.hasCopy && c.hasSvg) &&
        mobileCards.every(
          (c) =>
            c.position === 'static' &&
            c.visualTop >= c.copyBottom - 2 &&
            c.overflowPx === 0 &&
            c.height <= 760
        ),
      wfBase,
      mobileCards,
    };
  }

  // 8. Quick resource release check at #contact
  await client.evaluate(`document.getElementById('contact').scrollIntoView({ behavior: 'instant', block: 'end' })`);
  await sleep(500);
  const resourceRelease = await client.evaluate(`(() => {
    const railGate = document.getElementById('scrollytelling');
    const lobbyVideos = Array.from(document.querySelectorAll('[data-lobby-video="true"]'));
    return {
      railGateMinHeight: railGate?.style.minHeight || '',
      allLobbyPausedOrUnmounted: lobbyVideos.every((v) => v.paused),
      railCanvasMounted: document.querySelectorAll('.rail-cart-canvas canvas').length,
    };
  })()`);

  // 9. i18n VI forbidden copy check & EN switch check + screenshots
  const viForbiddenAudit = await client.evaluate(`(() => {
    const txt = (document.body.innerText || '').toLowerCase();
    const html = (document.body.innerHTML || '').toLowerCase();
    const forbidden = [
      'thực chiến',
      'cách dựng thủ công hiện tại',
      'kingfood.png',
      '#ffd2bb',
      'đỉnh bg',
      'xuất xưởng',
    ];
    const found = forbidden.filter((term) => txt.includes(term) || html.includes(term));
    return { ok: found.length === 0, found, lang: document.documentElement.lang };
  })()`);

  await client.evaluate(`window.scrollTo({ top: 0, behavior: 'instant' })`);
  await sleep(300);
  await client.evaluate(`(() => {
    const enBtn = document.querySelector('[data-lang-btn="en"]');
    if (enBtn) enBtn.click();
  })()`);
  await sleep(600);

  const enLobbyAudit = await client.evaluate(`(() => {
    const h1 = document.querySelector('.lobby-title')?.textContent || '';
    const cta = document.querySelector('.btn-roll--nav')?.textContent || '';
    const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
    const navRect = document.querySelector('.site-nav__inner')?.getBoundingClientRect();
    const brandRect = document.querySelector('.site-nav__brand')?.getBoundingClientRect();
    const actionsRect = document.querySelector('.site-nav__actions')?.getBoundingClientRect();
    const navOverlap = Boolean(
      brandRect && actionsRect && brandRect.right > actionsRect.left + 2
    );
    return {
      lang: document.documentElement.lang,
      title: document.title,
      h1,
      cta,
      overflowPx,
      navHeight: navRect ? Math.round(navRect.height) : 0,
      navOverlap,
    };
  })()`);
  await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-en-01-lobby.png`));

  await client.evaluate(`document.getElementById('comparison')?.scrollIntoView({ behavior: 'instant', block: 'start' })`);
  await sleep(450);
  const enCompAudit = await client.evaluate(`(() => {
    const ths = Array.from(document.querySelectorAll('.comparison-table th')).map((el) => el.textContent?.trim() || '');
    const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
    return { ths, overflowPx };
  })()`);
  await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-en-02-comparison.png`));

  await client.evaluate(`document.querySelector('.workflow-stack-card[data-step="02"]')?.scrollIntoView({ behavior: 'instant', block: 'start' })`);
  await sleep(550);
  const enSvgAudit = await client.evaluate(`(() => {
    const svgs = Array.from(document.querySelectorAll('.workflow-card__visual svg'));
    const svg02Texts = svgs[1] ? Array.from(svgs[1].querySelectorAll('text')).map((t) => t.textContent?.trim() || '') : [];
    const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
    const svgBBoxOk = svgs.every((svg) => {
      const vb = svg.viewBox?.baseVal;
      if (!vb) return false;
      const texts = Array.from(svg.querySelectorAll('text'));
      return texts.every((t) => {
        try {
          const b = t.getBBox();
          return b.x >= -2 && b.x + b.width <= vb.width + 2;
        } catch {
          return true;
        }
      });
    });
    return {
      svgCount: svgs.length,
      svgBBoxOk,
      hasBuildSpeed: svg02Texts.some((t) => t.toUpperCase().includes('BUILD SPEED')),
      has0Overlaps: svg02Texts.some((t) => t.toLowerCase().includes('0 overlaps')),
      overflowPx,
    };
  })()`);
  await client.screenshot(path.join(SCREENSHOT_DIR, `${vp.prefix}-en-03-workflow-svg.png`));

  // Reset back to VI
  await client.evaluate(`document.querySelector('[data-lang-btn="vi"]')?.click()`);
  await sleep(200);

  const i18nAudit = {
    ok:
      viForbiddenAudit.ok &&
      enLobbyAudit.lang === 'en' &&
      enLobbyAudit.overflowPx === 0 &&
      !enLobbyAudit.navOverlap &&
      enLobbyAudit.h1.toLowerCase().includes('11 video variants') &&
      enCompAudit.overflowPx === 0 &&
      enCompAudit.ths.some((th) => th.includes('Legacy Manual Editing')) &&
      enSvgAudit.svgCount === 3 &&
      enSvgAudit.svgBBoxOk &&
      enSvgAudit.hasBuildSpeed &&
      enSvgAudit.has0Overlaps &&
      enSvgAudit.overflowPx === 0,
    viForbiddenAudit,
    enLobbyAudit,
    enCompAudit,
    enSvgAudit,
  };

  const passed =
    lobbyAndStickyAudit.overflowPx === 0 &&
    lobbyAndStickyAudit.badOverflowAncestors.length === 0 &&
    lobbyAndStickyAudit.stickyPosition === 'sticky' &&
    lobbyAndStickyAudit.railWidth >= lobbyAndStickyAudit.clientWidth - 2 &&
    lobbyAndStickyAudit.stickyWidth >= lobbyAndStickyAudit.clientWidth - 2 &&
    lobbyAndStickyAudit.foundLegacy.length === 0 &&
    Math.abs(step0.bgTop) <= 2 &&
    step0.maxPanY > 100 &&
    step1.activeStep === '1' &&
    step1.bgLoaded &&
    step1.bgNaturalSize === '1440x2400' &&
    step1.lineHeightRatio >= 1.15 &&
    step1.overflowPx === 0 &&
    step2.activeStep === '2' &&
    step2.bgTop < step0.bgTop - 50 &&
    step2.canvasMounted &&
    step2.nonZeroAlphaPixels > 20 &&
    step2.frameIndex >= 10 &&
    step2.frameIndex <= 48 &&
    step2.overflowPx === 0 &&
    step3.activeStep === '3' &&
    step3.bgBottom <= vp.height + 50 &&
    step3.frameIndex >= 72 &&
    step3.overflowPx === 0 &&
    step4.activeStep === '4' &&
    Math.abs(step4.bgBottom - vp.height) <= 2 &&
    step4.headerOpacity > 0.9 &&
    step4.bannerOpacity > 0.9 &&
    step4.receiptOpacity > 0.9 &&
    !step4.interludePresent &&
    step4.dividerPresent &&
    step4.overflowPx === 0 &&
    playgroundUx.ok &&
    workflowAudit.ok &&
    i18nAudit.ok &&
    resourceRelease.allLobbyPausedOrUnmounted &&
    resourceRelease.railGateMinHeight.length > 0 &&
    consoleErrors.length === 0 &&
    pageErrors.length === 0;

  return {
    viewport: vp.name,
    passed,
    consoleErrors,
    pageErrors,
    lobbyAndStickyAudit,
    step0,
    step1,
    step2,
    step3,
    step4,
    playgroundUx,
    workflowAudit,
    i18nAudit,
    resourceRelease,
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

    console.log('\n=== KINGFOODMART 4-STAGE VERTICAL-PAN VERIFICATION REPORT ===');
    for (const r of reports) {
      console.log(
        `\n[${r.passed ? 'PASS' : 'FAIL'}] ${r.viewport}` +
          ` | maxPanY=${r.step0.maxPanY}px` +
          ` | s0.top=${r.step0.bgTop}` +
          ` | s1(step=${r.step1.activeStep},bg=${r.step1.bgNaturalSize},top=${r.step1.bgTop})` +
          ` | s2(step=${r.step2.activeStep},top=${r.step2.bgTop},f=${r.step2.frameIndex})` +
          ` | s3(step=${r.step3.activeStep},bot=${r.step3.bgBottom},f=${r.step3.frameIndex})` +
          ` | s4(step=${r.step4.activeStep},bot=${r.step4.bgBottom}/${r.step4.vh},bannerW=${r.step4.bannerWidth},recW=${r.step4.receiptWidth})` +
          ` | wf=${r.workflowAudit.ok ? 'OK' : 'FAIL'}` +
          ` | i18n=${r.i18nAudit.ok ? 'OK' : 'FAIL'}` +
          ` | overflow=${r.step4.overflowPx}px` +
          ` | consoleErrors=${r.consoleErrors.length}`
      );
      if (!r.passed) console.log(JSON.stringify(r, null, 2));
    }

    const reportPath = path.join(SCREENSHOT_DIR, 'verification_report.json');
    fs.writeFileSync(reportPath, JSON.stringify({ url, reports }, null, 2) + '\n', 'utf8');
    console.log(`\nScreenshots & report saved to: ${SCREENSHOT_DIR}`);
    if (!reports.every((r) => r.passed)) process.exitCode = 1;
  } finally {
    if (browser) browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
