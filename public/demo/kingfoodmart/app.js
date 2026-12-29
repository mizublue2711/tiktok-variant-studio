import {
  HOOK_QUICK_PRESETS,
  MASTER_RATIOS,
  VARIANTS,
  VARIANT_GROUPS,
} from './data.js';

/* ==========================================================================
   JELLY SPRING MATH (ported from src/components/motion/TimelineProgressPill.tsx)
   ========================================================================== */
const JELLY_SPRING = {
  damping: 10,
  stiffness: 185,
  mass: 0.85,
  durationSeconds: 0.9,
};

function clamp01(value) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function evaluateJellySpring(t) {
  const p = clamp01(t);
  if (p === 0) return 0;
  const tau = p * JELLY_SPRING.durationSeconds;
  const omega0 = Math.sqrt(JELLY_SPRING.stiffness / JELLY_SPRING.mass);
  const zeta =
    JELLY_SPRING.damping /
    (2 * Math.sqrt(JELLY_SPRING.stiffness * JELLY_SPRING.mass));
  if (zeta < 1) {
    const root = Math.sqrt(1 - zeta * zeta);
    const omegaD = omega0 * root;
    const envelope = Math.exp(-zeta * omega0 * tau);
    return (
      1 -
      envelope *
        (Math.cos(omegaD * tau) + (zeta / root) * Math.sin(omegaD * tau))
    );
  }
  return 1 - Math.exp(-omega0 * tau) * (1 + omega0 * tau);
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

/* ==========================================================================
   APPLICATION STATE
   ========================================================================== */
const DEFAULT_PRESET = HOOK_QUICK_PRESETS[1]; // Combo tiết kiệm -> Master v03

const state = {
  activeVariantId: 'v03',
  activeRatio: '9:16',
  tiktokOverlayOn: false,
  isMuted: true,
  loopHookOnly: false,
  userPaused: false,
  programmaticPlay: false,
  programmaticPause: false,
  isInView: false,
  activePresetId: DEFAULT_PRESET.id,
  customTitle: DEFAULT_PRESET.eyebrow,
  customOffer: DEFAULT_PRESET.offer,
  customSubline: DEFAULT_PRESET.subline,
  customTagSymbol: DEFAULT_PRESET.tagSymbol,
  customTheme: DEFAULT_PRESET.theme,
};

/* ==========================================================================
   DOM REFERENCES
   ========================================================================== */
const videoEl = document.getElementById('demo-video');
const viewportEl = document.getElementById('video-viewport');
const activeVideoChip = document.getElementById('active-video-chip');
const ratioNoteText = document.getElementById('ratio-note-text');
const downloadMp4Link = document.getElementById('download-mp4-link');

const ratioButtons = Array.from(document.querySelectorAll('.ratio-tab'));
const tiktokToggleBtn = document.getElementById('tiktok-toggle');
const tiktokOverlayEl = document.getElementById('tiktok-overlay');

const muteToggleBtn = document.getElementById('mute-toggle-btn');
const muteToggleIcon = document.getElementById('mute-toggle-icon');
const muteToggleLabel = document.getElementById('mute-toggle-label');
const audioHintToast = document.getElementById('audio-hint-toast');

const playPauseBtn = document.getElementById('play-pause-btn');
const playPauseLabel = document.getElementById('play-pause-label');
const loopHookBtn = document.getElementById('loop-hook-btn');
const playerTimecode = document.getElementById('player-timecode');

const scrubberTrack = document.getElementById('scrubber-track');
const scrubberFill = document.getElementById('scrubber-fill');
const scrubberThumb = document.getElementById('scrubber-thumb');

const timelinePillEl = document.getElementById('timeline-progress-pill');
const activeBeatReadout = document.getElementById('active-beat-readout');

const variantMatrixEl = document.getElementById('variant-matrix');
const hookPillsEl = document.getElementById('hook-pills');

const hookTitleInput = document.getElementById('hook-title-input');
const hookOfferInput = document.getElementById('hook-offer-input');
const hookPreviewCard = document.getElementById('hook-preview-card');
const hookPreviewTag = document.getElementById('hook-preview-tag');
const hookPreviewEyebrow = document.getElementById('hook-preview-eyebrow');
const hookPreviewOffer = document.getElementById('hook-preview-offer');
const hookPreviewSubline = document.getElementById('hook-preview-subline');
const hookTagTl = document.getElementById('hook-tag-tl');
const hookTagBr = document.getElementById('hook-tag-br');

const copyHookConfigBtn = document.getElementById('copy-hook-config-btn');
const copyHookConfigLabel = document.getElementById('copy-hook-config-label');
const runCustomBtn = document.getElementById('run-custom-campaign-btn');
const briefDrawer = document.getElementById('campaign-brief-drawer');
const briefSummaryEl = document.getElementById('campaign-brief-summary');
const closeBriefBtn = document.getElementById('close-brief-drawer');
const copyBriefBtn = document.getElementById('copy-brief-btn');
const copyEmailBtn = document.getElementById('copy-email-btn');
const copyEmailLabel = document.getElementById('copy-email-label');

let audioHintTimer = null;
let copyHookTimer = null;
let timelineBeatNodes = [];

/* ==========================================================================
   RENDER STATIC INTERACTIVE MATRICES
   ========================================================================== */
function renderVariantMatrix() {
  variantMatrixEl.innerHTML = '';

  for (const group of VARIANT_GROUPS) {
    const groupWrap = document.createElement('div');
    groupWrap.className = 'variant-group';

    const header = document.createElement('div');
    header.className = 'variant-group__header';
    header.innerHTML = `
      <div class="variant-group__title">
        <span class="variant-group__code">${group.code}</span>
        <span>${group.title}</span>
      </div>
      <span class="variant-group__sub">${group.subtitle}</span>
    `;
    groupWrap.appendChild(header);

    const list = document.createElement('div');
    list.className = 'variant-list';

    for (const vId of group.variantIds) {
      const v = VARIANTS[vId];
      if (!v) continue;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'variant-row';
      btn.dataset.variantId = v.id;
      btn.innerHTML = `
        <img class="variant-row__thumb" src="${v.posterUrl}" alt="Thumbnail ${v.code}" loading="lazy" />
        <div class="variant-row__meta">
          <div class="variant-row__top">
            <span class="variant-row__id">${v.code.toUpperCase()}</span>
            <span class="variant-row__hook">${v.hookLabel}</span>
          </div>
          <div class="variant-row__title">${v.title}</div>
          <div class="variant-row__desc">${v.shortDesc}</div>
        </div>
        <span class="variant-row__badge">${v.badge}</span>
      `;
      btn.addEventListener('click', () => {
        selectVariant(v.id, { seekToZero: true, syncPlayground: true });
      });
      list.appendChild(btn);
    }

    groupWrap.appendChild(list);
    variantMatrixEl.appendChild(groupWrap);
  }
}

/**
 * Renders the 3 Supermarket Quick-Select Hook buttons modeled directly after
 * the real in-video Hook menu (`PillFrameContainer`: golden/orange or flash-red
 * beveled outer frame + inward `››` / `‹‹` chevrons + recessed pill core).
 */
function renderHookPresetMenu() {
  hookPillsEl.innerHTML = '';

  for (const preset of HOOK_QUICK_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'kfm-preset-btn';
    btn.dataset.presetId = preset.id;
    btn.dataset.theme = preset.theme;
    btn.setAttribute('aria-pressed', String(preset.id === state.activePresetId));
    btn.innerHTML = `
      <span class="kfm-mini-frame">
        <span class="kfm-mini-chevrons" aria-hidden="true">›</span>
        <span class="kfm-mini-core">
          <span class="kfm-mini-gloss" aria-hidden="true"></span>
          <span class="kfm-mini-eyebrow">${preset.label}</span>
          <span class="kfm-mini-offer">${preset.offer}</span>
        </span>
        <span class="kfm-mini-chevrons" aria-hidden="true">‹</span>
      </span>
      <span class="kfm-mini-sub">${preset.variantId.toUpperCase()} · ${preset.eyebrow}</span>
    `;

    btn.addEventListener('click', () => {
      state.activePresetId = preset.id;
      state.customTitle = preset.eyebrow;
      state.customOffer = preset.offer;
      state.customSubline = preset.subline;
      state.customTagSymbol = preset.tagSymbol;
      state.customTheme = preset.theme;

      hookTitleInput.value = preset.eyebrow;
      hookOfferInput.value = preset.offer;

      selectVariant(preset.variantId, {
        seekToZero: true,
        syncPlayground: false,
      });
      syncHookPlaygroundUi();
    });

    hookPillsEl.appendChild(btn);
  }
}

function renderTimelinePill(variant) {
  timelinePillEl.innerHTML = '';
  timelineBeatNodes = variant.beats.map((beat, index) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'timeline-pill__beat';
    btn.dataset.beatIndex = String(index);
    btn.title = `Tua đến nhịp ${beat.label} (${beat.startSec}s – ${beat.endSec}s)`;
    btn.innerHTML = `
      <span class="timeline-pill__fill" aria-hidden="true"></span>
      <span class="timeline-pill__gloss" aria-hidden="true"></span>
      <span class="timeline-pill__label">${beat.label}</span>
    `;
    btn.addEventListener('click', () => {
      if (state.loopHookOnly && index > 0) {
        setLoopHookOnly(false);
      }
      seekVideo(beat.startSec, true);
    });
    timelinePillEl.appendChild(btn);
    return {
      el: btn,
      fillEl: btn.querySelector('.timeline-pill__fill'),
      beat,
    };
  });
}

