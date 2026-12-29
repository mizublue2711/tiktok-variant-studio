import React from 'react';
import { Img, Loop, OffthreadVideo, staticFile, useVideoConfig } from 'remotion';
import { clamp01 } from '../components/props-3d/jellyTokens';

export interface MediaPlateProps {
  src?: string;
  mediaType?: 'video' | 'image';
  mediaDurationSec?: number;
  startFromFrame?: number;
  loop?: boolean;
  muted?: boolean;
  beatProgress: number;
  accentColor?: string;
  secondaryColor?: string;
}

/**
 * Resolves a media path for Remotion:
 * - External URLs, data/blob URIs, and root-absolute paths pass through directly.
 * - Relative paths inside public/ are wrapped with staticFile().
 */
export function resolveMediaSrc(src: string): string {
  if (
    src.startsWith('http://') ||
    src.startsWith('https://') ||
    src.startsWith('data:') ||
    src.startsWith('blob:') ||
    src.startsWith('/')
  ) {
    return src;
  }
  return staticFile(src);
}

export const MediaPlate: React.FC<MediaPlateProps> = ({
  src,
  mediaType = 'video',
  mediaDurationSec,
  startFromFrame = 0,
  loop = true,
  muted = true,
  beatProgress,
  accentColor = '#00E5FF',
  secondaryColor = '#7C3AED',
}) => {
  const { fps } = useVideoConfig();
  const p = clamp01(beatProgress);

  if (!src) {
    // Graceful dark jelly gradient fallback when previewing presets without ingested media.
    const driftX = 30 + p * 40;
    const driftY = 25 + Math.sin(p * Math.PI) * 30;
    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          overflow: 'hidden',
          background: `radial-gradient(circle at ${driftX.toFixed(1)}% ${driftY.toFixed(1)}%, color-mix(in srgb, ${accentColor} 38%, #0B1020) 0%, #0A0D18 52%, color-mix(in srgb, ${secondaryColor} 28%, #070910) 100%)`,
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(180deg, rgba(5,7,14,0.35) 0%, rgba(5,7,14,0.08) 45%, rgba(5,7,14,0.55) 100%)',
          }}
        />
      </div>
    );
  }

  const resolvedSrc = resolveMediaSrc(src);

  if (mediaType === 'image') {
    // Deterministic Ken Burns pan & zoom driven strictly by beatProgress.
    const scale = 1.0 + p * 0.12;
    const panX = (p - 0.5) * -28;
    const panY = (p - 0.5) * -18;

    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          overflow: 'hidden',
          backgroundColor: '#070910',
        }}
      >
        <Img
          src={resolvedSrc}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `translate3d(${panX.toFixed(2)}px, ${panY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
            transformOrigin: 'center center',
          }}
        />
      </div>
    );
  }

  const videoElement = (
    <OffthreadVideo
      src={resolvedSrc}
      startFrom={startFromFrame}
      muted={muted}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'cover',
      }}
    />
  );

  const loopDurationInFrames =
    loop && mediaDurationSec
      ? Math.floor(mediaDurationSec * fps) - startFromFrame
      : 0;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        backgroundColor: '#070910',
      }}
    >
      {loopDurationInFrames > 0 ? (
        <Loop durationInFrames={loopDurationInFrames}>{videoElement}</Loop>
      ) : (
        videoElement
      )}
    </div>
  );
};

export default MediaPlate;
