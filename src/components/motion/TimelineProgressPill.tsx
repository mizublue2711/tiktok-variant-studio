import React from 'react';

export interface TimelineBeat {
  id: string;
  label: string;
}

export interface TimelineProgressPillProps {
  beats: Array<TimelineBeat>;
  activeIndex: number;
  beatProgress: number;
  accentColor?: string;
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

export const TimelineProgressPill: React.FC<TimelineProgressPillProps> = ({
  beats,
  activeIndex,
  beatProgress,
  accentColor = 'var(--cap-accent-primary, #00E5FF)',
  className,
  style,
}) => {
  const clampedBeatProgress = clamp01(beatProgress);
  const safeBeats = beats.length > 0 ? beats : [{ id: 'default', label: '01' }];
  const clampedActive = Math.max(0, Math.min(safeBeats.length - 1, activeIndex));
  const swellSpring = evaluateJellySpring(Math.min(1, clampedBeatProgress * 2.2));
  const activeScale = 1 + 0.045 * swellSpring;
  const activeFlexGrow = 1.15 + 0.65 * Math.min(1.15, swellSpring);

  return (
    <div
      className={className}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={safeBeats.length}
      aria-valuenow={clampedActive + 1}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        width: '100%',
        maxWidth: 880,
        padding: 10,
        borderRadius: 999,
        background:
          'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.06) 100%), rgba(15, 18, 28, 0.48)',
        backdropFilter: JELLY_BACKDROP,
        WebkitBackdropFilter: JELLY_BACKDROP,
        border: '1.5px solid rgba(255, 255, 255, 0.45)',
        boxShadow:
          'inset 0 2px 3px rgba(255, 255, 255, 0.80), inset 0 -4px 8px rgba(0, 0, 0, 0.22), 0 16px 36px rgba(0, 0, 0, 0.28)',
        boxSizing: 'border-box',
        fontFamily:
          'var(--cap-font-display, "Inter", -apple-system, BlinkMacSystemFont, sans-serif)',
        ...style,
      }}
    >
      {safeBeats.map((beat, index) => {
        const isCompleted = index < clampedActive;
        const isActive = index === clampedActive;
        const fillRatio = isCompleted ? 1 : isActive ? clampedBeatProgress : 0;

        return (
          <div
            key={beat.id}
            style={{
              position: 'relative',
              flexGrow: isActive ? activeFlexGrow : 1,
              flexShrink: 1,
              flexBasis: 0,
              minWidth: 0,
              height: 46,
              borderRadius: 999,
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 14px',
              boxSizing: 'border-box',
              background: isActive
                ? 'rgba(255, 255, 255, 0.16)'
                : isCompleted
                  ? 'rgba(255, 255, 255, 0.12)'
                  : 'rgba(255, 255, 255, 0.06)',
              border: isActive
                ? `1.5px solid color-mix(in srgb, ${accentColor} 85%, #FFFFFF)`
                : '1px solid rgba(255, 255, 255, 0.18)',
              boxShadow: isActive
                ? `inset 0 2px 3px rgba(255,255,255,0.65), 0 0 20px color-mix(in srgb, ${accentColor} 52%, transparent)`
                : 'inset 0 1px 2px rgba(255,255,255,0.28)',
              transform: isActive
                ? `scale(${activeScale.toFixed(4)})`
                : 'scale(1)',
              transformOrigin: 'center center',
            }}
          >
            {/* Inner deterministic progress fill */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 0,
                width: `${(fillRatio * 100).toFixed(3)}%`,
                borderRadius: 999,
                background: isActive
                  ? `linear-gradient(90deg, color-mix(in srgb, ${accentColor} 72%, rgba(255,255,255,0.25)) 0%, ${accentColor} 100%)`
                  : `color-mix(in srgb, ${accentColor} 55%, rgba(255,255,255,0.18))`,
                boxShadow:
                  isActive && fillRatio > 0.02
                    ? `inset 0 2px 3px rgba(255,255,255,0.72), 0 0 14px color-mix(in srgb, ${accentColor} 70%, transparent)`
                    : 'inset 0 1px 2px rgba(255,255,255,0.45)',
              }}
            />

            {/* Top glossy jelly highlight */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 2,
                left: 8,
                right: 8,
                height: '36%',
                borderRadius: 999,
                background:
                  'linear-gradient(180deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0) 100%)',
                pointerEvents: 'none',
              }}
            />

            <span
              style={{
                position: 'relative',
                zIndex: 1,
                color: isActive
                  ? 'var(--cap-text-primary, #FFFFFF)'
                  : isCompleted
                    ? 'rgba(255, 255, 255, 0.92)'
                    : 'rgba(255, 255, 255, 0.62)',
                fontSize: isActive ? 20 : 17,
                fontWeight: isActive ? 800 : 600,
                letterSpacing: '0.01em',
                lineHeight: 1,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                textShadow: isActive
                  ? '0 1px 8px rgba(0, 0, 0, 0.48)'
                  : '0 1px 4px rgba(0, 0, 0, 0.35)',
              }}
            >
              {beat.label}
            </span>
          </div>
        );
      })}
    </div>
  );
};

export default TimelineProgressPill;