import React from 'react';

export interface JellySubtitleWord {
  word: string;
  startProgress: number;
  endProgress: number;
}

export interface JellySubtitleBarProps {
  text?: string;
  words?: Array<JellySubtitleWord>;
  progress: number;
  accentColor?: string;
  fontSize?: number;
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

export const JellySubtitleBar: React.FC<JellySubtitleBarProps> = ({
  text,
  words,
  progress,
  accentColor = 'var(--cap-accent-primary, #00E5FF)',
  fontSize = 44,
  className,
  style,
}) => {
  const p = clamp01(progress);
  const barSpring = evaluateJellySpring(Math.min(1, p * 3.5));
  const barOpacity = clamp01(p * 6);
  const barTranslateY = (1 - barSpring) * 18;

  const hasWords = Array.isArray(words) && words.length > 0;

  return (
    <div
      className={className}
      style={{
        display: 'inline-flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        maxWidth: 880,
        padding: '18px 34px',
        borderRadius: 28,
        background:
          'linear-gradient(135deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.04) 100%), rgba(15, 18, 28, 0.45)',
        backdropFilter: JELLY_BACKDROP,
        WebkitBackdropFilter: JELLY_BACKDROP,
        border: '1.5px solid rgba(255, 255, 255, 0.34)',
        boxShadow:
          'inset 0 2px 3px rgba(255, 255, 255, 0.55), inset 0 -4px 8px rgba(0, 0, 0, 0.28), 0 16px 36px rgba(0, 0, 0, 0.32)',
        boxSizing: 'border-box',
        textAlign: 'center',
        opacity: barOpacity,
        transform: `translate3d(0, ${barTranslateY.toFixed(2)}px, 0)`,
        position: 'relative',
        overflow: 'hidden',
        fontFamily:
          'var(--cap-font-display, "Inter", -apple-system, BlinkMacSystemFont, sans-serif)',
        ...style,
      }}
    >
      {/* Subtle inner top jelly rim highlight */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 2,
          left: 20,
          right: 20,
          height: '32%',
          borderRadius: 999,
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.20) 0%, rgba(255,255,255,0) 100%)',
          pointerEvents: 'none',
        }}
      />

      {hasWords ? (
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            columnGap: Math.round(fontSize * 0.28),
            rowGap: Math.round(fontSize * 0.14),
            lineHeight: 1.24,
          }}
        >
          {words.map((item, idx) => {
            const span = Math.max(0.001, item.endProgress - item.startProgress);
            const isActive =
              p >= item.startProgress && p <= item.endProgress;
            const isSpoken = p > item.endProgress;
            const localP = isActive
              ? clamp01((p - item.startProgress) / span)
              : isSpoken
                ? 1
                : 0;
            const bounce = isActive
              ? evaluateJellySpring(Math.min(1, localP * 1.6))
              : 0;
            const wordScale = isActive ? 1 + 0.1 * bounce : 1;
            const wordShiftY = isActive ? -5 * bounce : 0;

            return (
              <span
                key={`${idx}-${item.word}`}
                style={{
                  display: 'inline-block',
                  padding: isActive ? '2px 10px' : '2px 2px',
                  borderRadius: 12,
                  fontSize,
                  fontWeight: isActive ? 900 : 700,
                  letterSpacing: '-0.02em',
                  color: isActive
                    ? '#FFFFFF'
                    : isSpoken
                      ? 'var(--cap-text-primary, #FFFFFF)'
                      : 'rgba(255, 255, 255, 0.68)',
                  background: isActive
                    ? `color-mix(in srgb, ${accentColor} 42%, rgba(255,255,255,0.14))`
                    : 'transparent',
                  boxShadow: isActive
                    ? `inset 0 1px 2px rgba(255,255,255,0.68), 0 0 16px color-mix(in srgb, ${accentColor} 58%, transparent)`
                    : 'none',
                  textShadow: isActive
                    ? `0 2px 12px rgba(0, 0, 0, 0.55), 0 0 16px color-mix(in srgb, ${accentColor} 65%, transparent)`
                    : '0 2px 10px rgba(0, 0, 0, 0.65)',
                  transform: `translate3d(0, ${wordShiftY.toFixed(2)}px, 0) scale(${wordScale.toFixed(4)})`,
                  transformOrigin: 'center center',
                }}
              >
                {item.word}
              </span>
            );
          })}
        </div>
      ) : (
        <span
          style={{
            position: 'relative',
            zIndex: 1,
            fontSize,
            fontWeight: 800,
            lineHeight: 1.24,
            letterSpacing: '-0.02em',
            color: 'var(--cap-text-primary, #FFFFFF)',
            textShadow: '0 2px 12px rgba(0, 0, 0, 0.62)',
          }}
        >
          {text ?? ''}
        </span>
      )}
    </div>
  );
};

export default JellySubtitleBar;