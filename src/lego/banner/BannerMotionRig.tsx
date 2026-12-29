import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { BannerMotionPreset, BannerRigState } from './types';

export interface UseBannerMotionRigOptions {
  /** Motion feel preset (default: 'explosive_slam') */
  preset?: BannerMotionPreset;
  /** Frame delay before Phase 1 Impact Entrance begins (default: 0) */
  delayFrames?: number;
  /** Optional frame when Phase 4 Exit begins; omit to stay visible indefinitely */
  exitStartFrame?: number;
  /** Duration of Phase 4 Exit in frames (default: 12) */
  exitDurationFrames?: number;
}

interface PresetTuning {
  frameSpring: { damping: number; stiffness: number; mass: number };
  titleSpring: { damping: number; stiffness: number; mass: number };
  breakoutSpring: { damping: number; stiffness: number; mass: number };
  voucherSpring: { damping: number; stiffness: number; mass: number };
  titleStartScale: number;
  titleStartY: number;
  breakoutAmplitude: number;
  auraDegPerSec: number;
  auraBreathAmp: number;
  orbitSpeedRadPerSec: number;
  chevronCycleSec: number;
}

const PRESET_CONFIGS: Readonly<Record<BannerMotionPreset, PresetTuning>> = {
  explosive_slam: {
    frameSpring: { damping: 12, stiffness: 210, mass: 0.78 },
    titleSpring: { damping: 10, stiffness: 260, mass: 0.72 },
    breakoutSpring: { damping: 10, stiffness: 210, mass: 0.75 },
    voucherSpring: { damping: 11, stiffness: 220, mass: 0.8 },
    titleStartScale: 1.55,
    titleStartY: -18,
    breakoutAmplitude: 1.0,
    auraDegPerSec: 12,
    auraBreathAmp: 0.045,
    orbitSpeedRadPerSec: Math.PI * 1.15,
    chevronCycleSec: 0.65,
  },
  retail_pulse: {
    frameSpring: { damping: 15, stiffness: 195, mass: 0.85 },
    titleSpring: { damping: 14, stiffness: 210, mass: 0.82 },
    breakoutSpring: { damping: 14, stiffness: 190, mass: 0.82 },
    voucherSpring: { damping: 14, stiffness: 200, mass: 0.85 },
    titleStartScale: 1.32,
    titleStartY: -12,
    breakoutAmplitude: 0.88,
    auraDegPerSec: 8,
    auraBreathAmp: 0.03,
    orbitSpeedRadPerSec: Math.PI * 0.85,
    chevronCycleSec: 0.85,
  },
  compact_feed: {
    frameSpring: { damping: 16, stiffness: 200, mass: 0.88 },
    titleSpring: { damping: 15, stiffness: 205, mass: 0.85 },
    breakoutSpring: { damping: 16, stiffness: 185, mass: 0.88 },
    voucherSpring: { damping: 16, stiffness: 195, mass: 0.88 },
    titleStartScale: 1.24,
    titleStartY: -10,
    breakoutAmplitude: 0.68,
    auraDegPerSec: 7,
    auraBreathAmp: 0.025,
    orbitSpeedRadPerSec: Math.PI * 0.75,
    chevronCycleSec: 0.9,
  },
};

/**
 * Deterministic 4-phase Motion Controller hook for the multi-layer Promo Banner Lego system.
 *
 * - Phase 1 (0.0s – 0.45s): Impact Entrance — L2 expands horizontally (0.2 -> 1.0),
 *   L3 slams in from outside (1.55 -> 1.0) delayed by 3 frames.
 * - Phase 2 (0.35s – 0.80s): Breakout & Voucher Pop — L4a "%" tags and L4b Voucher chip pop out.
 * - Phase 3 (0.80s+): Ambient Kinetic Loop — chasing chevrons, rotating/breathing aura,
 *   phase-offset floating orbit badges, and periodic diagonal light sweep every 1.5s.
 * - Phase 4 (exitStartFrame+): Smooth exit contraction & fade.
 */
