import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { DEFAULT_SAFE_ZONE_INSETS } from '../motion/safeZones';
import { PromoKineticBanner } from './PromoKineticBanner';
import { DEFAULT_BANNER_THEME } from './types';

const SAFE_9X16 = DEFAULT_SAFE_ZONE_INSETS['9:16'];
const SAFE_WIDTH = 1080 - SAFE_9X16.left - SAFE_9X16.right; // 880px

/**
 * Temporary 9:16 verification scene (`BannerLego-Test-9x16`, 1080x1920, 30fps, 90 frames).
 * Uses `DEFAULT_BANNER_THEME` so `src/lego/banner/` stays 100% brand-agnostic.
 * Displays subtle dashed Safe Zone 9:16 guides (x: 80..960 = 880px) to visually audit zero overflow.
 */
export const BannerLegoTestScene: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#FFD2BB',
        fontFamily: DEFAULT_BANNER_THEME.fontFamily,
      }}
    >
      {/* Subtle Safe Zone 9:16 guide (880x1440 at x:80..960, y:140..1580) */}
      <div
        style={{
          position: 'absolute',
          left: SAFE_9X16.left,
          right: SAFE_9X16.right,
          top: SAFE_9X16.top,
          bottom: SAFE_9X16.bottom,
          border: '2px dashed rgba(221, 107, 32, 0.45)',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-start',
          paddingTop: 150,
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 10,
            left: 14,
            fontSize: 18,
            fontWeight: 700,
            color: '#9C4221',
            opacity: 0.78,
          }}
        >
          SAFE ZONE 9:16 · width={SAFE_WIDTH}px · frame={frame}
        </div>

        <PromoKineticBanner
          eyebrow="ĐẠI TIỆC CUỐI NĂM"
          mainText="-50%"
          voucherText="GIẢM ĐẾN 50% · FREESHIP"
          showPercentTags
          preset="explosive_slam"
          theme={DEFAULT_BANNER_THEME}
          maxWidth={SAFE_WIDTH}
          delayFrames={0}
          exitStartFrame={76}
          exitDurationFrames={14}
          idPrefix="banner-lego-test"
        />
      </div>
    </AbsoluteFill>
  );
};
