import React from 'react';
import { useCurrentFrame } from 'remotion';
import type { ResolvedBeat, UiOverlays } from '../../configs/schemas/ResolvedTimeline.schema';
import type { JellyTheme } from '../../configs/schemas/TikTokVariant.schema';
import { JellyGlassCard } from '../components/motion/JellyGlassCard';
import { JellyPillBadge } from '../components/motion/JellyPillBadge';
import { TimelineProgressPill } from '../components/motion/TimelineProgressPill';
import { clamp01 } from '../components/props-3d/jellyTokens';
import { BlurZoomTransition } from '../lego/motion/BlurZoomTransition';
import { HandheldShake } from '../lego/motion/HandheldShake';
import { LumaBurnTransition } from '../lego/motion/LumaBurnTransition';
import { ShutterFlash } from '../lego/motion/ShutterFlash';
import { JellyCtaSlot } from './JellyCtaSlot';
import { MediaPlate } from './MediaPlate';
import { getRatioZoneLayout, type SupportedRatio } from './ratioLayout';

export interface BeatSlotRendererProps {
  beat: ResolvedBeat;
  beats: Array<{ id: string; label: string }>;
  activeIndex: number;
  jellyTheme: JellyTheme;
  brandName: string;
  brandColor: string;
  aspectRatio?: SupportedRatio;
  logoPath?: string;
  tagline?: string;
  ctaText?: string;
  uiOverlays?: UiOverlays;
}

const DEFAULT_TRANSITION_FRAMES = 12;

