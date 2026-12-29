import React from 'react';

export interface ApricotBranch2DProps {
  /** Rendered width in pixels */
  width?: number;
  /** Rendered height in pixels */
  height?: number;
  /** Growth progress from 0 (hidden) to 1 (fully drawn) */
  growthProgress?: number;
  /** Main branch stroke color */
  branchColor?: string;
  /** Subtle highlight stroke color along upper curve */
  highlightColor?: string;
  /** Small flower bud color */
  budColor?: string;
  /** Small leaf color */
  leafColor?: string;
  /** Mirror horizontally for right-side placement */
  flipX?: boolean;
  /** Overall opacity (0..1) */
  opacity?: number;
  /** Optional wrapper style */
  style?: React.CSSProperties;
  /** Optional className */
  className?: string;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const remap01 = (v: number, start: number, end: number): number =>
  clamp01((v - start) / Math.max(0.0001, end - start));

/**
 * ApricotBranch2D
 * Pure stateless SVG apricot branch with soft twigs, small buds, and leaves.
 * Zero timeline hooks or GSAP — drive growth strictly via `growthProgress` (0..1).
 */
export const ApricotBranch2D: React.FC<ApricotBranch2DProps> = ({
  width = 340,
  height = 240,
  growthProgress = 1,
  branchColor = '#7C3F18',
  highlightColor = '#DD6B20',
  budColor = '#F4DE6A',
  leafColor = '#39A26A',
  flipX = false,
  opacity = 1,
  style,
  className,
}) => {
  const g = clamp01(growthProgress);
  const twig1 = remap01(g, 0.22, 0.72);
  const twig2 = remap01(g, 0.40, 0.88);
  const twig3 = remap01(g, 0.56, 1.0);
  const detailScale = remap01(g, 0.45, 0.95);

  return (
    <div
      className={className}
      style={{
        width,
        height,
        pointerEvents: 'none',
        opacity,
        transform: flipX ? 'scaleX(-1)' : undefined,
        transformOrigin: 'center center',
        ...style,
      }}
    >
      <svg
        width={width}
        height={height}
        viewBox="0 0 340 240"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Main sweeping branch */}
        <path
          d="M -6 18 C 34 38, 72 64, 118 74 C 166 84, 206 108, 250 140 C 276 159, 298 168, 326 172"
          stroke={branchColor}
          strokeWidth={11}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - g}
        />
        {/* Warm bark highlight */}
        <path
          d="M -4 14 C 36 33, 74 59, 120 69 C 166 79, 205 103, 248 135"
          stroke={highlightColor}
          strokeWidth={2.5}
          strokeLinecap="round"
          opacity={0.45}
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - g}
        />

        {/* Upper twig 1 */}
        <path
          d="M 86 64 C 102 44, 128 30, 160 24"
          stroke={branchColor}
          strokeWidth={6}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - twig1}
        />
        {/* Lower twig 2 */}
        <path
          d="M 146 84 C 138 118, 120 148, 92 174"
          stroke={branchColor}
          strokeWidth={5.5}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - twig2}
        />
        {/* Forward twig 3 */}
        <path
          d="M 218 118 C 242 98, 272 88, 304 90"
          stroke={branchColor}
          strokeWidth={4.5}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - twig3}
        />

        {/* Small tender leaves */}
        <g opacity={detailScale}>
          <ellipse
            cx={164}
            cy={21}
            rx={10}
            ry={4.5}
            fill={leafColor}
            transform={`translate(164 21) rotate(-24) scale(${detailScale.toFixed(3)}) translate(-164 -21)`}
          />
          <ellipse
            cx={88}
            cy={176}
            rx={9.5}
            ry={4.2}
            fill={leafColor}
            transform={`translate(88 176) rotate(42) scale(${detailScale.toFixed(3)}) translate(-88 -176)`}
          />
          <ellipse
            cx={308}
            cy={88}
            rx={9}
            ry={4}
            fill={leafColor}
            transform={`translate(308 88) rotate(-14) scale(${detailScale.toFixed(3)}) translate(-308 -88)`}
          />
          <ellipse
            cx={202}
            cy={102}
            rx={7.5}
            ry={3.4}
            fill={leafColor}
            opacity={0.85}
            transform={`translate(202 102) rotate(-32) scale(${detailScale.toFixed(3)}) translate(-202 -102)`}
          />
        </g>

        {/* Small apricot buds */}
        <g opacity={detailScale}>
          <circle cx={128} cy={38} r={5.2 * detailScale} fill={budColor} stroke={highlightColor} strokeWidth={1.6} />
          <circle cx={116} cy={148} r={4.8 * detailScale} fill={budColor} stroke={highlightColor} strokeWidth={1.5} />
          <circle cx={268} cy={95} r={4.6 * detailScale} fill={budColor} stroke={highlightColor} strokeWidth={1.5} />
          <circle cx={324} cy={170} r={5.5 * detailScale} fill={budColor} stroke={highlightColor} strokeWidth={1.6} />
          <circle cx={184} cy={128} r={4.2 * detailScale} fill={budColor} stroke="#E53E3E" strokeWidth={1.2} />
        </g>
      </svg>
    </div>
  );
};

export default ApricotBranch2D;
