/**
 * types.ts
 * Brand-agnostic design tokens & deterministic motion rig state for the multi-layer Promo Banner Lego system.
 *
 * Architectural contract:
 * - Zero brand IP / neutral naming
 * - Pure TypeScript types & default presets
 */

export type BannerMotionPreset = 'explosive_slam' | 'retail_pulse' | 'compact_feed';

export interface BannerThemeTokens {
  /** Layer 1 — RadialStageAura */
  stageAuraPrimary: string;
  stageAuraSecondary: string;

  /** Layer 2 — PillFrameContainer (outer rounded frame + recessed inner pill core) */
  outerFrameStart: string;
  outerFrameEnd: string;
  outerFrameBorder: string;
  outerFrameShadow: string;
  pillCoreStart: string;
  pillCoreEnd: string;
  pillCoreBorder: string;
  lightningColor: string;
  chevronColor: string;
  chevronHighlight: string;
  lightSweepColor: string;

  /** Layer 3 — ExtrudedTitleStack (eyebrow + 3D extruded headline/number) */
  eyebrowBg: string;
  eyebrowText: string;
  eyebrowBorder: string;
  titleFaceStart: string;
  titleFaceMid: string;
  titleFaceEnd: string;
  titleStrokeOuter: string;
  titleStrokeInner: string;
  titleExtrudeColors: readonly string[];
  titleShadowColor: string;

  /** Layer 4a — BreakoutPercentTag */
  percentTagStart: string;
  percentTagEnd: string;
  percentTagText: string;
  percentTagBorder: string;
  percentTagShadow: string;

  /** Layer 4b — VoucherTicketChip */
  voucherStart: string;
  voucherEnd: string;
  voucherBorder: string;
  voucherText: string;
  voucherAccent: string;

  /** Layer 5 — FloatingOrbitBadges */
  orbitPrimary: string;
  orbitSecondary: string;
  orbitStarColor: string;

  /** Typography */
  fontFamily: string;
}

/**
 * Pure numeric state produced by BannerMotionRig and consumed by stateless Visual Primitives.
 */
export interface BannerRigState {
  frameScaleX: number;
  frameOpacity: number;
  lightSweepX: number;
  titleScale: number;
  titleTranslateY: number;
  breakoutProgress: number;
  voucherScale: number;
  voucherTranslateY: number;
  chevronPhase: number;
  auraRotationDeg: number;
  auraScale: number;
  orbitPhase: number;
  exitOpacity: number;
}

/**
 * Neutral default palette (warm retail citrus/amber) with zero brand IP.
 */
export const DEFAULT_BANNER_THEME: BannerThemeTokens = {
  stageAuraPrimary: '#FF7600',
  stageAuraSecondary: '#F4DE6A',

  outerFrameStart: '#FFE670',
  outerFrameEnd: '#FF9200',
  outerFrameBorder: '#FFF8D6',
  outerFrameShadow: '#C45508',
  pillCoreStart: '#E54B00',
  pillCoreEnd: '#9E1F00',
  pillCoreBorder: '#FFF0A8',
  lightningColor: '#FFFFFF',
  chevronColor: '#C93200',
  chevronHighlight: '#FFF6C4',
  lightSweepColor: 'rgba(255, 255, 255, 0.85)',

  eyebrowBg: '#F4DE6A',
  eyebrowText: '#5C1900',
  eyebrowBorder: '#FFFFFF',
  titleFaceStart: '#FFFFFF',
  titleFaceMid: '#FFF8C4',
  titleFaceEnd: '#F4DE6A',
  titleStrokeOuter: '#9E2A00',
  titleStrokeInner: '#FF7600',
  titleExtrudeColors: ['#FF7600', '#E05B00', '#C44400', '#9E2D00', '#751B00'],
  titleShadowColor: 'rgba(65, 16, 0, 0.48)',

  percentTagStart: '#FFEB7A',
  percentTagEnd: '#FF9A00',
  percentTagText: '#B83600',
  percentTagBorder: '#FFFDF0',
  percentTagShadow: '#BD4F00',

  voucherStart: '#FF7600',
  voucherEnd: '#DD6B20',
  voucherBorder: '#FFF5CC',
  voucherText: '#FFFFFF',
  voucherAccent: '#F4DE6A',

  orbitPrimary: '#FF7600',
  orbitSecondary: '#F4DE6A',
  orbitStarColor: '#FFFFFF',

  fontFamily: "'Inter', 'Helvetica Neue', Arial, sans-serif",
};

/**
 * Static resting rig state for storybook/preview or non-animated renders.
 */
export const DEFAULT_BANNER_RIG_STATE: BannerRigState = {
  frameScaleX: 1,
  frameOpacity: 1,
  lightSweepX: -40,
  titleScale: 1,
  titleTranslateY: 0,
  breakoutProgress: 1,
  voucherScale: 1,
  voucherTranslateY: 0,
  chevronPhase: 0,
  auraRotationDeg: 0,
  auraScale: 1,
  orbitPhase: 0,
  exitOpacity: 1,
};
