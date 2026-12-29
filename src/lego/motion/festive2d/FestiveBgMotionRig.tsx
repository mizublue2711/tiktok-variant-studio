import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

export interface FestiveAccentColors {
  orangePrimary: string;
  gold: string;
  red: string;
  orangeDeep: string;
  leafGreen: string;
  branchBrown: string;
}

export const DEFAULT_FESTIVE_ACCENT_COLORS: FestiveAccentColors = {
  orangePrimary: '#FF7600',
  gold: '#F4DE6A',
  red: '#E53E3E',
  orangeDeep: '#DD6B20',
  leafGreen: '#39A26A',
  branchBrown: '#7C3F18',
};

export interface FestiveBgMotionRigOptions {
  /** Frame delay before branches start growing (default 0). */
  delayFrames?: number;
  /** Duration of Phase 1 branch growth in frames (default 24f = 0.8s @ 30fps). */
  branchGrowthFrames?: number;
  /** Optional partial palette override (defaults to Kingfoodmart / Tết tones). */
  accentColors?: Partial<FestiveAccentColors>;
}

export interface BlossomRigState {
  bloomProgress: number;
  rotationDeg: number;
}

export interface EnvelopeRigState {
  swayDeg: number;
  scale: number;
}

export interface CoinRigState {
  offsetX: number;
  offsetY: number;
  scaleX: number;
  opacity: number;
}

export interface FestiveBgMotionRigResult {
  colors: FestiveAccentColors;
  /** Phase 1 (0.0s - 0.8s): curved apricot branches growing inward from corners */
  branchProgress: number;
  /** Phase 2 (0.3s - 1.8s): 8 blossoms blooming sequentially (4-6f stagger) */
  blossoms: BlossomRigState[];
  /** Phase 3 ambient loop: 2 hanging red envelopes gently swaying */
  envelopes: EnvelopeRigState[];
  /** Phase 3 ambient loop: 6 drifting/spinning gold coins */
  coins: CoinRigState[];
}

const BLOSSOM_STAGGER_OFFSETS = [9, 14, 19, 24, 30, 35, 41, 47] as const;
const BLOSSOM_BASE_ROTATIONS = [-14, 18, 6, -22, 12, -8, 24, -16] as const;

const COIN_SEEDS = [
  { phaseOffset: 0.0, speed: 0.9, driftX: 12, driftY: 16, baseOpacity: 0.72 },
  { phaseOffset: 1.4, speed: 1.15, driftX: 10, driftY: 14, baseOpacity: 0.58 },
  { phaseOffset: 2.6, speed: 0.8, driftX: 14, driftY: 18, baseOpacity: 0.65 },
  { phaseOffset: 3.9, speed: 1.05, driftX: 9, driftY: 12, baseOpacity: 0.55 },
  { phaseOffset: 5.1, speed: 0.95, driftX: 13, driftY: 15, baseOpacity: 0.68 },
  { phaseOffset: 0.75, speed: 1.25, driftX: 11, driftY: 13, baseOpacity: 0.52 },
] as const;

/**
 * useFestiveBgMotionRig
 * 100% deterministic motion controller for Lunar New Year background elements.
 * - Phase 1 (0.0s - 0.8s): Branch growth via cubic ease-out stroke reveal
 * - Phase 2 (0.3s - 1.8s): Staggered spring blossom blooming (5-6f offset)
 * - Phase 3 (Ambient Loop): Sine-driven envelope sway & floating gold coins
 */
export function useFestiveBgMotionRig(
  options: FestiveBgMotionRigOptions = {}
): FestiveBgMotionRigResult {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const delayFrames = options.delayFrames ?? 0;
  const branchGrowthFrames = options.branchGrowthFrames ?? Math.round(fps * 0.8);
  const localFrame = Math.max(0, frame - delayFrames);
  const timeSec = localFrame / fps;

  const colors: FestiveAccentColors = {
    ...DEFAULT_FESTIVE_ACCENT_COLORS,
    ...options.accentColors,
  };

  // Phase 1 — Branch Growth (0.0s - 0.8s)
  const branchProgress = interpolate(localFrame, [0, branchGrowthFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  // Phase 2 — Staggered Blossom Bloom (0.3s - 1.8s)
  const blossoms: BlossomRigState[] = BLOSSOM_STAGGER_OFFSETS.map((offset, idx) => {
    const startF = Math.round((offset / 30) * fps);
    const bloom = spring({
      frame: Math.max(0, localFrame - startF),
      fps,
      config: { damping: 14, stiffness: 150, mass: 0.85 },
    });
    const gentleBreathe = Math.sin(timeSec * 1.4 + idx * 0.9) * 3.5;
    return {
      bloomProgress: localFrame < startF ? 0 : Math.min(1.06, bloom),
      rotationDeg: BLOSSOM_BASE_ROTATIONS[idx] + gentleBreathe,
    };
  });

  // Phase 3 — Ambient Loop: Hanging Red Envelopes
  const envelopeEnter = spring({
    frame: Math.max(0, localFrame - Math.round(fps * 0.35)),
    fps,
    config: { damping: 13, stiffness: 140, mass: 0.9 },
  });
  const envelopes: EnvelopeRigState[] = [
    {
      swayDeg: Math.sin(timeSec * 1.7 + 0.3) * 7.5,
      scale: Math.max(0, Math.min(1.04, envelopeEnter)),
    },
    {
      swayDeg: Math.sin(timeSec * 1.5 + 2.1) * 6.8,
      scale: Math.max(0, Math.min(1.04, envelopeEnter)),
    },
  ];

  // Phase 3 — Ambient Loop: Floating & Spinning Gold Coins
  const coinFadeIn = interpolate(localFrame, [Math.round(fps * 0.2), Math.round(fps * 0.7)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const coins: CoinRigState[] = COIN_SEEDS.map((seed) => {
    const phase = timeSec * seed.speed + seed.phaseOffset;
    const rawSpin = Math.cos(phase * 1.8);
    return {
      offsetX: Math.sin(phase * 0.9) * seed.driftX,
      offsetY: Math.cos(phase * 1.1) * seed.driftY,
      scaleX: Math.max(0.28, Math.abs(rawSpin)),
      opacity: coinFadeIn * seed.baseOpacity * (0.85 + 0.15 * Math.sin(phase * 1.3)),
    };
  });

  return {
    colors,
    branchProgress,
    blossoms,
    envelopes,
    coins,
  };
}