/* ==========================================================================
   MEDIA SELECTION & RATIO SWITCHING
   ========================================================================== */
function getCurrentMediaSource() {
  const variant = VARIANTS[state.activeVariantId];
  if (variant.supportsMultiRatio && MASTER_RATIOS[state.activeRatio]) {
    const ratioCfg = MASTER_RATIOS[state.activeRatio];
    return {
      videoUrl: ratioCfg.videoUrl,
      posterUrl: ratioCfg.posterUrl,
      resolution: ratioCfg.resolution,
      note: ratioCfg.note,
    };
  }
  return {
    videoUrl: variant.videoUrl,
    posterUrl: variant.posterUrl,
    resolution: '1080×1920',
    note: `${variant.code.toUpperCase()} (${variant.hookLabel}) — ${variant.shortDesc}`,
  };
}

function loadActiveMedia({ preserveTime = false, seekToZero = false } = {}) {
  const variant = VARIANTS[state.activeVariantId];
  const media = getCurrentMediaSource();
  const prevTime = preserveTime ? videoEl.currentTime || 0 : 0;

  viewportEl.dataset.ratio = state.activeRatio;
  activeVideoChip.textContent = `${variant.code} · ${state.activeRatio} · ${media.resolution}`;
  ratioNoteText.textContent = media.note;
  downloadMp4Link.href = media.videoUrl;

  const isSameSrc = videoEl.dataset.currentSrc === media.videoUrl;
  videoEl.poster = media.posterUrl;

  if (!isSameSrc) {
    videoEl.dataset.currentSrc = media.videoUrl;
    videoEl.src = media.videoUrl;
    videoEl.muted = state.isMuted;

    const onReady = () => {
      const targetTime = seekToZero
        ? 0
        : Math.min(prevTime, Math.max(0, (videoEl.duration || variant.durationSec) - 0.15));
      if (targetTime > 0 && Number.isFinite(targetTime)) {
        try {
          videoEl.currentTime = targetTime;
        } catch {
          // Ignore seek before metadata ready
        }
      }
      if (!state.userPaused && state.isInView) {
        safePlay();
      }
    };
    videoEl.addEventListener('loadedmetadata', onReady, { once: true });
    videoEl.load();
  } else if (seekToZero) {
    seekVideo(0, !state.userPaused);
  }

  renderTimelinePill(variant);
  syncActiveControlsUi();
}