export function useBannerMotionRig({
  preset = 'explosive_slam',
  delayFrames = 0,
  exitStartFrame,
  exitDurationFrames = 12,
}: UseBannerMotionRigOptions = {}): BannerRigState {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tuning = PRESET_CONFIGS[preset];

  const localFrame = Math.max(0, frame - delayFrames);
  const localSec = localFrame / fps;

  // -------------------------------------------------------------------------
  // Phase 1 — Impact Entrance (0.0s – 0.45s)
  // -------------------------------------------------------------------------
  const frameSpringVal = spring({
    frame: localFrame,
    fps,
    config: tuning.frameSpring,
    durationInFrames: Math.max(10, Math.round(0.45 * fps)),
  });
  const baseFrameScaleX = interpolate(frameSpringVal, [0, 1], [0.2, 1.0]);
  const frameOpacity = interpolate(localFrame, [0, 4], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  // L3 title slams in 3 frames after L2 frame begins expanding
  const titleDelay = 3;
  const titleSpringVal = spring({
    frame: Math.max(0, localFrame - titleDelay),
    fps,
    config: tuning.titleSpring,
  });
  const titleScale = interpolate(titleSpringVal, [0, 1], [tuning.titleStartScale, 1.0]);
  const titleTranslateY = interpolate(titleSpringVal, [0, 1], [tuning.titleStartY, 0]);

  // -------------------------------------------------------------------------
  // Phase 2 — Breakout & Voucher Pop (0.35s – 0.80s)
  // -------------------------------------------------------------------------
  const breakoutDelay = Math.round(0.35 * fps);
  const breakoutRaw =
    localFrame < breakoutDelay
      ? 0
      : spring({
          frame: localFrame - breakoutDelay,
          fps,
          config: tuning.breakoutSpring,
        });
  const breakoutProgress = breakoutRaw * tuning.breakoutAmplitude;

  const voucherDelay = Math.round(0.42 * fps);
  const voucherRaw =
    localFrame < voucherDelay
      ? 0
      : spring({
          frame: localFrame - voucherDelay,
          fps,
          config: tuning.voucherSpring,
        });
  const baseVoucherScale = voucherRaw;
  const voucherTranslateY = interpolate(voucherRaw, [0, 1], [-22, 0]);

  // -------------------------------------------------------------------------
  // Phase 3 — Ambient Kinetic Loop (0.80s+ & continuous subtle motion)
  // -------------------------------------------------------------------------
  const ambientStartFrames = Math.round(0.8 * fps);
  const ambientBlend = interpolate(
    localFrame,
    [Math.round(0.45 * fps), ambientStartFrames],
    [0, 1],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

  const chevronCycleFrames = Math.max(1, tuning.chevronCycleSec * fps);
  const chevronPhase = (localFrame % chevronCycleFrames) / chevronCycleFrames;

  const auraRotationDeg = localSec * tuning.auraDegPerSec;
  const auraEntrance = interpolate(frameSpringVal, [0, 1], [0.65, 1.0]);
  const auraBreath = 1 + tuning.auraBreathAmp * ambientBlend * Math.sin(localSec * Math.PI * 1.25);
  const auraScale = auraEntrance * auraBreath;

  const orbitPhase = localSec * tuning.orbitSpeedRadPerSec;

  // Periodic diagonal light sweep every 1.5s starting at 0.8s
  const sweepPeriodFrames = Math.round(1.5 * fps); // 45 frames @ 30fps
  const sweepDurationFrames = Math.round(0.55 * fps); // ~16 frames
  let lightSweepX = -45;
  if (localFrame >= ambientStartFrames) {
    const cycleFrame = (localFrame - ambientStartFrames) % sweepPeriodFrames;
    if (cycleFrame <= sweepDurationFrames) {
      lightSweepX = interpolate(cycleFrame, [0, sweepDurationFrames], [-35, 135], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.inOut(Easing.cubic),
      });
    }
  }

  // -------------------------------------------------------------------------
  // Phase 4 — Exit
  // -------------------------------------------------------------------------
  let exitProgress = 0;
  if (exitStartFrame !== undefined && frame >= exitStartFrame) {
    exitProgress = interpolate(
      frame,
      [exitStartFrame, exitStartFrame + Math.max(1, exitDurationFrames)],
      [0, 1],
      {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.in(Easing.cubic),
      }
    );
  }

  const exitOpacity = 1 - exitProgress;
  const exitContract = interpolate(exitProgress, [0, 1], [1, 0.82]);

  return {
    frameScaleX: baseFrameScaleX * exitContract,
    frameOpacity,
    lightSweepX,
    titleScale,
    titleTranslateY,
    breakoutProgress: breakoutProgress * (1 - exitProgress * 0.45),
    voucherScale: baseVoucherScale * interpolate(exitProgress, [0, 1], [1, 0.78]),
    voucherTranslateY,
    chevronPhase,
    auraRotationDeg,
    auraScale: auraScale * interpolate(exitProgress, [0, 1], [1, 0.88]),
    orbitPhase,
    exitOpacity,
  };
}
