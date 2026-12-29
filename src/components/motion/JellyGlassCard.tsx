import React from 'react';

export interface JellyGlassCardProps {
  title?: string;
  metricValue?: string;
  bullets?: string[];
  accentColor?: string;
  progress: number;
  variant?: 'compact' | 'hero' | 'metric';
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

const JELLY_SPRING_DEFAULT = {
  damping: 10,
  stiffness: 185,
  mass: 0.85,
  durationSeconds: 0.9,
} as const;

const JELLY_BACKDROP = 'blur(20px) saturate(165%)';
const JELLY_SURFACE =
  'linear-gradient(135deg, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0.08) 100%)';
const JELLY_RIM_SHADOW =
  'inset 0 2px 3px rgba(255, 255, 255, 0.80), inset 0 -4px 8px rgba(0, 0, 0, 0.22), 0 16px 36px rgba(0, 0, 0, 0.28)';

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function evaluateJellySpring(
  t: number,
  config = JELLY_SPRING_DEFAULT
): number {
  const p = clamp01(t);
  if (p === 0) return 0;
  const tau = p * config.durationSeconds;
  const omega0 = Math.sqrt(config.stiffness / config.mass);
  const zeta = config.damping / (2 * Math.sqrt(config.stiffness * config.mass));

  if (zeta < 1) {
    const root = Math.sqrt(1 - zeta * zeta);
    const omegaD = omega0 * root;
    const envelope = Math.exp(-zeta * omega0 * tau);
    return (
      1 -
      envelope * (Math.cos(omegaD * tau) + (zeta / root) * Math.sin(omegaD * tau))
    );
  }
  if (Math.abs(zeta - 1) < 1e-6) {
    return 1 - Math.exp(-omega0 * tau) * (1 + omega0 * tau);
  }
  const s = Math.sqrt(zeta * zeta - 1);
  const r1 = -omega0 * (zeta - s);
  const r2 = -omega0 * (zeta + s);
  return 1 - (r2 * Math.exp(r1 * tau) - r1 * Math.exp(r2 * tau)) / (r2 - r1);
}

export const JellyGlassCard: React.FC<JellyGlassCardProps> = ({
  title,
  metricValue,
  bullets,
  accentColor = 'var(--cap-accent-primary, #00E5FF)',
  progress,
  variant = 'hero',
  children,
  className,
  style,
}) => {
  const p = clamp01(progress);
  const springVal = evaluateJellySpring(p);
  const opacity = clamp01(p * 4.2);

  const overshootDelta = Math.max(0, springVal - 1);
  const baseScale = 0.86 + 0.14 * springVal;
  const scaleX = baseScale + overshootDelta * 0.08;
  const scaleY = baseScale - overshootDelta * 0.06;
  const translateY = (1 - springVal) * 48;

  // Specular highlight diagonal sweep across card surface (-45% -> 145%)
  const sweepPercent = -45 + p * 190;

  const isCompact = variant === 'compact';
  const isMetric = variant === 'metric';

  const padding = isCompact ? '28px 34px' : isMetric ? '40px 44px' : '44px 48px';
  const titleFontSize = isCompact ? 34 : isMetric ? 34 : 46;
  const metricFontSize = isMetric ? 96 : isCompact ? 56 : 78;

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: 880,
        borderRadius: 32,
        padding,
        overflow: 'hidden',
        boxSizing: 'border-box',
        background: `${JELLY_SURFACE}, linear-gradient(155deg, color-mix(in srgb, ${accentColor} 12%, rgba(16, 20, 32, 0.42)) 0%, rgba(12, 16, 28, 0.36) 100%)`,
        backdropFilter: JELLY_BACKDROP,
        WebkitBackdropFilter: JELLY_BACKDROP,
        border: '1.5px solid rgba(255, 255, 255, 0.45)',
        boxShadow: `${JELLY_RIM_SHADOW}, 0 0 32px color-mix(in srgb, ${accentColor} 18%, transparent)`,
        opacity,
        transform: `translate3d(0, ${translateY.toFixed(2)}px, 0) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`,
        transformOrigin: 'center center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: isMetric ? 'center' : 'flex-start',
        textAlign: isMetric ? 'center' : 'left',
        gap: isCompact ? 16 : 24,
        fontFamily:
          'var(--cap-font-display, "Inter", -apple-system, BlinkMacSystemFont, sans-serif)',
        ...style,
      }}
    >
      {/* Top 3D rim accent sheen */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 0,
          left: 24,
          right: 24,
          height: 3,
          borderRadius: 999,
          background: `linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.88) 50%, rgba(255,255,255,0) 100%)`,
          pointerEvents: 'none',
        }}
      />

      {/* Diagonal specular highlight sweep (~25deg slant) */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '-35%',
          bottom: '-35%',
          left: `${sweepPercent.toFixed(2)}%`,
          width: '42%',
          background:
            'linear-gradient(115deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.10) 32%, rgba(255,255,255,0.34) 50%, rgba(255,255,255,0.08) 68%, rgba(255,255,255,0) 100%)',
          transform: 'rotate(25deg)',
          pointerEvents: 'none',
        }}
      />

      {/* Ambient corner jelly glow */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: -90,
          right: -90,
          width: 260,
          height: 260,
          borderRadius: '50%',
          background: `radial-gradient(circle, color-mix(in srgb, ${accentColor} 38%, transparent) 0%, rgba(255,255,255,0) 70%)`,
          pointerEvents: 'none',
        }}
      />

      {/* Title */}
      {title ? (
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            color: isMetric
              ? 'var(--cap-text-muted, rgba(255, 255, 255, 0.88))'
              : 'var(--cap-text-primary, #FFFFFF)',
            fontSize: titleFontSize,
            fontWeight: isMetric ? 600 : 800,
            lineHeight: 1.15,
            letterSpacing: isMetric ? '0.02em' : '-0.025em',
            textTransform: isMetric ? 'uppercase' : 'none',
            textShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
          }}
        >
          {title}
        </div>
      ) : null}

      {/* Metric Hero Value */}
      {metricValue ? (
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            fontSize: metricFontSize,
            fontWeight: 900,
            lineHeight: 1.02,
            letterSpacing: '-0.04em',
            color: 'var(--cap-text-primary, #FFFFFF)',
            textShadow: `0 6px 24px rgba(0, 0, 0, 0.36), 0 0 28px color-mix(in srgb, ${accentColor} 58%, transparent)`,
          }}
        >
          <span
            style={{
              backgroundImage: `linear-gradient(135deg, #FFFFFF 0%, color-mix(in srgb, ${accentColor} 80%, #FFFFFF) 100%)`,
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
            }}
          >
            {metricValue}
          </span>
        </div>
      ) : null}

      {/* Optional Bullet List with deterministic stagger */}
      {bullets && bullets.length > 0 ? (
        <ul
          style={{
            position: 'relative',
            zIndex: 1,
            listStyle: 'none',
            margin: 0,
            padding: 0,
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: isCompact ? 12 : 16,
          }}
        >
          {bullets.map((item, idx) => {
            const start = Math.min(0.65, idx * 0.14);
            const localP = clamp01((p - start) / 0.35);
            const itemSpring = evaluateJellySpring(localP);
            const itemOpacity = clamp01(localP * 3.2);
            const itemShiftX = (1 - itemSpring) * -24;

            return (
              <li
                key={`${idx}-${item.slice(0, 12)}`}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 16,
                  opacity: itemOpacity,
                  transform: `translate3d(${itemShiftX.toFixed(2)}px, 0, 0)`,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    flexShrink: 0,
                    marginTop: 10,
                    width: 14,
                    height: 14,
                    borderRadius: 999,
                    background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.92) 0%, ${accentColor} 68%)`,
                    boxShadow: `0 0 12px ${accentColor}`,
                  }}
                />
                <span
                  style={{
                    color: 'var(--cap-text-primary, #FFFFFF)',
                    fontSize: isCompact ? 26 : 30,
                    fontWeight: 600,
                    lineHeight: 1.32,
                    textShadow: '0 2px 10px rgba(0, 0, 0, 0.32)',
                    textAlign: 'left',
                  }}
                >
                  {item}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}

      {/* Custom children slot */}
      {children ? (
        <div style={{ position: 'relative', zIndex: 1, width: '100%' }}>
          {children}
        </div>
      ) : null}
    </div>
  );
};

export default JellyGlassCard;