function selectRatio(ratioKey) {
  if (!MASTER_RATIOS[ratioKey]) return;
  const switchingFromReplica = !VARIANTS[state.activeVariantId].supportsMultiRatio;

  state.activeRatio = ratioKey;
  if (ratioKey !== '9:16') {
    state.activeVariantId = 'v03';
    state.tiktokOverlayOn = false;
  }

  loadActiveMedia({ preserveTime: !switchingFromReplica, seekToZero: false });
  syncHookPlaygroundUi();
}

function selectVariant(variantId, { seekToZero = true, syncPlayground = true } = {}) {
  const variant = VARIANTS[variantId];
  if (!variant) return;

  state.activeVariantId = variantId;
  if (!variant.supportsMultiRatio && state.activeRatio !== '9:16') {
    state.activeRatio = '9:16';
  }

  if (syncPlayground) {
    state.activePresetId = variant.presetId || '';
    state.customTitle = variant.eyebrow;
    state.customOffer = variant.badge;
    state.customSubline = variant.subline;
    state.customTagSymbol = variant.tagSymbol || '%';
    state.customTheme = variant.theme;
    hookTitleInput.value = variant.eyebrow;
    hookOfferInput.value = variant.badge;
  }

  state.userPaused = false;
  loadActiveMedia({ preserveTime: false, seekToZero });
  syncHookPlaygroundUi();
}

