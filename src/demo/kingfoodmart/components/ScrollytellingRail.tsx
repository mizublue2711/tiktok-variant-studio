import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  BRAND_LOGO_URL,
  CART_SEQUENCE_URLS,
  HOOK05_BANNER_URL,
  HOOK05_STORE_BG_TALL_URL,
  RAIL_STEPS,
} from '../data';
import { AlphaSequenceCanvas } from './AlphaSequenceCanvas';
import { useDemoLocale } from '../i18n/context';

export interface ScrollytellingRailProps {
  isActive: boolean;
  reducedMotion: boolean;
}

const RULER_TICKS = Array.from({ length: 21 }, (_, idx) => idx); // 0%, 5%, ..., 100%

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function buildSerratedPoints(width: number, tooth: number): string {
  const teethCount = Math.floor(width / tooth);
  const pts: string[] = [];
  for (let i = 0; i <= teethCount; i++) {
    const x = (i * width) / teethCount;
    const y = i % 2 === 0 ? 0 : 10;
    pts.push(`${x.toFixed(1)},${y}`);
  }
  return `0,0 ${width},0 ${pts.reverse().join(' ')}`;
}

const RECEIPT_SVG_W = 340;
const RECEIPT_SERRATED = buildSerratedPoints(RECEIPT_SVG_W, 14);

