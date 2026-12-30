import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  HOOK_QUICK_PRESETS,
  MASTER_RATIOS,
  VARIANTS,
  VARIANT_GROUPS,
  type AspectRatioKey,
  type HookTheme,
  type VariantId,
} from '../data';

export interface PlaygroundRequest {
  variantId: VariantId;
  ratioKey: AspectRatioKey;
  unmute?: boolean;
  seq: number;
}

export interface PlaygroundSectionProps {
  request: PlaygroundRequest | null;
}

const JELLY_SPRING = {
  damping: 10,
  stiffness: 185,
  mass: 0.85,
  durationSeconds: 0.9,
};

function clamp01(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function evaluateJellySpring(t: number): number {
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

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

const DEFAULT_PRESET = HOOK_QUICK_PRESETS[1]; // Combo tiết kiệm -> Master v03

const MOBILE_VARIANT_CHIPS: ReadonlyArray<{ id: VariantId; label: string }> = [
  { id: 'v03', label: 'v03 · Master' },
  { id: 'v01', label: 'v01 · Đồng hồ' },
  { id: 'v05', label: 'v05 · Xe đẩy' },
  { id: 'v06', label: 'v06 · Hộp quà' },
  { id: 'v08', label: 'v08 · Giỏ cam' },
  { id: 'v11', label: 'v11 · Siêu thị' },
];

export const PlaygroundSection: React.FC<PlaygroundSectionProps> = ({ request }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRecessRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const mobileStripRef = useRef<HTMLDivElement | null>(null);
  const scrubberFillRef = useRef<HTMLDivElement | null>(null);
  const scrubberThumbRef = useRef<HTMLDivElement | null>(null);
  const scrubberTrackRef = useRef<HTMLDivElement | null>(null);
  const timecodeRef = useRef<HTMLSpanElement | null>(null);
  const activeBeatReadoutRef = useRef<HTMLSpanElement | null>(null);
  const timelinePillRef = useRef<HTMLDivElement | null>(null);
  const beatBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const beatFillRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const briefDrawerRef = useRef<HTMLDivElement | null>(null);

  const isInViewRef = useRef<boolean>(false);
  const userPausedRef = useRef<boolean>(false);
  const draggingRef = useRef<boolean>(false);
  const audioHintTimerRef = useRef<number | null>(null);
  const copyHookTimerRef = useRef<number | null>(null);
  const stageFlashTimerRef = useRef<number | null>(null);

  const [activeVariantId, setActiveVariantId] = useState<VariantId>('v03');
  const [activeRatio, setActiveRatio] = useState<AspectRatioKey>('9:16');
  const [tiktokOverlayOn, setTiktokOverlayOn] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [showAudioHint, setShowAudioHint] = useState<boolean>(false);
  const [loopHookOnly, setLoopHookOnly] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(true);
  const [stageFlash, setStageFlash] = useState<boolean>(false);

  const [activePresetId, setActivePresetId] = useState<string>(DEFAULT_PRESET.id);
  const [customTitle, setCustomTitle] = useState<string>(DEFAULT_PRESET.eyebrow);
  const [customOffer, setCustomOffer] = useState<string>(DEFAULT_PRESET.offer);
  const [customSubline, setCustomSubline] = useState<string>(DEFAULT_PRESET.subline);
  const [customTagSymbol, setCustomTagSymbol] = useState<string>(DEFAULT_PRESET.tagSymbol);
  const [customTheme, setCustomTheme] = useState<HookTheme>(DEFAULT_PRESET.theme);

  const [copiedHook, setCopiedHook] = useState<boolean>(false);
  const [briefOpen, setBriefOpen] = useState<boolean>(false);
  const [copiedBrief, setCopiedBrief] = useState<boolean>(false);

  const activeVariant = VARIANTS[activeVariantId];
  const currentMedia =
    activeVariant.supportsMultiRatio && MASTER_RATIOS[activeRatio]
      ? {
          videoUrl: MASTER_RATIOS[activeRatio].videoUrl,
          posterUrl: MASTER_RATIOS[activeRatio].posterUrl,
          resolution: MASTER_RATIOS[activeRatio].resolution,
          note: MASTER_RATIOS[activeRatio].note,
        }
      : {
          videoUrl: activeVariant.videoUrl,
          posterUrl: activeVariant.posterUrl,
          resolution: '1080×1920',
          note: `${activeVariant.code.toUpperCase()} (${activeVariant.hookLabel}) — ${activeVariant.shortDesc}`,
        };

  const showOverlay = tiktokOverlayOn && activeRatio === '9:16';

  const safePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = isMuted;
    const p = v.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }, [isMuted]);

  const safePause = useCallback(() => {
    const v = videoRef.current;
    if (v && !v.paused) v.pause();
  }, []);

  const seekVideo = useCallback(
    (targetSec: number, shouldPlay = false) => {
      const v = videoRef.current;
      if (!v) return;
      const dur =
        Number.isFinite(v.duration) && v.duration > 0
          ? v.duration
          : activeVariant.durationSec;
      const clamped = Math.max(0, Math.min(dur - 0.05, targetSec));
      if (v.readyState >= 1) {
        try {
          v.currentTime = clamped;
        } catch {}
      }
      if (shouldPlay) {
        userPausedRef.current = false;
        safePlay();
      }
    },
    [activeVariant.durationSec, safePlay]
  );

  // Sync imperative jump request from CinemaCylinderLobby or ScrollytellingRail
  useEffect(() => {
    if (!request) return;
    const targetVariant = VARIANTS[request.variantId];
    if (!targetVariant) return;

    setActiveVariantId(request.variantId);
    setActiveRatio(targetVariant.supportsMultiRatio ? request.ratioKey : '9:16');
    if (request.ratioKey !== '9:16' && targetVariant.supportsMultiRatio) {
      setTiktokOverlayOn(false);
    }

    setActivePresetId(targetVariant.presetId || '');
    setCustomTitle(targetVariant.eyebrow);
    setCustomOffer(targetVariant.badge);
    setCustomSubline(targetVariant.subline);
    setCustomTagSymbol(targetVariant.tagSymbol || '%');
    setCustomTheme(targetVariant.theme);

    if (request.unmute) {
      setIsMuted(false);
      setShowAudioHint(true);
      if (audioHintTimerRef.current) window.clearTimeout(audioHintTimerRef.current);
      audioHintTimerRef.current = window.setTimeout(() => setShowAudioHint(false), 3600);
    }

    userPausedRef.current = false;
    window.setTimeout(() => {
      const v = videoRef.current;
      if (!v) return;
      v.muted = request.unmute ? false : isMuted;
      v.currentTime = 0;
      const p = v.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }, 120);
  }, [request]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync muted prop on DOM element
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  // Reload media smoothly whenever active source changes
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.dataset.currentSrc === currentMedia.videoUrl) return;
    v.dataset.currentSrc = currentMedia.videoUrl;
    v.src = currentMedia.videoUrl;
    v.poster = currentMedia.posterUrl;
    v.muted = isMuted;
    const onReady = () => {
      if (!userPausedRef.current && isInViewRef.current) {
        safePlay();
      }
    };
    v.addEventListener('loadedmetadata', onReady, { once: true });
    v.load();
  }, [currentMedia.videoUrl, currentMedia.posterUrl, isMuted, safePlay]);

  // Pause video outside viewport
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const visible = entry.isIntersecting && entry.intersectionRatio >= 0.35;
        isInViewRef.current = visible;
        if (visible) {
          if (!userPausedRef.current) safePlay();
        } else {
          safePause();
        }
      },
      { threshold: [0, 0.35, 0.6] }
    );
    io.observe(vp);
    return () => io.disconnect();
  }, [safePlay, safePause]);

  // 60fps rAF loop updating scrubber + TimelineProgressPill directly in DOM (zero React re-renders)
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const v = videoRef.current;
      const beats = activeVariant.beats;
      if (v) {
        const dur =
          Number.isFinite(v.duration) && v.duration > 0
            ? v.duration
            : activeVariant.durationSec;
        const now = Number.isFinite(v.currentTime) ? v.currentTime : 0;

        if (loopHookOnly && !v.paused) {
          const hookEnd = beats[0]?.endSec ?? 3.1;
          if (now >= hookEnd) {
            v.currentTime = 0;
          }
        }

        const pct = clamp01(now / dur) * 100;
        if (scrubberFillRef.current) scrubberFillRef.current.style.width = `${pct.toFixed(2)}%`;
        if (scrubberThumbRef.current) scrubberThumbRef.current.style.left = `${pct.toFixed(2)}%`;
        if (scrubberTrackRef.current) scrubberTrackRef.current.setAttribute('aria-valuenow', String(Math.round(pct)));
        if (timecodeRef.current) timecodeRef.current.textContent = `${formatTime(now)} / ${formatTime(dur)}`;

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

        if (timelinePillRef.current) {
          timelinePillRef.current.setAttribute('aria-valuenow', String(activeIdx + 1));
        }
        if (activeBeatReadoutRef.current) {
          activeBeatReadoutRef.current.textContent = `${activeBeat.label.toUpperCase()} · ${activeBeat.startSec}–${activeBeat.endSec}S`;
        }

        for (let i = 0; i < beats.length; i++) {
          const btn = beatBtnRefs.current[i];
          const fill = beatFillRefs.current[i];
          if (!btn || !fill) continue;
          const isCompleted = i < activeIdx;
          const isActive = i === activeIdx;
          btn.classList.toggle('is-completed', isCompleted);
          btn.classList.toggle('is-active', isActive);
          btn.style.flexGrow = isActive ? activeFlexGrow.toFixed(3) : '1';
          fill.style.width = isCompleted
            ? '100%'
            : isActive
              ? `${(beatProgress * 100).toFixed(2)}%`
              : '0%';
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeVariant, loopHookOnly]);

  const handleSelectRatio = (ratio: AspectRatioKey) => {
    setActiveRatio(ratio);
    if (ratio !== '9:16') {
      setActiveVariantId('v03');
      setTiktokOverlayOn(false);
    }
  };

  // Keep the active chip centered horizontally inside .mobile-variant-strip without vertical scroll
  useEffect(() => {
    const strip = mobileStripRef.current;
    if (!strip) return;
    const activeChip = strip.querySelector<HTMLButtonElement>(
      `[data-mobile-variant="${activeVariantId}"]`
    );
    if (!activeChip) return;
    const targetLeft =
      activeChip.offsetLeft - strip.clientWidth / 2 + activeChip.offsetWidth / 2;
    strip.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
  }, [activeVariantId]);

  useEffect(() => {
    return () => {
      if (stageFlashTimerRef.current) window.clearTimeout(stageFlashTimerRef.current);
    };
  }, []);

  const triggerStageFlash = useCallback(() => {
    setStageFlash(false);
    if (stageFlashTimerRef.current) window.clearTimeout(stageFlashTimerRef.current);
    window.requestAnimationFrame(() => {
      setStageFlash(true);
      stageFlashTimerRef.current = window.setTimeout(() => {
        setStageFlash(false);
      }, 1000);
    });
  }, []);

  const handleSelectVariant = (
    vId: VariantId,
    syncPlayground = true,
    autoScrollIfHidden = syncPlayground
  ) => {
    const v = VARIANTS[vId];
    setActiveVariantId(vId);
    if (!v.supportsMultiRatio && activeRatio !== '9:16') {
      setActiveRatio('9:16');
    }
    if (syncPlayground) {
      setActivePresetId(v.presetId || '');
      setCustomTitle(v.eyebrow);
      setCustomOffer(v.badge);
      setCustomSubline(v.subline);
      setCustomTagSymbol(v.tagSymbol || '%');
      setCustomTheme(v.theme);
    }

    triggerStageFlash();

    if (autoScrollIfHidden && viewportRef.current) {
      const rect = viewportRef.current.getBoundingClientRect();
      const isHidden =
        rect.top < 64 || rect.bottom < 160 || rect.top > window.innerHeight * 0.7;
      if (isHidden && stageRecessRef.current) {
        const recessTop = stageRecessRef.current.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({
          top: Math.max(0, Math.round(recessTop - 74)),
          behavior: 'smooth',
        });
      }
    }

    userPausedRef.current = false;
    window.setTimeout(() => {
      seekVideo(0, true);
    }, 60);
  };

  const handleToggleTikTok = () => {
    if (activeRatio !== '9:16') {
      setActiveRatio('9:16');
      setTiktokOverlayOn(true);
      return;
    }
    setTiktokOverlayOn((prev) => !prev);
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    if (!next) {
      setShowAudioHint(true);
      if (audioHintTimerRef.current) window.clearTimeout(audioHintTimerRef.current);
      audioHintTimerRef.current = window.setTimeout(() => setShowAudioHint(false), 3600);
    } else {
      setShowAudioHint(false);
    }
  };

  const handleTogglePlayPause = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      userPausedRef.current = false;
      safePlay();
    } else {
      userPausedRef.current = true;
      safePause();
    }
  };

  const seekFromPointer = (clientX: number) => {
    const track = scrubberTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = clamp01((clientX - rect.left) / rect.width);
    const v = videoRef.current;
    const dur =
      v && Number.isFinite(v.duration) && v.duration > 0
        ? v.duration
        : activeVariant.durationSec;
    seekVideo(ratio * dur, false);
  };

  const cleanTitle = (customTitle || 'MÂM TIỆC 5 NGƯỜI').trim();
  const cleanOffer = (customOffer || 'GIẢM 50%').trim();
  const activePreset = HOOK_QUICK_PRESETS.find((p) => p.id === activePresetId);

  const handleCopyHook = async () => {
    const payload = {
      brand: 'KINGFOODMART',
      preset: activePreset ? activePreset.label : 'Tùy chỉnh',
      baseVariant: activeVariant.code,
      hookTitle: cleanTitle,
      offerBadge: cleanOffer,
      subline: customSubline,
      aspectRatios: ['9:16', '4:5', '1:1'],
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    } catch {}
    setCopiedHook(true);
    if (copyHookTimerRef.current) window.clearTimeout(copyHookTimerRef.current);
    copyHookTimerRef.current = window.setTimeout(() => setCopiedHook(false), 2000);
  };

  const handleCopyBrief = async () => {
    const text = `Yêu cầu test KINGFOODMART Campaign Engine — Mẫu ${activeVariant.code.toUpperCase()} (${activePreset ? activePreset.label : 'Tùy chỉnh'}) | Tiêu đề Hook: "${cleanTitle}" | Mức giảm: "${cleanOffer}" | Dòng phụ: "${customSubline}" | Tỷ lệ: 9:16, 4:5, 1:1`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {}
    setCopiedBrief(true);
    window.setTimeout(() => setCopiedBrief(false), 2000);
  };

  return (
    <section id="playground" className="section-band">
      <div className="layout-shell">
        <div className="section-header">
          <div>
            <div className="section-eyebrow type-mono-tag">
              <span>02 // TRẠM XEM TRỌN CLIP &amp; THỬ ĐỔI HOOK</span>
            </div>
            <h2 className="section-title">
              Đổi tỷ lệ đa kênh &amp;{' '}
              <span className="type-editorial-accent">thử đổi Hook 3 giây đầu</span>{' '}
              ngay trên trình duyệt
            </h2>
          </div>
          <p className="section-lead">
            Dừng cuộn tại đây để xem trọn từng biến thể, bật/tắt tiếng, hoặc chủ động chọn 3 nút Hook mẫu / gõ tiêu đề riêng của chiến dịch.
          </p>
        </div>

        <div className="playground-grid">
          {/* CỤM A: FULL CLIP PLAYER */}
          <div className="theater-col">
            <div className="ratio-toolbar">
              <div className="ratio-tabs" role="tablist" aria-label="Chọn tỷ lệ khung hình Master v03">
                {(['9:16', '4:5', '1:1'] as AspectRatioKey[]).map((ratioKey) => {
                  const cfg = MASTER_RATIOS[ratioKey];
                  const active = activeRatio === ratioKey;
                  return (
                    <button
                      key={ratioKey}
                      type="button"
                      role="tab"
                      id={`ratio-btn-${cfg.slug}`}
                      className={`ratio-tab${active ? ' is-active' : ''}`}
                      data-ratio={ratioKey}
                      aria-selected={active}
                      onClick={() => handleSelectRatio(ratioKey)}
                    >
                      <span className="ratio-tab__ratio">{cfg.label}</span>
                      <span className="ratio-tab__sub">{cfg.platform}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                id="tiktok-toggle"
                className={`tiktok-switch${showOverlay ? ' is-on' : ''}`}
                aria-pressed={showOverlay}
                title="Phủ lớp giao diện TikTok lên khung 9:16 để kiểm tra vùng an toàn"
                onClick={handleToggleTikTok}
              >
                <span>Mô phỏng giao diện TikTok</span>
                <span className="tiktok-switch__track" aria-hidden="true">
                  <span className="tiktok-switch__thumb" />
                </span>
              </button>
            </div>

            <div
              ref={stageRecessRef}
              className={`video-stage-recess hud-brackets${stageFlash ? ' is-flashing' : ''}`}
            >
              <div className="video-stage-aura" aria-hidden="true" />

              <div className="stage-meta-strip">
                <span
                  className={`stage-meta-chip${stageFlash ? ' is-flashing' : ''}`}
                  id="active-video-chip"
                >
                  {activeVariant.code} · {activeRatio} · {currentMedia.resolution}
                </span>
                <span className="stage-safe-status" id="stage-safe-status">
                  ✓ Safe-Zone TikTok: 0 lỗi đè chữ
                </span>
              </div>

              <div
                className="video-viewport"
                id="video-viewport"
                ref={viewportRef}
                data-ratio={activeRatio}
              >
                <video
                  ref={videoRef}
                  id="demo-video"
                  muted={isMuted}
                  playsInline
                  loop
                  preload="metadata"
                  poster={currentMedia.posterUrl}
                  onClick={handleTogglePlayPause}
                  onPlay={() => setIsPaused(false)}
                  onPause={() => setIsPaused(true)}
                />

                <button
                  type="button"
                  id="mute-toggle-btn"
                  className="video-mute-btn"
                  aria-pressed={!isMuted}
                  onClick={handleToggleMute}
                >
                  <span id="mute-toggle-icon" aria-hidden="true">{isMuted ? '🔇' : '🔊'}</span>
                  <span id="mute-toggle-label">{isMuted ? 'Bật tiếng' : 'Đang bật tiếng'}</span>
                </button>

                <div
                  className={`audio-hint-toast${showAudioHint ? ' is-visible' : ''}`}
                  id="audio-hint-toast"
                  role="status"
                  aria-live="polite"
                >
                  Bản xuất sạch tách lớp âm thanh — sẵn sàng ghép nhạc trend TikTok hoặc lồng tiếng theo chiến dịch.
                </div>

                <div
                  className={`tiktok-overlay${showOverlay ? ' is-visible' : ''}`}
                  id="tiktok-overlay"
                  aria-hidden={!showOverlay}
                >
                  <div className="tiktok-overlay__top">
                    <span>Đang follow</span>
                    <span className="tiktok-overlay__top-active">Dành cho bạn</span>
                  </div>
                  <div className="tiktok-overlay__body">
                    <div className="tiktok-overlay__caption">
                      <div className="tiktok-overlay__handle">@kingfoodmart.official</div>
                      <div className="tiktok-overlay__desc">
                        Đại tiệc cuối năm giảm đến 50% — Săn deal chỉ từ 9.9K, giao nhanh tận nhà! #Kingfoodmart
                      </div>
                      <div className="tiktok-overlay__music">
                        <span>♪</span>
                        <span>Nhạc gốc - Kingfoodmart Official</span>
                      </div>
                    </div>
                    <div className="tiktok-overlay__rail">
                      <div className="tiktok-rail-avatar">KFM</div>
                      <div className="tiktok-rail-item"><span>♥</span><span>24.8K</span></div>
                      <div className="tiktok-rail-item"><span>💬</span><span>412</span></div>
                      <div className="tiktok-rail-item"><span>🔖</span><span>1.9K</span></div>
                      <div className="tiktok-rail-item"><span>↗</span><span>856</span></div>
                      <div className="tiktok-rail-disc" />
                    </div>
                  </div>
                </div>
              </div>

              <div
                ref={mobileStripRef}
                className="mobile-variant-strip"
                role="tablist"
                aria-label="Chọn nhanh 6 biến thể video"
              >
                {MOBILE_VARIANT_CHIPS.map((chip) => {
                  const active = chip.id === activeVariantId;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`mobile-variant-chip${active ? ' is-active' : ''}`}
                      data-mobile-variant={chip.id}
                      onClick={() => handleSelectVariant(chip.id, true, true)}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              <div className="player-controls">
                <div className="player-controls__row">
                  <div className="player-btn-group">
                    <button
                      type="button"
                      id="play-pause-btn"
                      className="ctrl-btn"
                      onClick={handleTogglePlayPause}
                    >
                      <span id="play-pause-label">{isPaused ? '▶ Phát video' : '⏸ Tạm dừng'}</span>
                    </button>
                    <button
                      type="button"
                      id="loop-hook-btn"
                      className={`ctrl-btn${loopHookOnly ? ' is-active' : ''}`}
                      aria-pressed={loopHookOnly}
                      onClick={() => {
                        const next = !loopHookOnly;
                        setLoopHookOnly(next);
                        if (next) seekVideo(0, true);
                      }}
                    >
                      <span>↻ Chỉ lặp 3s Hook</span>
                    </button>
                  </div>
                  <span className="player-timecode" id="player-timecode">
                    00:00 / {formatTime(activeVariant.durationSec)}
                  </span>
                </div>

                <div
                  ref={scrubberTrackRef}
                  className="scrubber-track"
                  id="scrubber-track"
                  role="slider"
                  tabIndex={0}
                  aria-label="Thanh tiến trình video"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={0}
                  onPointerDown={(e) => {
                    draggingRef.current = true;
                    e.currentTarget.setPointerCapture?.(e.pointerId);
                    seekFromPointer(e.clientX);
                  }}
                  onPointerMove={(e) => {
                    if (draggingRef.current) seekFromPointer(e.clientX);
                  }}
                  onPointerUp={() => {
                    draggingRef.current = false;
                  }}
                >
                  <div className="scrubber-rail">
                    <div className="scrubber-fill" id="scrubber-fill" ref={scrubberFillRef} />
                  </div>
                  <div className="scrubber-thumb" id="scrubber-thumb" ref={scrubberThumbRef} />
                </div>
              </div>

              <div className="timeline-pill-wrap">
                <div className="timeline-pill-header">
                  <span className="type-mono-tag" style={{ color: 'var(--fg-3)' }}>
                    Cấu trúc kịch bản (bấm từng nhịp để tua nhanh)
                  </span>
                  <span className="type-mono-tag" id="active-beat-readout" ref={activeBeatReadoutRef} style={{ color: 'var(--accent)' }}>
                    HOOK · 0–3S
                  </span>
                </div>
                <div
                  className="timeline-pill"
                  id="timeline-progress-pill"
                  ref={timelinePillRef}
                  role="progressbar"
                  aria-label="Tiến độ các nhịp nội dung video"
                  aria-valuemin={0}
                  aria-valuemax={4}
                  aria-valuenow={1}
                >
                  {activeVariant.beats.map((beat, idx) => (
                    <button
                      key={`${activeVariant.id}-${beat.id}`}
                      ref={(el) => {
                        beatBtnRefs.current[idx] = el;
                      }}
                      type="button"
                      className="timeline-pill__beat"
                      data-beat-index={idx}
                      title={`Tua đến nhịp ${beat.label} (${beat.startSec}s – ${beat.endSec}s)`}
                      onClick={() => {
                        if (loopHookOnly && idx > 0) setLoopHookOnly(false);
                        seekVideo(beat.startSec, true);
                      }}
                    >
                      <span
                        ref={(el) => {
                          beatFillRefs.current[idx] = el;
                        }}
                        className="timeline-pill__fill"
                        aria-hidden="true"
                      />
                      <span className="timeline-pill__gloss" aria-hidden="true" />
                      <span className="timeline-pill__label">{beat.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="ratio-caption">
                <span id="ratio-note-text">{currentMedia.note}</span>
                <a
                  id="download-mp4-link"
                  href={currentMedia.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Mở file MP4 gốc ↗
                </a>
              </div>
            </div>
          </div>

          {/* CỤM B: VARIANT MATRIX + 3S HOOK LIVE PREVIEW */}
          <div className="controls-col">
            <div>
              <div className="cluster-head">
                <h3 className="cluster-head__title">Ma trận biến thể theo nhóm bán hàng</h3>
                <span className="type-mono-tag" style={{ color: 'var(--fg-3)' }}>
                  6 BẢN TIÊU BIỂU
                </span>
              </div>
              <div className="variant-groups" id="variant-matrix">
                {VARIANT_GROUPS.map((group) => (
                  <div key={group.id} className="variant-group">
                    <div className="variant-group__header">
                      <div className="variant-group__title">
                        <span className="variant-group__code">{group.code}</span>
                        <span>{group.title}</span>
                      </div>
                      <span className="variant-group__sub">{group.subtitle}</span>
                    </div>
                    <div className="variant-list">
                      {group.variantIds.map((vId) => {
                        const v = VARIANTS[vId];
                        const active = vId === activeVariantId;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            className={`variant-row${active ? ' is-active' : ''}`}
                            data-variant-id={v.id}
                            onClick={() => handleSelectVariant(v.id, true)}
                          >
                            <img
                              className="variant-row__thumb"
                              src={v.posterUrl}
                              alt={`Thumbnail ${v.code}`}
                              loading="lazy"
                            />
                            <div className="variant-row__meta">
                              <div className="variant-row__top">
                                <span className="variant-row__id">{v.code.toUpperCase()}</span>
                                <span className="variant-row__hook">{v.hookLabel}</span>
                              </div>
                              <div className="variant-row__title">{v.title}</div>
                              <div className="variant-row__desc">{v.shortDesc}</div>
                            </div>
                            <span className="variant-row__badge">{v.badge}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="hook-playground">
              <div className="cluster-head">
                <h3 className="cluster-head__title">Thử đổi Hook 3 giây đầu (1-Click)</h3>
                <span className="type-mono-tag" style={{ color: 'var(--accent)' }}>
                  LIVE PREVIEW · 3S HOOK
                </span>
              </div>

              <div
                className="hook-preset-menu"
                id="hook-pills"
                role="group"
                aria-label="Chọn nhanh 3 nhóm Hook ngành siêu thị"
              >
                {HOOK_QUICK_PRESETS.map((preset) => {
                  const active = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`kfm-preset-btn${active ? ' is-active' : ''}`}
                      data-preset-id={preset.id}
                      data-theme={preset.theme}
                      aria-pressed={active}
                      onClick={() => {
                        setActivePresetId(preset.id);
                        setCustomTitle(preset.eyebrow);
                        setCustomOffer(preset.offer);
                        setCustomSubline(preset.subline);
                        setCustomTagSymbol(preset.tagSymbol);
                        setCustomTheme(preset.theme);
                        handleSelectVariant(preset.variantId, false, false);
                      }}
                    >
                      <span className="kfm-mini-frame">
                        <span className="kfm-mini-chevrons" aria-hidden="true">›</span>
                        <span className="kfm-mini-core">
                          <span className="kfm-mini-gloss" aria-hidden="true" />
                          <span className="kfm-mini-eyebrow">{preset.label}</span>
                          <span className="kfm-mini-offer">{preset.offer}</span>
                        </span>
                        <span className="kfm-mini-chevrons" aria-hidden="true">‹</span>
                      </span>
                      <span className="kfm-mini-sub">
                        {preset.variantId.toUpperCase()} · {preset.eyebrow}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="hook-inputs">
                <div className="field-group">
                  <label htmlFor="hook-title-input">Tiêu đề chiến dịch trên Hook</label>
                  <input
                    id="hook-title-input"
                    className="field-input"
                    type="text"
                    maxLength={36}
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="VD: ĐI CHỢ TIỆC CUỐI NĂM"
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="hook-offer-input">Mức giảm / Giá sốc</label>
                  <input
                    id="hook-offer-input"
                    className="field-input"
                    type="text"
                    maxLength={14}
                    value={customOffer}
                    onChange={(e) => setCustomOffer(e.target.value)}
                    placeholder="VD: TỪ 9.9K"
                  />
                </div>
              </div>

              <div className="hook-preview-card" id="hook-preview-card" data-theme={customTheme}>
                <div className="hook-preview-card__top">
                  <div className="hook-preview-brand">
                    <span className="hook-preview-brand-mark">KINGFOODMART</span>
                    <span>Xem trước thẻ Hook</span>
                  </div>
                  <span className="type-mono-tag" id="hook-preview-tag" style={{ color: 'var(--accent)' }}>
                    LIVE PREVIEW · 3S HOOK
                  </span>
                </div>

                <div className="kfm-banner-wrap">
                  <span
                    className="kfm-breakout-tag kfm-breakout-tag--tl"
                    id="hook-tag-tl"
                    data-compact={customTagSymbol.length > 1 ? 'true' : 'false'}
                    aria-hidden="true"
                  >
                    {customTagSymbol}
                  </span>
                  <span
                    className="kfm-breakout-tag kfm-breakout-tag--br"
                    id="hook-tag-br"
                    data-compact={customTagSymbol.length > 1 ? 'true' : 'false'}
                    aria-hidden="true"
                  >
                    {customTagSymbol}
                  </span>

                  <div className="kfm-pill-frame">
                    <div className="kfm-chevrons kfm-chevrons--left" aria-hidden="true">
                      <span>›</span><span>›</span>
                    </div>

                    <div className="kfm-pill-core">
                      <div className="kfm-pill-gloss" aria-hidden="true" />
                      <div className="kfm-eyebrow-pill" id="hook-preview-eyebrow">{cleanTitle}</div>
                      <div
                        className="kfm-offer-3d"
                        id="hook-preview-offer"
                        data-len={cleanOffer.length > 8 ? 'long' : 'short'}
                      >
                        {cleanOffer}
                      </div>
                    </div>

                    <div className="kfm-chevrons kfm-chevrons--right" aria-hidden="true">
                      <span>‹</span><span>‹</span>
                    </div>
                  </div>

                  <div className="kfm-voucher-chip">
                    <span className="kfm-voucher-star" aria-hidden="true">★</span>
                    <span id="hook-preview-subline">{customSubline}</span>
                    <span className="kfm-voucher-star" aria-hidden="true">★</span>
                  </div>
                </div>

                <p className="hook-preview-caption">
                  Xem trước trực tiếp bố cục 3 giây đầu — xuất file MP4 hoàn chỉnh trong 5–10 phút.
                </p>
              </div>

              <div className="hook-action-row">
                <button
                  type="button"
                  id="copy-hook-config-btn"
                  className={`ctrl-btn hook-copy-btn${copiedHook ? ' is-copied' : ''}`}
                  onClick={handleCopyHook}
                >
                  <span id="copy-hook-config-label">
                    {copiedHook ? 'Đã sao chép' : 'Sao chép cấu hình Hook này'}
                  </span>
                </button>

                <button
                  type="button"
                  id="run-custom-campaign-btn"
                  className="btn-roll btn-roll--accent hook-run-btn"
                  onClick={() => {
                    setBriefOpen(true);
                    window.setTimeout(() => {
                      briefDrawerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }, 60);
                  }}
                >
                  <span className="btn-roll__fill" aria-hidden="true" />
                  <span className="btn-roll__icon" aria-hidden="true">▶</span>
                  <span className="btn-roll__viewport">
                    <span className="btn-roll__track">
                      <span>Chạy thử với dữ liệu chiến dịch của bạn</span>
                      <span aria-hidden="true">Chạy thử với dữ liệu chiến dịch của bạn</span>
                    </span>
                  </span>
                </button>
              </div>

              <div
                ref={briefDrawerRef}
                className={`glass-panel campaign-brief-drawer${briefOpen ? ' is-open' : ''}`}
                id="campaign-brief-drawer"
                aria-live="polite"
              >
                <div className="campaign-brief-drawer__head">
                  <span className="type-mono-tag" style={{ color: 'var(--accent)' }}>
                    ✓ ĐÃ KHÓA CẤU HÌNH CHẠY THỬ
                  </span>
                  <button
                    type="button"
                    id="close-brief-drawer"
                    className="type-mono-tag"
                    style={{ color: 'var(--fg-3)' }}
                    onClick={() => setBriefOpen(false)}
                  >
                    ĐÓNG ✕
                  </button>
                </div>
                <p className="campaign-brief-drawer__body" id="campaign-brief-summary">
                  Mẫu nền: <strong>{activeVariant.code.toUpperCase()} ({activeVariant.hookLabel})</strong> · Nhóm Hook: <strong>{activePreset ? activePreset.label : 'Tùy chỉnh'}</strong> · Tiêu đề: <strong>{cleanTitle}</strong> · Điểm nhấn giá: <strong>{cleanOffer}</strong> · Tỷ lệ xuất đồng bộ: <strong>9:16, 4:5, 1:1</strong> · Thời gian dự kiến: <strong>5 – 10 phút</strong>.
                </p>
                <div className="campaign-brief-drawer__actions">
                  <button
                    type="button"
                    id="copy-brief-btn"
                    className="ctrl-btn is-active"
                    onClick={handleCopyBrief}
                  >
                    {copiedBrief ? '✓ Đã sao chép tóm tắt' : 'Sao chép tóm tắt gửi team'}
                  </button>
                  <a href="#contact" className="ctrl-btn">Đặt lịch chạy thử ↗</a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