function safePlay() {
  state.programmaticPlay = true;
  videoEl.muted = state.isMuted;
  const playPromise = videoEl.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => {
      state.programmaticPlay = false;
    });
  }
}

function safePause() {
  if (!videoEl.paused) {
    state.programmaticPause = true;
    videoEl.pause();
  }
}

function seekVideo(targetSec, shouldPlay = false) {
  const variant = VARIANTS[state.activeVariantId];
  const dur =
    Number.isFinite(videoEl.duration) && videoEl.duration > 0
      ? videoEl.duration
      : variant.durationSec;
  const clamped = Math.max(0, Math.min(dur - 0.05, targetSec));
  if (videoEl.readyState >= 1) {
    try {
      videoEl.currentTime = clamped;
    } catch {
      // Ignore if not seekable yet
    }
  }
  if (shouldPlay) {
    state.userPaused = false;
    safePlay();
  }
}

function setLoopHookOnly(nextVal) {
  state.loopHookOnly = Boolean(nextVal);
  loopHookBtn.classList.toggle('is-active', state.loopHookOnly);
  loopHookBtn.setAttribute('aria-pressed', String(state.loopHookOnly));
  if (state.loopHookOnly) {
    seekVideo(0, true);
  }
}

/* ==========================================================================
   UI SYNCHRONIZATION
   ========================================================================== */
function syncActiveControlsUi() {
  for (const btn of ratioButtons) {
    const active = btn.dataset.ratio === state.activeRatio;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  }

  const showOverlay = state.tiktokOverlayOn && state.activeRatio === '9:16';
  tiktokToggleBtn.classList.toggle('is-on', showOverlay);
  tiktokToggleBtn.setAttribute('aria-pressed', String(showOverlay));
  tiktokOverlayEl.classList.toggle('is-visible', showOverlay);
  tiktokOverlayEl.setAttribute('aria-hidden', String(!showOverlay));

  const rows = variantMatrixEl.querySelectorAll('.variant-row');
  for (const row of rows) {
    row.classList.toggle('is-active', row.dataset.variantId === state.activeVariantId);
  }

  muteToggleBtn.setAttribute('aria-pressed', String(!state.isMuted));
  muteToggleIcon.textContent = state.isMuted ? '🔇' : '🔊';
  muteToggleLabel.textContent = state.isMuted ? 'Bật tiếng' : 'Đang bật tiếng';

  playPauseLabel.textContent = videoEl.paused ? '▶ Phát video' : '⏸ Tạm dừng';
}

