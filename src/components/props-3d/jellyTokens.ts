import type React from 'react';

export interface JellySpringConfig {
  /** Damping coefficient (underdamped jelly range: ~8..14) */
  damping: number;
  /** Spring stiffness coefficient */
  stiffness: number;
  /** Effective oscillating mass */
  mass: number;
  /** Physical simulation duration (seconds) mapped across normalized t in [0, 1] */
  durationSeconds?: number;
}

export interface JellySurfaceOptions {
  /** Base tint color (CSS color or var(--cap-*)) */
  accentColor?: string;
  /** Tint blend percentage (0..100) for translucent colored jelly */
  tintStrength?: number;
  /** Corner radius in px */
  borderRadius?: number;
  /** Optional glow halo strength (0..1) */
  glowStrength?: number;
}

export const JELLY_SAFE_ZONE = {
  canvasWidth: 1080,
  canvasHeight: 1920,
  minX: 80,
  maxX: 960,
  maxWidth: 880,
  minY: 140,
  maxY: 1580,
  zones: {
    topHud: { minY: 140, maxY: 320 },
    centerStage: { minY: 320, maxY: 1300 },
    subtitle: { minY: 1300, maxY: 1450 },
    footer: { minY: 1450, maxY: 1580 },
  },
} as const;

export const JELLY_COLORS = {
  accentFallback: 'var(--cap-accent-primary, #00E5FF)',
  secondaryFallback: 'var(--cap-accent-secondary, #7C3AED)',
  textPrimary: 'var(--cap-text-primary, #FFFFFF)',
  textMuted: 'var(--cap-text-muted, rgba(255, 255, 255, 0.78))',
  darkSurface: 'rgba(15, 18, 28, 0.45)',
  darkSurfaceDeep: 'rgba(12, 15, 24, 0.58)',
  rimTop: 'rgba(255, 255, 255, 0.80)',
  rimBottomShadow: 'rgba(0, 0, 0, 0.22)',
  outerBorder: 'rgba(255, 255, 255, 0.45)',
  dropShadow: 'rgba(0, 0, 0, 0.28)',
} as const;

export const JELLY_BACKDROP_FILTER = 'blur(20px) saturate(165%)';

export const JELLY_SURFACE_GRADIENT =
  'linear-gradient(135deg, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0.08) 100%)';

export const JELLY_BORDER = '1.5px solid rgba(255, 255, 255, 0.45)';

export const JELLY_SHADOWS = {
  rimTop: 'inset 0 2px 3px rgba(255, 255, 255, 0.80)',
  rimBottom: 'inset 0 -4px 8px rgba(0, 0, 0, 0.22)',
  dropShadow: '0 16px 36px rgba(0, 0, 0, 0.28)',
  combined:
    'inset 0 2px 3px rgba(255, 255, 255, 0.80), inset 0 -4px 8px rgba(0, 0, 0, 0.22), 0 16px 36px rgba(0, 0, 0, 0.28)',
} as const;

export const JELLY_RADII = {
  pill: 999,
  card: 32,
  subtitle: 28,
  segment: 999,
  button: 999,
} as const;

export const JELLY_SPRING_CONFIG: Readonly<Required<JellySpringConfig>> = {
  damping: 10,
  stiffness: 185,
  mass: 0.85,
  durationSeconds: 0.9,
} as const;

export const JELLY_TOKENS = {
  backdropFilter: JELLY_BACKDROP_FILTER,
  WebkitBackdropFilter: JELLY_BACKDROP_FILTER,
  surfaceGradient: JELLY_SURFACE_GRADIENT,
  border: JELLY_BORDER,
  shadows: JELLY_SHADOWS,
  radii: JELLY_RADII,
  colors: JELLY_COLORS,
  safeZone: JELLY_SAFE_ZONE,
  spring: JELLY_SPRING_CONFIG,
} as const;

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * Closed-form analytical damped harmonic step response (0 -> 1).
 * Fully deterministic with zero frame accumulation or randomness.
 */
export function evaluateJellySpring(
  t: number,
  config: Partial<JellySpringConfig> = {}
): number {
  const progress = clamp01(t);
  if (progress === 0) return 0;

  const damping = config.damping ?? JELLY_SPRING_CONFIG.damping;
  const stiffness = config.stiffness ?? JELLY_SPRING_CONFIG.stiffness;
  const mass = Math.max(0.0001, config.mass ?? JELLY_SPRING_CONFIG.mass);
  const durationSeconds = config.durationSeconds ?? JELLY_SPRING_CONFIG.durationSeconds;

  const tau = progress * durationSeconds;
  const omega0 = Math.sqrt(Math.max(0.0001, stiffness) / mass);
  const zeta = damping / (2 * Math.sqrt(Math.max(0.0001, stiffness) * mass));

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

/**
 * Generates translucent 3D jelly glassmorphism inline styles.
 */
export function createJellySurfaceStyle(
  options: JellySurfaceOptions = {}
): React.CSSProperties {
  const {
    accentColor,
    tintStrength = 0,
    borderRadius = JELLY_RADII.card,
    glowStrength = 0,
  } = options;

  const clampedTint = Math.max(0, Math.min(100, tintStrength));
  const clampedGlow = clamp01(glowStrength);

  const background =
    accentColor && clampedTint > 0
      ? `${JELLY_SURFACE_GRADIENT}, linear-gradient(135deg, color-mix(in srgb, ${accentColor} ${clampedTint}%, transparent) 0%, color-mix(in srgb, ${accentColor} ${Math.round(clampedTint * 0.55)}%, transparent) 100%)`
      : JELLY_SURFACE_GRADIENT;

  const glowShadow =
    accentColor && clampedGlow > 0
      ? `, 0 0 ${Math.round(28 * clampedGlow)}px color-mix(in srgb, ${accentColor} ${Math.round(58 * clampedGlow)}%, transparent)`
      : '';

  return {
    background,
    backdropFilter: JELLY_BACKDROP_FILTER,
    WebkitBackdropFilter: JELLY_BACKDROP_FILTER,
    border: JELLY_BORDER,
    borderRadius,
    boxShadow: `${JELLY_SHADOWS.combined}${glowShadow}`,
  };
}

/**
 * Generates dark frosted jelly styles optimized for high-contrast video overlays.
 */
export function createJellyDarkSurfaceStyle(
  options: JellySurfaceOptions = {}
): React.CSSProperties {
  const {
    accentColor,
    borderRadius = JELLY_RADII.subtitle,
    glowStrength = 0,
  } = options;

  const clampedGlow = clamp01(glowStrength);
  const glowShadow =
    accentColor && clampedGlow > 0
      ? `, 0 0 ${Math.round(24 * clampedGlow)}px color-mix(in srgb, ${accentColor} ${Math.round(45 * clampedGlow)}%, transparent)`
      : '';

  return {
    background: `linear-gradient(135deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.03) 100%), ${JELLY_COLORS.darkSurface}`,
    backdropFilter: JELLY_BACKDROP_FILTER,
    WebkitBackdropFilter: JELLY_BACKDROP_FILTER,
    border: '1.5px solid rgba(255, 255, 255, 0.30)',
    borderRadius,
    boxShadow: `inset 0 2px 3px rgba(255, 255, 255, 0.55), inset 0 -4px 8px rgba(0, 0, 0, 0.28), 0 16px 36px rgba(0, 0, 0, 0.30)${glowShadow}`,
  };
}