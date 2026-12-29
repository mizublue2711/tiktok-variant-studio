import {
  RATIO_CANVAS_DIMENSIONS,
  computeSafeZoneRect,
  type AspectRatioId,
} from '../lego/motion/safeZones';

export type SupportedRatio = Extract<AspectRatioId, '9:16' | '4:5' | '1:1'>;

export interface RatioZoneBand {
  minY: number;
  maxY: number;
  height: number;
}

export interface RatioZoneLayout {
  aspectRatio: SupportedRatio;
  canvasWidth: number;
  canvasHeight: number;
  minX: number;
  maxX: number;
  maxWidth: number;
  minY: number;
  maxY: number;
  subtitleFontSize: number;
  cardScale: number;
  hudScale: number;
  ctaScale: number;
  topHudGap: number;
  zones: {
    topHud: RatioZoneBand;
    centerStage: RatioZoneBand;
    subtitle: RatioZoneBand;
    footer: RatioZoneBand;
  };
}

function makeBand(minY: number, maxY: number): RatioZoneBand {
  return { minY, maxY, height: Math.max(0, maxY - minY) };
}

export function resolveSupportedRatio(
  aspectRatio?: string,
  width?: number,
  height?: number
): SupportedRatio {
  if (aspectRatio === '9:16' || aspectRatio === '4:5' || aspectRatio === '1:1') {
    return aspectRatio;
  }
  if (width && height) {
    const r = width / height;
    if (Math.abs(r - 1) < 0.08) return '1:1';
    if (Math.abs(r - 0.8) < 0.08) return '4:5';
  }
  return '9:16';
}

export function getRatioSlug(ratio: SupportedRatio): '9x16' | '4x5' | '1x1' {
  if (ratio === '4:5') return '4x5';
  if (ratio === '1:1') return '1x1';
  return '9x16';
}

/**
 * Computes responsive 4-band Safe Zone coordinates for 9:16, 4:5, and 1:1
 * using the canonical RATIO_CANVAS_DIMENSIONS and computeSafeZoneRect() helpers.
 */
export function getRatioZoneLayout(
  aspectRatio: SupportedRatio = '9:16'
): RatioZoneLayout {
  const dims = RATIO_CANVAS_DIMENSIONS[aspectRatio];
  const safe = computeSafeZoneRect(aspectRatio);

  if (aspectRatio === '4:5') {
    // Canvas 1080x1350, safeRect: x=70..1010 (width=940), y=70..1230
    return {
      aspectRatio,
      canvasWidth: dims.width,
      canvasHeight: dims.height,
      minX: safe.x,
      maxX: safe.x + safe.width,
      maxWidth: safe.width,
      minY: safe.y,
      maxY: safe.y + safe.height,
      subtitleFontSize: 38,
      cardScale: 0.9,
      hudScale: 0.94,
      ctaScale: 0.92,
      topHudGap: 14,
      zones: {
        topHud: makeBand(70, 220),
        centerStage: makeBand(220, 920),
        subtitle: makeBand(920, 1070),
        footer: makeBand(1070, 1230),
      },
    };
  }

  if (aspectRatio === '1:1') {
    // Canvas 1080x1080, safeRect: x=60..1020 (width=960), y=60..1020
    return {
      aspectRatio,
      canvasWidth: dims.width,
      canvasHeight: dims.height,
      minX: safe.x,
      maxX: safe.x + safe.width,
      maxWidth: safe.width,
      minY: safe.y,
      maxY: safe.y + safe.height,
      subtitleFontSize: 34,
      cardScale: 0.82,
      hudScale: 0.88,
      ctaScale: 0.86,
      topHudGap: 10,
      zones: {
        topHud: makeBand(60, 190),
        centerStage: makeBand(190, 730),
        subtitle: makeBand(730, 870),
        footer: makeBand(870, 1020),
      },
    };
  }

  // Default: 9:16 (Canvas 1080x1920, safeRect: x=80..960 (width=880), y=140..1580)
  return {
    aspectRatio: '9:16',
    canvasWidth: dims.width,
    canvasHeight: dims.height,
    minX: safe.x,
    maxX: safe.x + safe.width,
    maxWidth: safe.width,
    minY: safe.y,
    maxY: safe.y + safe.height,
    subtitleFontSize: 44,
    cardScale: 1,
    hudScale: 1,
    ctaScale: 1,
    topHudGap: 18,
    zones: {
      topHud: makeBand(140, 320),
      centerStage: makeBand(320, 1300),
      subtitle: makeBand(1300, 1450),
      footer: makeBand(1450, 1580),
    },
  };
}