function syncHookPlaygroundUi() {
  const presetBtns = hookPillsEl.querySelectorAll('.kfm-preset-btn');
  for (const btn of presetBtns) {
    const active = btn.dataset.presetId === state.activePresetId;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }

  const cleanTitle = (state.customTitle || 'MÂM TIỆC 5 NGƯỜI').trim();
  const cleanOffer = (state.customOffer || 'GIẢM 50%').trim();
  const symbol = state.customTagSymbol || '%';

  hookPreviewCard.dataset.theme = state.customTheme;
  hookPreviewTag.textContent = 'LIVE PREVIEW · 3S HOOK';
  hookPreviewEyebrow.textContent = cleanTitle;
  hookPreviewOffer.textContent = cleanOffer;
  hookPreviewOffer.dataset.len = cleanOffer.length > 8 ? 'long' : 'short';
  hookPreviewSubline.textContent = state.customSubline;
  hookTagTl.textContent = symbol;
  hookTagBr.textContent = symbol;
  hookTagTl.dataset.compact = symbol.length > 1 ? 'true' : 'false';
  hookTagBr.dataset.compact = symbol.length > 1 ? 'true' : 'false';

  if (briefDrawer.classList.contains('is-open')) {
    updateBriefDrawerText();
  }
}

function buildHookConfigPayload() {
  const variant = VARIANTS[state.activeVariantId];
  const preset = HOOK_QUICK_PRESETS.find((p) => p.id === state.activePresetId);
  return {
    brand: 'KINGFOODMART',
    preset: preset ? preset.label : 'Tùy chỉnh',
    baseVariant: variant.code,
    hookTitle: (state.customTitle || 'MÂM TIỆC 5 NGƯỜI').trim(),
    offerBadge: (state.customOffer || 'GIẢM 50%').trim(),
    subline: state.customSubline,
    aspectRatios: ['9:16', '4:5', '1:1'],
  };
}

