import React from 'react';
import { useBannerMotionRig } from './BannerMotionRig';
import { BreakoutPercentTag } from './BreakoutPercentTag';
import { ExtrudedTitleStack } from './ExtrudedTitleStack';
import { FloatingOrbitBadges } from './FloatingOrbitBadges';
import { PillFrameContainer } from './PillFrameContainer';
import { RadialStageAura } from './RadialStageAura';
import {
  DEFAULT_BANNER_THEME,
  type BannerMotionPreset,
  type BannerRigState,
  type BannerThemeTokens,
} from './types';
import { VoucherTicketChip } from './VoucherTicketChip';

export interface PromoKineticBannerProps {
  /** Top lead-in text (e.g. "ĐẠI TIỆC CUỐI NĂM") */
  eyebrow: string;
  /** Main headline or 3D discount number (e.g. "-50%", "9.9K") */
  mainText: string;
  /** Optional bottom serrated voucher chip text (e.g. "GIẢM ĐẾN 50% · FREESHIP") */
  voucherText?: string;
  /** Whether to render the tilted breakout "%" tags (default: true) */
  showPercentTags?: boolean;
  /** Custom label for breakout tags (default: "%") */
  percentTagLabel?: string;
  /** Motion rig preset (default: 'explosive_slam') */
  preset?: BannerMotionPreset;
  /** Brand-agnostic color & typography tokens */
  theme?: BannerThemeTokens;
  /** Maximum horizontal bounding width in px (default: 880 for 9:16 Safe Zone) */
  maxWidth?: number;
  /** Overall scale factor (useful for 4:5 or 1:1 compositions) */
  scale?: number;
  /** Frame delay before entrance animation starts */
  delayFrames?: number;
  /** Optional frame when exit animation starts */
  exitStartFrame?: number;
  /** Exit animation duration in frames */
  exitDurationFrames?: number;
  /** Optional explicit font size for mainText */
  mainFontSize?: number;
  /** Optional explicit font size for eyebrow (default: 24) */
  eyebrowFontSize?: number;
  /** Optional minimum height for the outer pill frame in px (default: 208) */
  pillMinHeight?: number;
  /** Optional unique SVG ID prefix when placing multiple banners in one scene */
  idPrefix?: string;
  /** Optional external rig state override (bypasses internal motion calculation if provided) */
  rigStateOverride?: BannerRigState;
}

/**
 * PromoKineticBanner — Assembled 5-layer Promotional Banner combining stateless Visual Primitives
 * with the deterministic `useBannerMotionRig` controller.
 *
 * Spatial guarantee: All 5 layers (including breakout "%" tags, aura, and floating orbit badges)
 * remain strictly inside `maxWidth` (default 880px for 9:16 Safe Zone).
 */
export const PromoKineticBanner: React.FC<PromoKineticBannerProps> = ({
  eyebrow,
  mainText,
  voucherText,
  showPercentTags = true,
  percentTagLabel = '%',
  preset = 'explosive_slam',
  theme = DEFAULT_BANNER_THEME,
  maxWidth = 880,
  scale = 1,
  delayFrames = 0,
  exitStartFrame,
  exitDurationFrames = 12,
  mainFontSize,
  eyebrowFontSize = 24,
  pillMinHeight = 208,
  idPrefix = 'promo-banner',
  rigStateOverride,
}) => {
  const internalRig = useBannerMotionRig({
    preset,
    delayFrames,
    exitStartFrame,
    exitDurationFrames,
  });
  const rig = rigStateOverride ?? internalRig;

  const isCompact = preset === 'compact_feed';
  const spreadFactor = isCompact ? 0.72 : 1.0;

  // Keep PillFrameContainer comfortably inset inside maxWidth so breakout tags & orbit badges
  // have safe lateral breathing room and never spill past maxWidth.
  const pillWidth = Math.round(maxWidth * 0.88);
  const voucherWidth = Math.min(Math.round(pillWidth * 0.74), 560);
  const stageHeight = Math.max(
    140,
    pillMinHeight + (voucherText ? 108 : 60)
  );

  return (
    <div
      style={{
        position: 'relative',
        width: maxWidth,
        minHeight: stageHeight,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: rig.exitOpacity,
        transform: scale !== 1 ? `scale(${scale.toFixed(4)})` : undefined,
        transformOrigin: 'center center',
        boxSizing: 'border-box',
        fontFamily: theme.fontFamily,
      }}
    >
      {/* Layer 1 — RadialStageAura (concentric rings + rotating light rays) */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          pointerEvents: 'none',
        }}
      >
        <RadialStageAura
          auraRotationDeg={rig.auraRotationDeg}
          auraScale={rig.auraScale}
          opacity={rig.frameOpacity}
          width={maxWidth}
          height={stageHeight + 90}
          idPrefix={`${idPrefix}-aura`}
          theme={theme}
        />
      </div>

      {/* Main Banner Stack (L2 + L3 + L4a + L4b) */}
      <div
        style={{
          position: 'relative',
          width: maxWidth,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          zIndex: 15,
        }}
      >
        {/* Frame + Breakout wrapper */}
        <div
          style={{
            position: 'relative',
            width: maxWidth,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* Layer 2 — PillFrameContainer + Layer 3 — ExtrudedTitleStack */}
          <div style={{ position: 'relative', zIndex: 15 }}>
            <PillFrameContainer
              frameScaleX={rig.frameScaleX}
              frameOpacity={rig.frameOpacity}
              lightSweepX={rig.lightSweepX}
              chevronPhase={rig.chevronPhase}
              width={pillWidth}
              minHeight={pillMinHeight}
              theme={theme}
            >
              <div style={{ position: 'relative', zIndex: 20, width: '100%' }}>
                <ExtrudedTitleStack
                  eyebrow={eyebrow}
                  mainText={mainText}
                  titleScale={rig.titleScale}
                  titleTranslateY={rig.titleTranslateY}
                  mainFontSize={mainFontSize}
                  eyebrowFontSize={eyebrowFontSize}
                  theme={theme}
                />
              </div>
            </PillFrameContainer>
          </div>

          {/* Layer 4a — BreakoutPercentTag (pops out at outer corners of PillFrameContainer) */}
          {showPercentTags ? (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: rig.breakoutProgress > 0.25 ? 22 : 10,
                pointerEvents: 'none',
              }}
            >
              <BreakoutPercentTag
                breakoutProgress={rig.breakoutProgress}
                spreadFactor={spreadFactor}
                label={percentTagLabel}
                theme={theme}
              />
            </div>
          ) : null}
        </div>

        {/* Layer 4b — VoucherTicketChip (visual bridge anchored to bottom edge) */}
        {voucherText ? (
          <div
            style={{
              position: 'relative',
              zIndex: 25,
              marginTop: -20,
            }}
          >
            <VoucherTicketChip
              text={voucherText}
              voucherScale={rig.voucherScale}
              voucherTranslateY={rig.voucherTranslateY}
              width={voucherWidth}
              idPrefix={`${idPrefix}-voucher`}
              theme={theme}
            />
          </div>
        ) : null}
      </div>

      {/* Layer 5 — FloatingOrbitBadges (clamped strictly inside maxWidth) */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 30,
          pointerEvents: 'none',
        }}
      >
        <FloatingOrbitBadges
          orbitPhase={rig.orbitPhase}
          opacity={rig.frameOpacity}
          width={maxWidth}
          height={stageHeight}
          spreadFactor={spreadFactor}
          theme={theme}
        />
      </div>
    </div>
  );
};
