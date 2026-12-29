import React from 'react';
import { DEFAULT_BANNER_THEME, type BannerThemeTokens } from './types';

export interface VoucherTicketChipProps {
  /** Voucher callout text (e.g. "GIẢM ĐẾN 50% · FREESHIP") */
  text: string;
  /** Pop scale (0..1+) driven by BannerMotionRig */
  voucherScale: number;
  /** Vertical offset in px driven by BannerMotionRig */
  voucherTranslateY: number;
  /** Optional ticket width in px */
  width?: number;
  /** Optional unique SVG ID prefix */
  idPrefix?: string;
  theme?: BannerThemeTokens;
}

/**
 * Generates an SVG path for a promo voucher ticket with symmetrical serrated/scalloped
 * notches along both left and right edges.
 */
function buildSerratedTicketPath(w: number, h: number): string {
  const r = 10; // corner radius
  const notchR = 5.5;
  const notchCount = 3;
  const usableH = h - r * 2;
  const step = usableH / notchCount;

  const parts: string[] = [];
  // Top edge
  parts.push(`M ${r} 2`);
  parts.push(`L ${w - r} 2`);
  parts.push(`Q ${w - 2} 2 ${w - 2} ${r}`);

  // Right serrated edge (top to bottom)
  for (let i = 0; i < notchCount; i++) {
    const segTop = r + i * step;
    const midY = segTop + step / 2;
    const nTop = midY - notchR;
    const nBot = midY + notchR;
    parts.push(`L ${w - 2} ${nTop.toFixed(2)}`);
    parts.push(`A ${notchR} ${notchR} 0 0 0 ${w - 2} ${nBot.toFixed(2)}`);
  }

  parts.push(`L ${w - 2} ${h - r}`);
  parts.push(`Q ${w - 2} ${h - 2} ${w - r} ${h - 2}`);

  // Bottom edge
  parts.push(`L ${r} ${h - 2}`);
  parts.push(`Q 2 ${h - 2} 2 ${h - r}`);

  // Left serrated edge (bottom to top)
  for (let i = notchCount - 1; i >= 0; i--) {
    const segTop = r + i * step;
    const midY = segTop + step / 2;
    const nTop = midY - notchR;
    const nBot = midY + notchR;
    parts.push(`L 2 ${nBot.toFixed(2)}`);
    parts.push(`A ${notchR} ${notchR} 0 0 0 2 ${nTop.toFixed(2)}`);
  }

  parts.push(`L 2 ${r}`);
  parts.push(`Q 2 2 ${r} 2 Z`);
  return parts.join(' ');
}

/**
 * Layer 4b — VoucherTicketChip (Stateless Visual Primitive)
 * Serrated-edge SVG voucher ticket floating at the bottom edge of the banner,
 * acting as a visual bridge down to the main content stage.
 */
export const VoucherTicketChip: React.FC<VoucherTicketChipProps> = ({
  text,
  voucherScale,
  voucherTranslateY,
  width = 520,
  idPrefix = 'banner-voucher',
  theme = DEFAULT_BANNER_THEME,
}) => {
  const height = 62;
  const ticketPath = buildSerratedTicketPath(width, height);
  const bgGradId = `${idPrefix}-bg`;
  const opacity = Math.max(0, Math.min(1, voucherScale * 2.4));

  return (
    <div
      style={{
        position: 'relative',
        width,
        height,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity,
        transform: `translateY(${voucherTranslateY.toFixed(2)}px) scale(${Math.max(0.001, voucherScale).toFixed(4)})`,
        transformOrigin: 'center top',
        filter: 'drop-shadow(0 8px 14px rgba(82, 24, 0, 0.30))',
        userSelect: 'none',
      }}
    >
      {/* Serrated SVG Ticket Backing */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          position: 'absolute',
          inset: 0,
          overflow: 'visible',
        }}
      >
        <defs>
          <linearGradient id={bgGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.voucherStart} />
            <stop offset="100%" stopColor={theme.voucherEnd} />
          </linearGradient>
        </defs>

        {/* 2.5D extruded underside */}
        <path d={ticketPath} fill={theme.outerFrameShadow} transform="translate(0, 5)" />

        {/* Ticket body */}
        <path
          d={ticketPath}
          fill={`url(#${bgGradId})`}
          stroke={theme.voucherBorder}
          strokeWidth={3}
        />

        {/* Top glossy sheen bar */}
        <rect
          x={24}
          y={6}
          width={width - 48}
          height={10}
          rx={5}
          fill="#FFFFFF"
          opacity={0.24}
        />

        {/* Left & right vertical stub perforation lines */}
        <line
          x1={26}
          y1={12}
          x2={26}
          y2={height - 12}
          stroke={theme.voucherAccent}
          strokeWidth={2}
          strokeDasharray="4 4"
          opacity={0.85}
        />
        <line
          x1={width - 26}
          y1={12}
          x2={width - 26}
          y2={height - 12}
          stroke={theme.voucherAccent}
          strokeWidth={2}
          strokeDasharray="4 4"
          opacity={0.85}
        />
      </svg>

      {/* Ticket Label */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          padding: '0 38px',
          fontFamily: theme.fontFamily,
          fontSize: text.length > 26 ? 21 : 24,
          fontWeight: 900,
          letterSpacing: 1.1,
          color: theme.voucherText,
          textTransform: 'uppercase',
          textShadow: '0 2px 4px rgba(80, 20, 0, 0.35)',
          whiteSpace: 'nowrap',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <span style={{ color: theme.voucherAccent, fontSize: 18 }}>★</span>
        <span>{text}</span>
        <span style={{ color: theme.voucherAccent, fontSize: 18 }}>★</span>
      </div>
    </div>
  );
};