function updateBriefDrawerText() {
  const cfg = buildHookConfigPayload();
  const variant = VARIANTS[state.activeVariantId];
  briefSummaryEl.innerHTML = `Mẫu nền: <strong>${variant.code.toUpperCase()} (${variant.hookLabel})</strong> · Nhóm Hook: <strong>${escapeHtml(cfg.preset)}</strong> · Tiêu đề: <strong>${escapeHtml(cfg.hookTitle)}</strong> · Điểm nhấn giá: <strong>${escapeHtml(cfg.offerBadge)}</strong> · Tỷ lệ xuất đồng bộ: <strong>9:16, 4:5, 1:1</strong> · Thời gian dự kiến: <strong>5 – 10 phút</strong>.`;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/* ==========================================================================
   60FPS TIMELINE PROGRESS PILL & SCRUBBER SYNC LOOP
   ========================================================================== */
function updatePlaybackVisuals() {
  const variant = VARIANTS[state.activeVariantId];
  const dur =
    Number.isFinite(videoEl.duration) && videoEl.duration > 0
      ? videoEl.duration
      : variant.durationSec;
  const now = Number.isFinite(videoEl.currentTime) ? videoEl.currentTime : 0;

  if (state.loopHookOnly && !videoEl.paused) {
    const hookEnd = variant.beats[0]?.endSec ?? 3.1;
    if (now >= hookEnd) {
      videoEl.currentTime = 0;
    }
  }

  const pct = clamp01(now / dur) * 100;
  scrubberFill.style.width = `${pct.toFixed(2)}%`;
  scrubberThumb.style.left = `${pct.toFixed(2)}%`;
  scrubberTrack.setAttribute('aria-valuenow', String(Math.round(pct)));
  playerTimecode.textContent = `${formatTime(now)} / ${formatTime(dur)}`;

  const beats = variant.beats;
  let activeIdx = beats.length - 1;
  for (let i = 0; i < beats.length; i++) {
    if (now < beats[i].endSec - 0.02 || i === beats.length - 1) {
      activeIdx = i;
      break;
    }
  }
  const activeBeat = beats[activeIdx];
  const beatSpan = Math.max(0.25, activeBeat.endSec - activeBeat.startSec);
  const beatProgress = clamp01((now - activeBeat.startSec) / beatSpan);
  const swell = evaluateJellySpring(Math.min(1, beatProgress * 2.2));
  const activeFlexGrow = 1.15 + 0.55 * Math.min(1.15, swell);

  timelinePillEl.setAttribute('aria-valuenow', String(activeIdx + 1));
  activeBeatReadout.textContent = `${activeBeat.label.toUpperCase()} · ${activeBeat.startSec}–${activeBeat.endSec}S`;

  for (let i = 0; i < timelineBeatNodes.length; i++) {
    const node = timelineBeatNodes[i];
    const isCompleted = i < activeIdx;
    const isActive = i === activeIdx;

    node.el.classList.toggle('is-completed', isCompleted);
    node.el.classList.toggle('is-active', isActive);
    node.el.style.flexGrow = isActive ? activeFlexGrow.toFixed(3) : '1';

    if (isCompleted) {
      node.fillEl.style.width = '100%';
    } else if (isActive) {
      node.fillEl.style.width = `${(beatProgress * 100).toFixed(2)}%`;
    } else {
      node.fillEl.style.width = '0%';
    }
  }

  window.requestAnimationFrame(updatePlaybackVisuals);
}

/* ==========================================================================
   EVENT BINDINGS & VIEWPORT INTERSECTION OBSERVER
   ========================================================================== */
function bindEvents() {
  for (const btn of ratioButtons) {
    btn.addEventListener('click', () => {
      selectRatio(btn.dataset.ratio);
    });
  }

  tiktokToggleBtn.addEventListener('click', () => {
    if (state.activeRatio !== '9:16') {
      state.activeRatio = '9:16';
      state.tiktokOverlayOn = true;
      loadActiveMedia({ preserveTime: true, seekToZero: false });
      return;
    }
    state.tiktokOverlayOn = !state.tiktokOverlayOn;
    syncActiveControlsUi();
  });

  muteToggleBtn.addEventListener('click', () => {
    state.isMuted = !state.isMuted;
    videoEl.muted = state.isMuted;
    syncActiveControlsUi();

    if (!state.isMuted) {
      audioHintToast.classList.add('is-visible');
      window.clearTimeout(audioHintTimer);
      audioHintTimer = window.setTimeout(() => {
        audioHintToast.classList.remove('is-visible');
      }, 3600);
    } else {
      audioHintToast.classList.remove('is-visible');
    }
  });

  playPauseBtn.addEventListener('click', () => {
    if (videoEl.paused) {
      state.userPaused = false;
      safePlay();
    } else {
      state.userPaused = true;
      safePause();
    }
  });

  videoEl.addEventListener('click', () => {
    if (videoEl.paused) {
      state.userPaused = false;
      safePlay();
    } else {
      state.userPaused = true;
      safePause();
    }
  });

  videoEl.addEventListener('play', () => {
    if (state.programmaticPlay) {
      state.programmaticPlay = false;
    } else {
      state.userPaused = false;
    }
    syncActiveControlsUi();
  });

  videoEl.addEventListener('pause', () => {
    if (state.programmaticPause) {
      state.programmaticPause = false;
    } else if (!videoEl.ended) {
      state.userPaused = true;
    }
    syncActiveControlsUi();
  });

  loopHookBtn.addEventListener('click', () => {
    setLoopHookOnly(!state.loopHookOnly);
  });

  const seekFromPointer = (clientX) => {
    const rect = scrubberTrack.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = clamp01((clientX - rect.left) / rect.width);
    const variant = VARIANTS[state.activeVariantId];
    const dur =
      Number.isFinite(videoEl.duration) && videoEl.duration > 0
        ? videoEl.duration
        : variant.durationSec;
    seekVideo(ratio * dur, false);
  };

  let dragging = false;
  scrubberTrack.addEventListener('pointerdown', (e) => {
    dragging = true;
    scrubberTrack.setPointerCapture?.(e.pointerId);
    seekFromPointer(e.clientX);
  });
  scrubberTrack.addEventListener('pointermove', (e) => {
    if (dragging) seekFromPointer(e.clientX);
  });
  scrubberTrack.addEventListener('pointerup', () => {
    dragging = false;
  });

  // Hook Playground Live Inputs
  hookTitleInput.addEventListener('input', (e) => {
    state.customTitle = e.target.value;
    syncHookPlaygroundUi();
  });
  hookOfferInput.addEventListener('input', (e) => {
    state.customOffer = e.target.value;
    syncHookPlaygroundUi();
  });

  // Copy Hook Config (JSON + 2s "Đã sao chép" feedback)
  copyHookConfigBtn.addEventListener('click', async () => {
    const jsonText = JSON.stringify(buildHookConfigPayload(), null, 2);
    try {
      await navigator.clipboard.writeText(jsonText);
    } catch {
      // Clipboard API may be unavailable on non-HTTPS or headless sessions
    }
    copyHookConfigBtn.classList.add('is-copied');
    copyHookConfigLabel.textContent = 'Đã sao chép';
    window.clearTimeout(copyHookTimer);
    copyHookTimer = window.setTimeout(() => {
      copyHookConfigBtn.classList.remove('is-copied');
      copyHookConfigLabel.textContent = 'Sao chép cấu hình Hook này';
    }, 2000);
  });

  runCustomBtn.addEventListener('click', () => {
    updateBriefDrawerText();
    briefDrawer.classList.add('is-open');
    briefDrawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  closeBriefBtn.addEventListener('click', () => {
    briefDrawer.classList.remove('is-open');
  });

  copyBriefBtn.addEventListener('click', async () => {
    const cfg = buildHookConfigPayload();
    const text = `Yêu cầu test ${cfg.brand} Campaign Engine — Mẫu ${cfg.baseVariant.toUpperCase()} (${cfg.preset}) | Tiêu đề Hook: "${cfg.hookTitle}" | Mức giảm: "${cfg.offerBadge}" | Dòng phụ: "${cfg.subline}" | Tỷ lệ: ${cfg.aspectRatios.join(', ')}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Safe fallback
    }
    copyBriefBtn.textContent = '✓ Đã sao chép tóm tắt';
    window.setTimeout(() => {
      copyBriefBtn.textContent = 'Sao chép tóm tắt gửi team';
    }, 2000);
  });

  copyEmailBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText('mizu2711@gmail.com');
      copyEmailLabel.textContent = '✓ Đã sao chép: mizu2711@gmail.com';
      window.setTimeout(() => {
        copyEmailLabel.textContent = 'Sao chép email: mizu2711@gmail.com';
      }, 2400);
    } catch {
      window.location.href = 'mailto:mizu2711@gmail.com';
    }
  });

  if (typeof IntersectionObserver !== 'undefined') {
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const visible = entry.isIntersecting && entry.intersectionRatio >= 0.35;
        state.isInView = visible;
        if (visible) {
          if (!state.userPaused && videoEl.paused) {
            safePlay();
          }
        } else {
          safePause();
        }
      },
      { threshold: [0, 0.35, 0.6] }
    );
    observer.observe(viewportEl);
  }
}

/* ==========================================================================
   BOOT
   ========================================================================== */
renderVariantMatrix();
renderHookPresetMenu();
bindEvents();
loadActiveMedia({ preserveTime: false, seekToZero: true });
syncHookPlaygroundUi();
window.requestAnimationFrame(updatePlaybackVisuals);