export const ScrollytellingRail: React.FC<ScrollytellingRailProps> = ({
  isActive,
  reducedMotion,
}) => {
  const { t } = useDemoLocale();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const bgContainerRef = useRef<HTMLDivElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);

  // Discrete boundary state ONLY (never updated per pixel)
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4>(1);
  const [progressPct, setProgressPct] = useState<number>(0);

  const maxPanYMV = useMotionValue<number>(0);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    mass: 0.35,
  });

  // Measure actual rendered tall-BG height vs sticky container height via ResizeObserver
  useEffect(() => {
    const measure = () => {
      const container = bgContainerRef.current;
      const img = bgImgRef.current;
      if (!container || !img) return;
      const vh = container.getBoundingClientRect().height;
      const imgH = img.getBoundingClientRect().height;
      const nextMax = Math.max(0, Math.round(imgH - vh));
      maxPanYMV.set(nextMax);
      img.dataset.maxPanY = String(nextMax);
    };

    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro && bgContainerRef.current) ro.observe(bgContainerRef.current);
    if (ro && bgImgRef.current) ro.observe(bgImgRef.current);
    window.addEventListener('resize', measure);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [maxPanYMV, isActive, reducedMotion]);

  // ── GPU Vertical Pan (0.00 -> 0.70): top peach sky -> storefront -> locked blue floor ──
  const bgY = useTransform(
    [smoothProgress, maxPanYMV],
    (latest) => {
      const p = clamp(Number(latest[0] ?? 0), 0, 1);
      const maxPan = Math.max(0, Number(latest[1] ?? 0));
      const panT = clamp(p / 0.7, 0, 1);
      const y = -panT * maxPan;
      if (bgImgRef.current) {
        bgImgRef.current.dataset.bgPanY = String(Math.round(y));
      }
      return y;
    }
  );

  // ── Nấc 1 (0% -> 25%): Parting Headline centered in peach sky zone ──
  const leftHeadlineX = useTransform(smoothProgress, [0.16, 0.36], ['0vw', '-42vw'], { clamp: true });
  const rightHeadlineX = useTransform(smoothProgress, [0.16, 0.36], ['0vw', '42vw'], { clamp: true });
  const headlineOpacity = useTransform(smoothProgress, [0.0, 0.16, 0.28, 0.36], [1, 1, 0.35, 0], {
    clamp: true,
  });
  const headlineMetaOpacity = useTransform(smoothProgress, [0.0, 0.14, 0.22], [1, 1, 0], {
    clamp: true,
  });

  // ── Nấc 2 & 3 (25% -> 75%): Cart rises while 7 products fall & GiftBox opens on blue floor ──
  const cartSeqProgress = useTransform(smoothProgress, [0.25, 0.75], [0, 1], { clamp: true });
  const cartStageOpacity = useTransform(smoothProgress, [0.22, 0.28], [0, 1], { clamp: true });
  const cartStageY = useTransform(smoothProgress, [0.22, 0.42], [72, 0], { clamp: true });

  // ── Nấc 2/3 Minimal Side Spec Chips hugged close to the cart ──
  const dropChipLeftOpacity = useTransform(
    smoothProgress,
    [0.36, 0.42, 0.56, 0.62],
    [0, 1, 1, 0],
    { clamp: true }
  );
  const dropChipLeftX = useTransform(
    smoothProgress,
    [0.36, 0.42, 0.56, 0.62],
    [-26, 0, 0, -22],
    { clamp: true }
  );
  const dropChipRightOpacity = useTransform(
    smoothProgress,
    [0.54, 0.6, 0.7, 0.75],
    [0, 1, 1, 0],
    { clamp: true }
  );
  const dropChipRightX = useTransform(
    smoothProgress,
    [0.54, 0.6, 0.7, 0.75],
    [26, 0, 0, 22],
    { clamp: true }
  );

  // ── Nấc 4 (75% -> 100%): Enlarged UI overlays hugged tighter around the cart on blue floor ──
  const headerBarY = useTransform(smoothProgress, [0.75, 0.81], [-72, 0], { clamp: true });
  const headerBarOpacity = useTransform(smoothProgress, [0.75, 0.8], [0, 1], { clamp: true });

  const bannerScale = useTransform(smoothProgress, [0.77, 0.85], [0.78, 1], { clamp: true });
  const bannerY = useTransform(smoothProgress, [0.77, 0.85], [-16, 0], { clamp: true });
  const bannerOpacity = useTransform(smoothProgress, [0.77, 0.83], [0, 1], { clamp: true });

  const receiptX = useTransform(smoothProgress, [0.79, 0.87], [84, 0], { clamp: true });
  const receiptOpacity = useTransform(smoothProgress, [0.79, 0.85], [0, 1], { clamp: true });

  // ── Vertical / Mobile Ruler continuous fill ──
  const rulerScaleY = useTransform(smoothProgress, [0, 1], [0, 1]);
  const rulerScaleX = useTransform(smoothProgress, [0, 1], [0, 1]);

  useMotionValueEvent(smoothProgress, 'change', (v) => {
    const p = clamp(v, 0, 1);
    const nextStep: 1 | 2 | 3 | 4 = p < 0.25 ? 1 : p < 0.5 ? 2 : p < 0.75 ? 3 : 4;
    setActiveStep((prev) => (prev !== nextStep ? nextStep : prev));

    const nextPct = Math.round(p * 100);
    setProgressPct((prev) => (prev !== nextPct ? nextPct : prev));
  });

  const activeStepCopy = t.rail.steps[activeStep];

  // Reduced-motion static fallback: locked cleanly on 50/50 storefront + blue floor
  if (reducedMotion) {
    return (
      <section
        className="scroll-rail scroll-rail--static"
        aria-label={t.rail.ariaLabelStatic}
        data-active-step="4"
      >
        <div className="rail-static-stage">
          <div className="rail-bg rail-bg--static" aria-hidden="true">
            <img
              src={HOOK05_STORE_BG_TALL_URL}
              alt=""
              className="rail-bg__img rail-bg__img--static"
            />
            <div className="rail-bg__scrim" />
          </div>
          <div className="rail-static-inner layout-shell">
            <div className="type-mono-tag" style={{ color: 'var(--accent)' }}>
              {t.rail.staticMeta}
            </div>
            <h2 className="rail-static-title">
              {t.rail.staticTitle}
            </h2>
            <div className="rail-static-cart">
              <AlphaSequenceCanvas
                frames={CART_SEQUENCE_URLS}
                progress={cartSeqProgress}
                maxDpr={2}
                priorityCount={1}
                concurrency={2}
                useImageBitmap={false}
                reducedMotion
                staticFrameIndex={CART_SEQUENCE_URLS.length - 1}
                className="rail-cart-canvas"
                ariaLabel={t.rail.staticCartAria}
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={trackRef}
      className="scroll-rail"
      aria-label={t.rail.ariaLabel}
      data-active-step={activeStep}
      data-progress-pct={progressPct}
    >
      <div className="scroll-rail__sticky">
        {/* ─── LỚP 0: TALL FULL-BG VERTICAL PAN (GPU translate3d, zero bottom crop) ─── */}
        <div ref={bgContainerRef} className="rail-bg" aria-hidden="true">
          <motion.img
            ref={bgImgRef}
            src={HOOK05_STORE_BG_TALL_URL}
            alt=""
            className="rail-bg__img"
            style={{ y: bgY }}
            onLoad={() => {
              const container = bgContainerRef.current;
              const img = bgImgRef.current;
              if (!container || !img) return;
              const nextMax = Math.max(
                0,
                Math.round(img.getBoundingClientRect().height - container.getBoundingClientRect().height)
              );
              maxPanYMV.set(nextMax);
              img.dataset.maxPanY = String(nextMax);
            }}
          />
          <div className="rail-bg__scrim" />
        </div>

        {/* ─── LỚP 1: NẤC 1 -> NẤC 2 SCROLL PARTING HEADLINE ─── */}
        <div className="parting-headline" aria-hidden={activeStep >= 3}>
          <motion.div
            className="parting-headline__meta type-mono-tag"
            style={{ opacity: headlineMetaOpacity }}
          >
            <span className="ac-rec-dot" aria-hidden="true" />
            <span>{t.rail.partingMeta}</span>
          </motion.div>

          <div className="parting-headline__row">
            <motion.span
              className="parting-headline__half parting-headline__left"
              style={{ x: leftHeadlineX, opacity: headlineOpacity }}
            >
              {t.rail.partingLeft}
            </motion.span>
            <motion.span
              className="parting-headline__divider"
              style={{ opacity: headlineMetaOpacity }}
              aria-hidden="true"
            >
              /
            </motion.span>
            <motion.span
              className="parting-headline__half parting-headline__right"
              style={{ x: rightHeadlineX, opacity: headlineOpacity }}
            >
              {t.rail.partingRight}
            </motion.span>
          </div>
        </div>

        {/* ─── LỚP 2: NẤC 2 & 3 CLEAN RGBA 3D CART CANVAS (NO HEADER/BANNER/BILL) ─── */}
        <motion.div
          className="rail-cart-stage"
          style={{ opacity: cartStageOpacity, y: cartStageY }}
        >
          {isActive && (
            <AlphaSequenceCanvas
              frames={CART_SEQUENCE_URLS}
              progress={cartSeqProgress}
              maxDpr={2}
              priorityCount={32}
              concurrency={4}
              useImageBitmap={false}
              reducedMotion={false}
              className="rail-cart-canvas"
              ariaLabel={t.rail.liveCartAria}
            />
          )}
        </motion.div>

        {/* ─── LỚP 3: NẤC 2/3 MINIMAL SIDE SPEC CHIPS ─── */}
        <motion.div
          className="rail-drop-chip rail-drop-chip--left"
          style={{ opacity: dropChipLeftOpacity, x: dropChipLeftX }}
          aria-hidden={activeStep < 2 || activeStep > 3}
        >
          <span className="rail-drop-chip__val">-40%</span>
          <span className="rail-drop-chip__label">{t.rail.chipLeftLabel}</span>
        </motion.div>

        <motion.div
          className="rail-drop-chip rail-drop-chip--right"
          style={{ opacity: dropChipRightOpacity, x: dropChipRightX }}
          aria-hidden={activeStep !== 3}
        >
          <span className="rail-drop-chip__val">-50%</span>
          <span className="rail-drop-chip__label">{t.rail.chipRightLabel}</span>
        </motion.div>

        {/* ─── LỚP 4: NẤC 4 ENLARGED UI OVERLAYS HUGGED CLOSE TO THE CART ─── */}
        <div className="rail-ui-layer" aria-hidden={activeStep !== 4}>
          {/* Top Brand Bar: KINGFOODMART · DEAL */}
          <motion.div
            className="rail-ui-header"
            style={{ y: headerBarY, opacity: headerBarOpacity }}
          >
            <div className="rail-ui-header__pill">
              <img
                src={BRAND_LOGO_URL}
                alt="Kingfoodmart"
                className="rail-ui-header__logo"
              />
              <span className="rail-ui-header__deal">{t.rail.uiDealLabel}</span>
            </div>
          </motion.div>

          {/* Original KFM-Hook-05 PromoKineticBanner rendered crisp RGBA WebP */}
          <motion.div
            className="rail-ui-banner"
            style={{ scale: bannerScale, y: bannerY, opacity: bannerOpacity }}
          >
            <img
              src={HOOK05_BANNER_URL}
              alt={t.rail.uiBannerAlt}
              className="rail-ui-banner__img"
            />
          </motion.div>

          {/* Larger Thermal Receipt Bill hugged closely beside the right rim of the cart */}
          <motion.div
            className="rail-ui-receipt"
            style={{ x: receiptX, opacity: receiptOpacity }}
          >
            <div className="rail-receipt-card">
              <div className="rail-receipt-card__head">{t.rail.receiptHead}</div>
              <div className="rail-receipt-card__list">
                {t.rail.receiptItems.map((item) => (
                  <div key={item.label} className="rail-receipt-card__row">
                    <span>{item.label}</span>
                    <strong>{item.price}</strong>
                  </div>
                ))}
              </div>
              <div className="rail-receipt-card__total">
                <span>{t.rail.receiptTotalLabel}</span>
                <strong>{t.rail.receiptTotalValue}</strong>
              </div>
            </div>
            <svg
              className="rail-receipt-card__teeth"
              viewBox={`0 0 ${RECEIPT_SVG_W} 11`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <polygon points={RECEIPT_SERRATED} fill="#FFFDF7" />
            </svg>
          </motion.div>
        </div>

        {/* ─── LỚP 5A: DESKTOP VERTICAL SCROLL RULER (0% -> 100%, LEFT EDGE) ─── */}
        <aside className="scroll-ruler" aria-label={t.rail.rulerAriaLabel}>
          <div className="scroll-ruler__pct type-mono-tag">
            {String(progressPct).padStart(2, '0')}%
          </div>

          <div className="scroll-ruler__body">
            <div className="scroll-ruler__track" aria-hidden="true">
              <motion.div
                className="scroll-ruler__fill"
                style={{ scaleY: rulerScaleY, transformOrigin: 'top center' }}
              />
              {RULER_TICKS.map((tick) => {
                const isMajor = tick % 5 === 0;
                return (
                  <span
                    key={tick}
                    className={`scroll-ruler__tick${isMajor ? ' is-major' : ''}`}
                    style={{ top: `${tick * 5}%` }}
                  />
                );
              })}
            </div>

            <ol className="scroll-ruler__steps">
              {RAIL_STEPS.map((step) => {
                const stepCopy = t.rail.steps[step.id];
                const isCurrent = step.id === activeStep;
                const isPassed = step.id < activeStep;
                return (
                  <li
                    key={step.id}
                    className={`scroll-ruler__step${isCurrent ? ' is-active' : ''}${isPassed ? ' is-passed' : ''}`}
                    style={{ top: `${step.start * 100}%` }}
                    data-ruler-step={step.id}
                  >
                    <span className="scroll-ruler__dot" aria-hidden="true" />
                    <span className="scroll-ruler__text">
                      <span className="scroll-ruler__code">{stepCopy.code}</span>
                      <span className="scroll-ruler__label">{stepCopy.label}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>

        {/* ─── LỚP 5B: MOBILE COMPACT TOP RULER (<= 768px) ─── */}
        <div className="scroll-ruler-mobile" aria-hidden="true">
          <div className="scroll-ruler-mobile__row">
            <span className="scroll-ruler-mobile__active">
              <strong>{activeStepCopy.code}</strong> · {activeStepCopy.label}
            </span>
            <span className="scroll-ruler-mobile__pct">
              {String(progressPct).padStart(2, '0')}%
            </span>
          </div>
          <div className="scroll-ruler-mobile__bar">
            <motion.div
              className="scroll-ruler-mobile__fill"
              style={{ scaleX: rulerScaleX, transformOrigin: 'left center' }}
            />
          </div>
          <div className="scroll-ruler-mobile__dots">
            {RAIL_STEPS.map((step) => {
              const stepCopy = t.rail.steps[step.id];
              return (
                <span
                  key={step.id}
                  className={`scroll-ruler-mobile__chip${step.id === activeStep ? ' is-active' : ''}`}
                >
                  0{step.id} {stepCopy.shortLabel}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