export const BeatSlotRenderer: React.FC<BeatSlotRendererProps> = ({
  beat,
  beats,
  activeIndex,
  jellyTheme,
  brandName,
  brandColor,
  aspectRatio = '9:16',
  logoPath,
  tagline,
  ctaText,
  uiOverlays,
}) => {
  const layout = getRatioZoneLayout(aspectRatio);
  const localFrame = useCurrentFrame();
  const duration = Math.max(1, beat.durationFrames);
  const beatProgress = clamp01(localFrame / duration);

  // Normalized entrance progress for cards/badges (settles over first ~26 frames).
  const uiEntranceProgress = clamp01(localFrame / 26);

  // Repeating 90-frame tap ripple progress for footer CTA.
  const ctaCycleProgress = (localFrame % 90) / 90;

  const accentColor = brandColor || jellyTheme.primary;
  const secondaryColor = jellyTheme.secondary;

  const isShakeBeat =
    beat.beatType === 'hook' || beat.beatType === 'opening';

  const transitionFrames = Math.min(
    Math.floor(duration / 2),
    beat.transitionDurationFrames ?? DEFAULT_TRANSITION_FRAMES
  );
  const exitStartFrame = duration - transitionFrames;
  const isExiting =
    beat.transitionOut !== 'none' &&
    transitionFrames > 0 &&
    localFrame >= exitStartFrame;
  const exitProgress = isExiting
    ? clamp01((localFrame - exitStartFrame) / transitionFrames)
    : 0;

  const overrides = beat.beatOverrides;
  const resolvedTagline = overrides?.tagline ?? tagline ?? beat.label;
  const resolvedCta = overrides?.ctaText ?? ctaText ?? 'Get Started';
  const cardTitle = overrides?.title ?? overrides?.headline ?? beat.label;
  const cardBullets =
    overrides?.bullets ?? (overrides?.subtext ? [overrides.subtext] : undefined);
  const cardVariant = overrides?.metricValue
    ? 'metric'
    : cardBullets && cardBullets.length > 0
      ? 'hero'
      : 'compact';

  const showProgressPill = uiOverlays?.showProgressPill !== false;
  const showReadabilityScrim = uiOverlays?.showReadabilityScrim !== false;
  const stageBgColor = uiOverlays?.stageBackgroundColor ?? '#070910';
  const disableCardOverlays = uiOverlays?.disableBeatCardOverlays === true;
  const resolvedMediaSrc =
    beat.mediaSrcByRatio?.[aspectRatio] ?? beat.mediaSrc;

  const mediaLayer = (
    <MediaPlate
      src={resolvedMediaSrc}
      mediaType={beat.mediaType}
      mediaDurationSec={beat.mediaDurationSec}
      startFromFrame={beat.startFromFrame}
      loop={beat.loop}
      muted
      beatProgress={beatProgress}
      accentColor={accentColor}
      secondaryColor={secondaryColor}
    />
  );

  const stageContent = (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      {/* Background Media Layer */}
      {isShakeBeat ? (
        <HandheldShake
          progress={beatProgress}
          intensity={10}
          rotationIntensityDeg={0.65}
          frequency={7}
          seed={42 + activeIndex * 17}
        >
          {mediaLayer}
        </HandheldShake>
      ) : (
        mediaLayer
      )}

      {/* Subtle readability scrim (optional — disable for bright pre-designed motion graphics) */}
      {showReadabilityScrim && (
        <div
          aria-hidden="true"
          data-qa-role="readability-scrim"
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(180deg, rgba(6,8,14,0.42) 0%, rgba(6,8,14,0.12) 32%, rgba(6,8,14,0.18) 68%, rgba(6,8,14,0.52) 100%)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Zone 1: Top HUD */}
      {(showProgressPill || (!disableCardOverlays && beat.zoneConfig.showTagline)) && (
        <div
          data-qa-role="top-hud"
          style={{
            position: 'absolute',
            left: layout.minX,
            top: layout.zones.topHud.minY,
            width: layout.maxWidth,
            height: layout.zones.topHud.height,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'flex-start',
            gap: layout.topHudGap,
            zIndex: 10,
          }}
        >
          {showProgressPill && (
            <TimelineProgressPill
              beats={beats}
              activeIndex={activeIndex}
              beatProgress={beatProgress}
              accentColor={accentColor}
              style={{
                maxWidth: layout.maxWidth,
                transform: layout.hudScale < 1 ? `scale(${layout.hudScale})` : undefined,
                transformOrigin: 'top center',
              }}
            />
          )}

          {!disableCardOverlays && beat.zoneConfig.showTagline && (
            <JellyPillBadge
              label={resolvedTagline}
              subLabel={resolvedTagline !== beat.label ? beat.label : undefined}
              accentColor={accentColor}
              progress={uiEntranceProgress}
              maxWidth={layout.maxWidth}
              style={
                layout.hudScale < 1
                  ? {
                      zoom: layout.hudScale,
                    }
                  : undefined
              }
            />
          )}
        </div>
      )}

      {/* Zone 2: Center Stage */}
      {!disableCardOverlays && beat.zoneConfig.showCenterCard && (
        <div
          data-qa-role="center-card"
          style={{
            position: 'absolute',
            left: layout.minX,
            top: layout.zones.centerStage.minY,
            width: layout.maxWidth,
            height: layout.zones.centerStage.height,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 8,
          }}
        >
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transform: layout.cardScale < 1 ? `scale(${layout.cardScale})` : undefined,
              transformOrigin: 'center center',
            }}
          >
            <JellyGlassCard
              title={cardTitle}
              metricValue={overrides?.metricValue}
              bullets={cardBullets}
              accentColor={accentColor}
              progress={uiEntranceProgress}
              variant={cardVariant}
              style={{ maxWidth: layout.maxWidth }}
            />
          </div>
        </div>
      )}

      {/* Zone 4: Footer CTA */}
      {!disableCardOverlays && beat.zoneConfig.showCta && (
        <div
          data-qa-role="footer-cta"
          style={{
            position: 'absolute',
            left: layout.minX,
            top: layout.zones.footer.minY,
            width: layout.maxWidth,
            height: layout.zones.footer.height,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 12,
          }}
        >
          <JellyCtaSlot
            ctaText={resolvedCta}
            logoPath={logoPath}
            brandName={brandName}
            accentColor={accentColor}
            progress={ctaCycleProgress}
            maxWidth={layout.maxWidth}
            scale={layout.ctaScale}
          />
        </div>
      )}
    </div>
  );

  // Exit transition wrapping
  if (beat.transitionOut === 'blur_zoom' && isExiting) {
    return (
      <BlurZoomTransition progress={exitProgress * 0.5} backgroundColor={stageBgColor}>
        {stageContent}
      </BlurZoomTransition>
    );
  }

  if (beat.transitionOut === 'luma_burn' && isExiting) {
    return (
      <LumaBurnTransition progress={exitProgress} burnColor={accentColor}>
        {stageContent}
      </LumaBurnTransition>
    );
  }

  if (beat.transitionOut === 'crossfade' && isExiting) {
    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          opacity: 1 - exitProgress,
        }}
      >
        {stageContent}
      </div>
    );
  }

  if (beat.transitionOut === 'shutter_flash' && isExiting) {
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        {stageContent}
        <ShutterFlash
          progress={exitProgress}
          flashAt={0}
          flashWidth={0.95}
          peakOpacity={0.72}
          flashColor="#FFF8EE"
        />
      </div>
    );
  }

  return stageContent;
};

export default BeatSlotRenderer;
