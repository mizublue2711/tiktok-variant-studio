import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';

export interface ConfettiRibbon2DProps {
  /** Number of falling ribbons and dots */
  count?: number;
  /** Color palette */
  colors?: string[];
  /** SVG viewport width */
  width?: number;
  /** SVG viewport height */
  height?: number;
  /** Vertical speed in pixels per frame */
  speed?: number;
  /** Deterministic PRNG seed */
  seed?: number;
  /** Overall layer opacity */
  opacity?: number;
  /** Optional wrapper style */
  style?: React.CSSProperties;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * ConfettiRibbon2D
 * Deterministic full-frame SVG overlay of falling ribbons & dots along sine waves.
 */
export const ConfettiRibbon2D: React.FC<ConfettiRibbon2DProps> = ({
  count = 24,
  colors = ['#FF7600', '#F4DE6A', '#DD6B20', '#FFFFFF', '#E53E3E'],
  width = 1080,
  height = 1920,
  speed = 3.2,
  seed = 2026,
  opacity = 0.72,
  style,
}) => {
  const frame = useCurrentFrame();

  const items = React.useMemo(() => {
    const rand = seededRandom(seed);
    return Array.from({ length: count }, (_, i) => {
      const isRibbon = i % 3 !== 0;
      return {
        id: i,
        isRibbon,
        baseX: rand() * width,
        baseY: rand() * height,
        size: isRibbon ? 14 + rand() * 14 : 6 + rand() * 7,
        speedMul: 0.65 + rand() * 0.75,
        swayAmp: 18 + rand() * 34,
        swayFreq: 0.03 + rand() * 0.035,
        phase: rand() * Math.PI * 2,
        rotSpeed: (rand() - 0.5) * 5,
        color: colors[i % colors.length],
      };
    });
  }, [count, colors, width, height, seed]);

  const fadeIn = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        opacity: opacity * fadeIn,
        ...style,
      }}
    >
      {items.map((item) => {
        const travel = height + 120;
        const y = ((item.baseY + frame * speed * item.speedMul) % travel) - 60;
        const x = item.baseX + Math.sin(frame * item.swayFreq + item.phase) * item.swayAmp;
        const rot = frame * item.rotSpeed;

        if (!item.isRibbon) {
          return (
            <circle
              key={item.id}
              cx={x.toFixed(1)}
              cy={y.toFixed(1)}
              r={(item.size * 0.65).toFixed(1)}
              fill={item.color}
            />
          );
        }

        const halfW = item.size * 0.5;
        const halfH = item.size * 0.24;
        return (
          <g
            key={item.id}
            transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${rot.toFixed(1)})`}
          >
            <rect
              x={(-halfW).toFixed(1)}
              y={(-halfH).toFixed(1)}
              width={(halfW * 2).toFixed(1)}
              height={(halfH * 2).toFixed(1)}
              rx={halfH.toFixed(1)}
              fill={item.color}
            />
          </g>
        );
      })}
    </svg>
  );
};

export default ConfettiRibbon2D;
