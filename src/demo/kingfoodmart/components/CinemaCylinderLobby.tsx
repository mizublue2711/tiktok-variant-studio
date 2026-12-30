import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AspectRatioKey, LobbyItem, VariantId } from '../data';
import { useDemoLocale } from '../i18n/context';

export interface CinemaCylinderLobbyProps {
  items: readonly LobbyItem[];
  isActive: boolean;
  reducedMotion: boolean;
  onWatchFullClip: (variantId: VariantId, ratioKey: AspectRatioKey) => void;
}

const SLOT_COUNT = 12;
const ANGLE_STEP_DEG = 360 / SLOT_COUNT; // 30deg concave ring
const LOOP_CLIP_LIMIT_SEC = 3.5;

export const CinemaCylinderLobby: React.FC<CinemaCylinderLobbyProps> = ({
  items,
  isActive,
  reducedMotion,
  onWatchFullClip,
}) => {
  const { t } = useDemoLocale();
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const videoRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const hoveredRef = useRef<boolean>(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [spotlightItem, setSpotlightItem] = useState<LobbyItem>(items[0]);

  // Tile 8 finished variants across 12 slots so no identical variants sit adjacent
  const cylinderItems = useMemo(() => {
    if (items.length === 0) return [];
    return Array.from({ length: SLOT_COUNT }, (_, idx) => items[idx % items.length]);
  }, [items]);

  // Concave CSS 3D cylinder geometry expanded full-bleed across entire viewport width
  useEffect(() => {
    const carouselEl = carouselRef.current;
    if (!carouselEl || cylinderItems.length === 0) return;

    const applyCylinderGeometry = () => {
      const cardWidth = carouselEl.getBoundingClientRect().width;
      if (!Number.isFinite(cardWidth) || cardWidth <= 0) return;

      const gap = 0.045 * cardWidth;
      const minArcRadius = (cardWidth + gap) / (2 * Math.tan(Math.PI / SLOT_COUNT));
      const viewportRadius = window.innerWidth * 0.52;
      const radius = Math.max(minArcRadius, viewportRadius);

      slotRefs.current.forEach((slotEl, i) => {
        if (!slotEl) return;
        slotEl.style.transformOrigin = `50% 50% ${radius.toFixed(2)}px`;
        slotEl.style.transform = `translate3d(0, 0, ${(-radius).toFixed(2)}px) rotateY(${(-ANGLE_STEP_DEG * i).toFixed(3)}deg)`;
      });
    };

    applyCylinderGeometry();
    window.addEventListener('resize', applyCylinderGeometry);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(applyCylinderGeometry) : null;
    if (ro) ro.observe(carouselEl);
    return () => {
      window.removeEventListener('resize', applyCylinderGeometry);
      ro?.disconnect();
    };
  }, [cylinderItems.length]);

  // Smooth rAF auto-orbit (zero GSAP, zero per-frame React setState)
  useEffect(() => {
    const carouselEl = carouselRef.current;
    if (!carouselEl) return;

    if (reducedMotion || !isActive) {
      if (reducedMotion) {
        carouselEl.style.transform = 'rotateY(0deg)';
      }
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    let elapsedSec = 0;
    let spinDeg = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (!hoveredRef.current) {
        elapsedSec += dt;
        // 3s cubic ease-out intro sweep (0 -> 24deg) + smooth continuous orbit (5.5deg/s)
        const introT = Math.min(1, elapsedSec / 3.0);
        const introDeg = 24 * (1 - Math.pow(1 - introT, 3));
        spinDeg += 5.5 * dt;
        carouselEl.style.transform = `rotateY(${(introDeg + spinDeg).toFixed(3)}deg)`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [reducedMotion, isActive]);

  // Enforce RAM/GPU pause when outside viewport or reduced motion is enabled
  useEffect(() => {
    videoRefs.current.forEach((v, idx) => {
      if (!v) return;
      if (!isActive || reducedMotion) {
        v.pause();
        return;
      }
      // Keep only the first 6 distinct slots actively decoding/playing on mobile
      const shouldAutoPlay = idx < 8;
      if (shouldAutoPlay) {
        const p = v.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    });
  }, [isActive, reducedMotion]);

  const handleCardEnter = (idx: number, item: LobbyItem) => {
    hoveredRef.current = true;
    setHoveredIdx(idx);
    setSpotlightItem(item);
  };

  const handleCardLeave = () => {
    hoveredRef.current = false;
    setHoveredIdx(null);
  };

  const handleLoopTimeUpdate = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const v = e.currentTarget;
    if (v.currentTime >= LOOP_CLIP_LIMIT_SEC) {
      v.currentTime = 0;
    }
  };

  const spotlightCopy = t.lobby.items[spotlightItem.id] ?? {
    title: spotlightItem.title,
    tag: spotlightItem.tag,
    badge: spotlightItem.badge,
  };

  return (
    <section
      id="hero"
      className="lobby-section"
      aria-label={t.lobby.ariaLabel}
    >
      {/* Top Compact Editorial Header */}
      <div className="layout-shell lobby-header">
        <div className="lobby-badge type-mono-tag">
          <span className="ac-rec-dot" aria-hidden="true" />
          <span>{t.lobby.badgePrefix} · {spotlightCopy.tag}</span>
        </div>

        <h1 className="lobby-title">
          {t.lobby.titlePrefix}{' '}
          <span className="type-editorial-accent">{t.lobby.titleAccent}</span> {t.lobby.titleJoin}{' '}
          <span className="type-editorial-italic">{t.lobby.titleItalic}</span>
        </h1>

        <div className="lobby-metrics" role="list">
          {t.lobby.metrics.map((metric) => (
            <div key={metric.label} className="lobby-metric" role="listitem">
              <span className="lobby-metric__val">{metric.val}</span>
              <span className="lobby-metric__label">{metric.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Pure CSS 3D Full-Bleed Concave Cylinder Stage (No side vignettes) */}
      <div className="cylinder-viewport">
        <div className="cylinder-stage">
          <div
            ref={carouselRef}
            className="cylinder-carousel"
            data-slot-count={SLOT_COUNT}
          >
            {cylinderItems.map((item, idx) => {
              const isHovered = hoveredIdx === idx;
              const itemCopy = t.lobby.items[item.id] ?? {
                title: item.title,
                tag: item.tag,
                badge: item.badge,
              };
              return (
                <div
                  key={`${item.id}-${idx}`}
                  ref={(el) => {
                    slotRefs.current[idx] = el;
                  }}
                  className="cylinder-slot"
                >
                  <button
                    type="button"
                    className={`cylinder-card${isHovered ? ' is-hovered' : ''}`}
                    aria-label={`${itemCopy.title} — ${t.lobby.cardAriaSuffix}`}
                    data-variant-id={item.variantId}
                    data-ratio={item.ratioKey}
                    onMouseEnter={() => handleCardEnter(idx, item)}
                    onMouseLeave={handleCardLeave}
                    onFocus={() => handleCardEnter(idx, item)}
                    onBlur={handleCardLeave}
                    onTouchStart={() => handleCardEnter(idx, item)}
                    onClick={() => onWatchFullClip(item.variantId, item.ratioKey)}
                  >
                    <video
                      ref={(el) => {
                        videoRefs.current[idx] = el;
                      }}
                      data-lobby-video="true"
                      src={item.videoUrl}
                      poster={item.posterUrl}
                      muted
                      playsInline
                      loop
                      autoPlay={!reducedMotion && isActive && idx < 8}
                      preload="metadata"
                      onTimeUpdate={handleLoopTimeUpdate}
                      className="cylinder-card__video"
                    />

                    {/* Corner micro tag visible passively */}
                    <div className="cylinder-card__corner">
                      <span>{itemCopy.tag}</span>
                    </div>

                    {/* Hover / Touch / Focus Pause Overlay */}
                    <div className={`cylinder-card__overlay${isHovered ? ' is-visible' : ''}`}>
                      <div className="cylinder-card__badge">{itemCopy.badge}</div>
                      <div className="cylinder-card__info">
                        <div className="cylinder-card__title">{itemCopy.title}</div>
                        <span className="cylinder-card__cta">{t.lobby.cardCta}</span>
                      </div>
                    </div>
                  </button>

                  {/* Poster-backed static floor reflection (zero duplicate <video>) */}
                  <div className="cylinder-reflection" aria-hidden="true">
                    <img
                      src={item.posterUrl}
                      alt=""
                      loading="lazy"
                      className="cylinder-reflection__img"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Subtle Bottom Scroll Cue */}
      <div className="layout-shell lobby-footer">
        <a href="#scrollytelling" className="lobby-scroll-cue">
          <span className="lobby-scroll-cue__line" aria-hidden="true" />
          <span className="type-mono-tag">{t.lobby.scrollCue}</span>
        </a>
        <a href="#playground" className="lobby-skip-inline type-mono-tag">
          {t.lobby.skipInline}
        </a>
      </div>
    </section>
  );
};
