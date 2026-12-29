import React, { useMemo } from 'react';
import { Audio, Series, useCurrentFrame } from 'remotion';
import type { ResolvedTimeline } from '../../configs/schemas/ResolvedTimeline.schema';
import { JellySubtitleBar } from '../components/motion/JellySubtitleBar';
import { clamp01 } from '../components/props-3d/jellyTokens';
import { BeatSlotRenderer } from './BeatSlotRenderer';
import { resolveMediaSrc } from './MediaPlate';
import { getRatioZoneLayout, resolveSupportedRatio } from './ratioLayout';

export const TikTokBeatEngine: React.FC<ResolvedTimeline> = ({
  aspectRatio,
  width,
  height,
  beats,
  jellyTheme,
  voPath,
  bgmPath,
  logoPath,
  brandName,
  brandColor,
  tagline,
  ctaText,
  subtitles,
  uiOverlays,
}) => {
  const frame = useCurrentFrame();
  const resolvedRatio = resolveSupportedRatio(aspectRatio, width, height);
  const layout = useMemo(
    () => getRatioZoneLayout(resolvedRatio),
    [resolvedRatio]
  );

  const timelineMeta = useMemo(
    () => beats.map((b) => ({ id: b.id, label: b.label })),
    [beats]
  );

  // Locate active beat for the global frame so Subtitle Zone respects per-beat toggles.
  const activeBeat = useMemo(() => {
    let cursor = 0;
    for (const beat of beats) {
      if (frame >= cursor && frame < cursor + beat.durationFrames) {
        return beat;
      }
      cursor += beat.durationFrames;
    }
    return beats[beats.length - 1];
  }, [beats, frame]);

  const activeSubtitle = useMemo(() => {
    if (!subtitles || subtitles.length === 0) return null;
    return (
      subtitles.find(
        (cue) => frame >= cue.startFrame && frame < cue.endFrame
      ) ?? null
    );
  }, [subtitles, frame]);

  const subtitleProgress = activeSubtitle
    ? clamp01(
        (frame - activeSubtitle.startFrame) /
          Math.max(1, activeSubtitle.endFrame - activeSubtitle.startFrame)
      )
    : 0;

  const accentColor = brandColor || jellyTheme.primary;
  const hasVo = Boolean(voPath);
  const stageBgColor = uiOverlays?.stageBackgroundColor ?? '#070910';
  const subtitlesDisabled =
    uiOverlays?.disableSubtitles === true ||
    (activeBeat &&
      Array.isArray(uiOverlays?.disableSubtitlesOnTypes) &&
      uiOverlays.disableSubtitlesOnTypes.includes(activeBeat.beatType));

  return (
    <div
      data-qa-role="timeline-stage"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        backgroundColor: stageBgColor,
      }}
    >
      {/* Sequential Beat Timeline */}
      <Series>
        {beats.map((beat, index) => (
          <Series.Sequence
            key={beat.id}
            durationInFrames={beat.durationFrames}
            name={`${index + 1}. ${beat.label}`}
          >
            <BeatSlotRenderer
              beat={beat}
              beats={timelineMeta}
              activeIndex={index}
              jellyTheme={jellyTheme}
              brandName={brandName}
              brandColor={brandColor}
              aspectRatio={resolvedRatio}
              logoPath={logoPath}
              tagline={tagline}
              ctaText={ctaText}
              uiOverlays={uiOverlays}
            />
          </Series.Sequence>
        ))}
      </Series>

      {/* Zone 3: Subtitle Zone */}
      {!subtitlesDisabled && activeBeat?.zoneConfig.showSubtitle && activeSubtitle && (
        <div
          style={{
            position: 'absolute',
            left: layout.minX,
            top: layout.zones.subtitle.minY,
            width: layout.maxWidth,
            height: layout.zones.subtitle.height,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 15,
            pointerEvents: 'none',
          }}
        >
          <JellySubtitleBar
            text={activeSubtitle.text}
            progress={subtitleProgress}
            accentColor={accentColor}
            fontSize={layout.subtitleFontSize}
            style={{ maxWidth: layout.maxWidth }}
          />
        </div>
      )}

      {/* Audio Layer */}
      {voPath && <Audio src={resolveMediaSrc(voPath)} volume={1} />}
      {bgmPath && (
        <Audio
          src={resolveMediaSrc(bgmPath)}
          loop
          volume={() => (hasVo ? 0.14 : 0.32)}
        />
      )}
    </div>
  );
};

export default TikTokBeatEngine;
