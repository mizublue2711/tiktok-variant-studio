import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useScroll,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { useDemoLocale } from '../i18n/context';
import type { DemoDictionary, WorkflowCardCopy } from '../i18n/types';

export interface WorkflowStackingSectionProps {
  reducedMotion: boolean;
}

/* ──────────────────────────────────────────────────────────────────────────
 * INFOGRAPHIC 01: 3 Nguồn Đầu Vào → Dữ Liệu Chuẩn Hóa → Sẵn Sàng Lắp Ráp
 * ────────────────────────────────────────────────────────────────────────── */
const WorkflowInfographicStep01: React.FC<{
  animateActive: boolean;
  copy: DemoDictionary['workflow']['svg01'];
}> = ({ animateActive, copy }) => {
  const pathTop = 'M 174 68 C 204 68, 204 148, 232 148';
  const pathMid = 'M 174 158 L 232 158';
  const pathBot = 'M 174 248 C 204 248, 204 168, 232 168';
  const pathOut = 'M 384 158 L 424 158';

  const sources = [
    {
      id: 'deal',
      y: 38,
      title: copy.sources[0].title,
      sub: copy.sources[0].sub,
      path: pathTop,
      delay: 0,
      glyph: (
        <g transform="translate(20, 51)">
          <rect
            x="0"
            y="0"
            width="24"
            height="32"
            rx="4"
            fill="#141418"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.2"
          />
          <line x1="5" y1="9" x2="19" y2="9" stroke="#FF7600" strokeWidth="1.6" />
          <line x1="5" y1="15" x2="19" y2="15" stroke="rgba(244,242,238,0.45)" strokeWidth="1.2" />
          <line x1="5" y1="20" x2="15" y2="20" stroke="rgba(244,242,238,0.45)" strokeWidth="1.2" />
          <line x1="5" y1="25" x2="17" y2="25" stroke="rgba(244,242,238,0.35)" strokeWidth="1.2" />
        </g>
      ),
    },
    {
      id: 'web',
      y: 128,
      title: copy.sources[1].title,
      sub: copy.sources[1].sub,
      path: pathMid,
      delay: 0.45,
      glyph: (
        <g transform="translate(20, 142)">
          <rect
            x="0"
            y="0"
            width="24"
            height="30"
            rx="4"
            fill="#141418"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.2"
          />
          <circle cx="8" cy="10" r="3" fill="rgba(255,118,0,0.85)" />
          <path
            d="M 4 24 L 10 16 L 14 20 L 17 17 L 20 24 Z"
            fill="rgba(244,242,238,0.55)"
          />
        </g>
      ),
    },
    {
      id: 'clip',
      y: 218,
      title: copy.sources[2].title,
      sub: copy.sources[2].sub,
      path: pathBot,
      delay: 0.9,
      glyph: (
        <g transform="translate(20, 231)">
          <rect
            x="3"
            y="0"
            width="18"
            height="32"
            rx="4"
            fill="#141418"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.2"
          />
          <polygon points="10,11 10,21 17,16" fill="#FF7600" />
          <circle cx="12" cy="27" r="1.4" fill="rgba(244,242,238,0.5)" />
        </g>
      ),
    },
  ];

  return (
    <svg
      viewBox="0 0 560 320"
      role="img"
      className="wf-svg"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="wf-grid-01" width="24" height="24" patternUnits="userSpaceOnUse">
          <path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke="rgba(255,255,255,0.032)"
            strokeWidth="1"
          />
        </pattern>
        <linearGradient id="wf-hub-grad-01" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1A1511" />
          <stop offset="100%" stopColor="#0D0D10" />
        </linearGradient>
        <linearGradient id="wf-out-grad-01" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#17171B" />
          <stop offset="100%" stopColor="#0D0D10" />
        </linearGradient>
        <filter id="wf-glow-01" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="560" height="320" fill="url(#wf-grid-01)" />

      {/* Top technical header inside SVG */}
      <text x="16" y="22" className="wf-svg-meta">
        {copy.topLeft}
      </text>
      <text x="544" y="22" textAnchor="end" className="wf-svg-meta-accent">
        {copy.topRight}
      </text>

      {/* Connector Base Paths */}
      {sources.map((src) => (
        <g key={`wire-${src.id}`}>
          <path
            d={src.path}
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1.75"
          />
          <motion.path
            d={src.path}
            fill="none"
            stroke="#FF7600"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="18 140"
            filter="url(#wf-glow-01)"
            initial={{ strokeDashoffset: 36, opacity: 0.9 }}
            animate={
              animateActive
                ? { strokeDashoffset: [36, -122], opacity: [0.25, 1, 1, 0.25] }
                : { strokeDashoffset: 0, opacity: 0.9 }
            }
            transition={
              animateActive
                ? {
                    duration: 2.2,
                    repeat: Infinity,
                    ease: 'linear',
                    delay: src.delay,
                  }
                : { duration: 0.3 }
            }
          />
          <circle cx="174" cy={src.y + 30} r="3" fill="#FF7600" />
        </g>
      ))}

      {/* Output arrow connector */}
      <path
        d={pathOut}
        fill="none"
        stroke="rgba(255,255,255,0.18)"
        strokeWidth="2"
      />
      <motion.path
        d={pathOut}
        fill="none"
        stroke="#FF7600"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="14 60"
        filter="url(#wf-glow-01)"
        initial={{ strokeDashoffset: 18, opacity: 0.9 }}
        animate={
          animateActive
            ? { strokeDashoffset: [18, -56], opacity: [0.4, 1, 0.4] }
            : { strokeDashoffset: 0, opacity: 0.95 }
        }
        transition={
          animateActive
            ? { duration: 1.4, repeat: Infinity, ease: 'linear', delay: 0.3 }
            : { duration: 0.3 }
        }
      />
      <polygon points="421,152 431,158 421,164" fill="#FF7600" />

      {/* 3 Source Cards */}
      {sources.map((src) => (
        <g key={src.id}>
          <rect
            x="12"
            y={src.y}
            width="162"
            height="60"
            rx="10"
            fill="#0F0F12"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1"
          />
          {src.glyph}
          <text x="53" y={src.y + 26} className="wf-svg-label">
            {src.title}
          </text>
          <text x="53" y={src.y + 42} className="wf-svg-sub">
            {src.sub}
          </text>
        </g>
      ))}

      {/* Center Hub: Dữ liệu Chuẩn hóa */}
      <g>
        <motion.rect
          x="228"
          y="96"
          width="158"
          height="124"
          rx="14"
          fill="none"
          stroke="rgba(255,118,0,0.45)"
          strokeWidth="1"
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          animate={
            animateActive
              ? { scale: [1, 1.045, 1], opacity: [0.25, 0.65, 0.25] }
              : { scale: 1, opacity: 0.35 }
          }
          transition={
            animateActive
              ? { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.3 }
          }
        />
        <rect
          x="232"
          y="100"
          width="150"
          height="116"
          rx="12"
          fill="url(#wf-hub-grad-01)"
          stroke="rgba(255,118,0,0.72)"
          strokeWidth="1.4"
        />
        <circle cx="249" cy="119" r="3.5" fill="#FF7600" />
        <text x="259" y="122" className="wf-svg-meta-accent">
          {copy.hubTag}
        </text>
        <text x="307" y="150" textAnchor="middle" className="wf-svg-title-lg">
          {copy.hubLine1}
        </text>
        <text x="307" y="170" textAnchor="middle" className="wf-svg-title-lg">
          {copy.hubLine2}
        </text>
        {/* JSON Schema Pill */}
        <rect
          x="248"
          y="184"
          width="118"
          height="20"
          rx="4"
          fill="rgba(255,118,0,0.12)"
          stroke="rgba(255,118,0,0.36)"
          strokeWidth="1"
        />
        <text x="307" y="197.5" textAnchor="middle" className="wf-svg-pill-text">
          {copy.hubPill}
        </text>
      </g>

      {/* Right Target Block: Sẵn sàng lắp ráp */}
      <g>
        <rect
          x="432"
          y="108"
          width="114"
          height="100"
          rx="12"
          fill="url(#wf-out-grad-01)"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.2"
        />
        <circle
          cx="489"
          cy="132"
          r="11"
          fill="rgba(255,118,0,0.16)"
          stroke="#FF7600"
          strokeWidth="1.2"
        />
        <path
          d="M 484 132 L 488 136 L 495 128"
          fill="none"
          stroke="#FF7600"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text x="489" y="164" textAnchor="middle" className="wf-svg-label">
          {copy.outLine1}
        </text>
        <text x="489" y="180" textAnchor="middle" className="wf-svg-label">
          {copy.outLine2}
        </text>
        <text x="489" y="196" textAnchor="middle" className="wf-svg-sub">
          {copy.outSub}
        </text>
      </g>

      {/* Bottom Caption Bar */}
      <line
        x1="16"
        y1="292"
        x2="544"
        y2="292"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="1"
      />
      <text x="16" y="309" className="wf-svg-sub">
        {copy.bottomLeft}
      </text>
      <text x="544" y="309" textAnchor="end" className="wf-svg-meta">
        {copy.bottomRight}
      </text>
    </svg>
  );
};

/* ──────────────────────────────────────────────────────────────────────────
 * INFOGRAPHIC 02: 1 Dữ Liệu Gốc → Nhận Diện + Safe-Zone → 5 Hook & 3 Tỷ Lệ
 * ────────────────────────────────────────────────────────────────────────── */
const WorkflowInfographicStep02: React.FC<{
  animateActive: boolean;
  copy: DemoDictionary['workflow']['svg02'];
}> = ({ animateActive, copy }) => {
  const hookItems = ['H01', 'H02', 'H03', 'H04', 'H05'];
  const ratioItems = [
    { label: '9:16', platform: copy.ratioPlatforms[0], x: 400, y: 179, w: 30, h: 48 },
    { label: '4:5', platform: copy.ratioPlatforms[1], x: 444, y: 187, w: 34, h: 40 },
    { label: '1:1', platform: copy.ratioPlatforms[2], x: 492, y: 193, w: 34, h: 34 },
  ];

  return (
    <svg
      viewBox="0 0 560 320"
      role="img"
      className="wf-svg"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="wf-grid-02" width="24" height="24" patternUnits="userSpaceOnUse">
          <path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke="rgba(255,255,255,0.032)"
            strokeWidth="1"
          />
        </pattern>
        <linearGradient id="wf-scan-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(255,118,0,0)" />
          <stop offset="50%" stopColor="rgba(255,118,0,0.45)" />
          <stop offset="100%" stopColor="rgba(255,118,0,0)" />
        </linearGradient>
      </defs>

      <rect width="560" height="320" fill="url(#wf-grid-02)" />

      {/* Top metadata */}
      <text x="16" y="22" className="wf-svg-meta">
        {copy.topLeft}
      </text>
      <text x="544" y="22" textAnchor="end" className="wf-svg-meta-accent">
        {copy.topRight}
      </text>

      {/* Connector: Input -> Filter */}
      <line x1="122" y1="146" x2="156" y2="146" stroke="rgba(255,255,255,0.18)" strokeWidth="2" />
      <motion.line
        x1="122"
        y1="146"
        x2="156"
        y2="146"
        stroke="#FF7600"
        strokeWidth="2.5"
        strokeDasharray="10 34"
        animate={animateActive ? { strokeDashoffset: [12, -32] } : { strokeDashoffset: 0 }}
        transition={animateActive ? { duration: 1.5, repeat: Infinity, ease: 'linear' } : { duration: 0.3 }}
      />
      <polygon points="152,141 160,146 152,151" fill="#FF7600" />

      {/* Split Connectors: Filter -> 2 Output Clusters */}
      <path
        d="M 332 132 C 358 132, 358 92, 382 92"
        fill="none"
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="1.75"
      />
      <motion.path
        d="M 332 132 C 358 132, 358 92, 382 92"
        fill="none"
        stroke="#FF7600"
        strokeWidth="2.4"
        strokeDasharray="16 80"
        animate={animateActive ? { strokeDashoffset: [20, -76] } : { strokeDashoffset: 0 }}
        transition={animateActive ? { duration: 1.9, repeat: Infinity, ease: 'linear' } : { duration: 0.3 }}
      />
      <polygon points="378,87 386,92 378,97" fill="#FF7600" />

      <path
        d="M 332 162 C 358 162, 358 202, 382 202"
        fill="none"
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="1.75"
      />
      <motion.path
        d="M 332 162 C 358 162, 358 202, 382 202"
        fill="none"
        stroke="#FF7600"
        strokeWidth="2.4"
        strokeDasharray="16 80"
        animate={animateActive ? { strokeDashoffset: [20, -76] } : { strokeDashoffset: 0 }}
        transition={
          animateActive
            ? { duration: 1.9, repeat: Infinity, ease: 'linear', delay: 0.5 }
            : { duration: 0.3 }
        }
      />
      <polygon points="378,197 386,202 378,207" fill="#FF7600" />

      {/* Left Card: 1 Dữ liệu gốc */}
      <g>
        <rect
          x="14"
          y="96"
          width="108"
          height="100"
          rx="12"
          fill="#0F0F12"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="1.2"
        />
        <rect
          x="28"
          y="112"
          width="36"
          height="22"
          rx="4"
          fill="rgba(255,118,0,0.18)"
          stroke="#FF7600"
          strokeWidth="1"
        />
        <text x="46" y="127" textAnchor="middle" className="wf-svg-pill-text">
          1×
        </text>
        <text x="28" y="156" className="wf-svg-label">
          {copy.leftLine1}
        </text>
        <text x="28" y="172" className="wf-svg-label">
          {copy.leftLine2}
        </text>
        <text x="28" y="186" className="wf-svg-sub">
          {copy.leftSub}
        </text>
      </g>

      {/* Center Filter Card: Nhận diện KINGFOODMART + Quét Safe-Zone */}
      <g>
        <rect
          x="160"
          y="64"
          width="172"
          height="164"
          rx="14"
          fill="#101014"
          stroke="rgba(255,118,0,0.68)"
          strokeWidth="1.4"
        />
        <rect
          x="172"
          y="78"
          width="148"
          height="24"
          rx="5"
          fill="rgba(255,118,0,0.16)"
          stroke="rgba(255,118,0,0.45)"
          strokeWidth="1"
        />
        <text x="246" y="94" textAnchor="middle" className="wf-svg-meta-accent">
          KINGFOODMART
        </text>

        {/* Inner Safe-Zone Wireframe + Scanline */}
        <g>
          <rect
            x="176"
            y="114"
            width="140"
            height="68"
            rx="8"
            fill="#070708"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1"
            strokeDasharray="4 3"
          />
          {/* Corner HUD ticks */}
          <path d="M 184 128 L 184 121 L 191 121" fill="none" stroke="#FF7600" strokeWidth="1.5" />
          <path d="M 308 128 L 308 121 L 301 121" fill="none" stroke="#FF7600" strokeWidth="1.5" />
          <path d="M 184 168 L 184 175 L 191 175" fill="none" stroke="#FF7600" strokeWidth="1.5" />
          <path d="M 308 168 L 308 175 L 301 175" fill="none" stroke="#FF7600" strokeWidth="1.5" />

          <text x="246" y="142" textAnchor="middle" className="wf-svg-label">
            {copy.scanTitle}
          </text>
          <text x="246" y="159" textAnchor="middle" className="wf-svg-sub">
            {copy.scanSub}
          </text>

          <motion.rect
            x="178"
            y="118"
            width="136"
            height="14"
            fill="url(#wf-scan-grad)"
            animate={animateActive ? { y: [118, 166, 118] } : { y: 142, opacity: 0.45 }}
            transition={
              animateActive
                ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 0.3 }
            }
          />
        </g>

        {/* Pass badge */}
        <rect
          x="184"
          y="194"
          width="124"
          height="22"
          rx="999"
          fill="rgba(52,211,153,0.14)"
          stroke="rgba(52,211,153,0.55)"
          strokeWidth="1"
        />
        <text x="246" y="209" textAnchor="middle" className="wf-svg-pass">
          {copy.passBadge}
        </text>
      </g>

      {/* Output Cluster A: 5 Hook A/B Test */}
      <g>
        <rect
          x="386"
          y="42"
          width="160"
          height="100"
          rx="12"
          fill="#0F0F12"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1"
        />
        <text x="400" y="64" className="wf-svg-label">
          {copy.clusterATitle}
        </text>
        <text x="400" y="79" className="wf-svg-sub">
          {copy.clusterASub}
        </text>
        {hookItems.map((h, i) => (
          <motion.g
            key={h}
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            animate={
              animateActive
                ? {
                    opacity: [0.65, 1, 0.65],
                    y: [0, -3, 0],
                  }
                : { opacity: 1, y: 0 }
            }
            transition={
              animateActive
                ? {
                    duration: 1.8,
                    repeat: Infinity,
                    ease: 'easeInOut',
                    delay: i * 0.18,
                  }
                : { duration: 0.3 }
            }
          >
            <rect
              x={400 + i * 27}
              y={94}
              width="23"
              height="34"
              rx="4"
              fill={i === 0 ? 'rgba(255,118,0,0.22)' : '#17171B'}
              stroke={i === 0 ? '#FF7600' : 'rgba(255,255,255,0.18)'}
              strokeWidth="1"
            />
            <text
              x={400 + i * 27 + 11.5}
              y={114}
              textAnchor="middle"
              className={i === 0 ? 'wf-svg-mini-accent' : 'wf-svg-mini'}
            >
              {h}
            </text>
          </motion.g>
        ))}
      </g>

      {/* Output Cluster B: 3 Tỷ lệ (9:16 · 4:5 · 1:1) */}
      <g>
        <rect
          x="386"
          y="152"
          width="160"
          height="104"
          rx="12"
          fill="#0F0F12"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1"
        />
        <text x="400" y="172" className="wf-svg-label">
          {copy.clusterBTitle}
        </text>
        {ratioItems.map((r, i) => (
          <g key={r.label}>
            <motion.rect
              x={r.x}
              y={r.y}
              width={r.w}
              height={r.h}
              rx="4"
              fill={i === 0 ? 'rgba(255,118,0,0.18)' : '#17171B'}
              stroke={i === 0 ? '#FF7600' : 'rgba(255,255,255,0.26)'}
              strokeWidth="1.2"
              animate={
                animateActive
                  ? { strokeOpacity: [0.55, 1, 0.55] }
                  : { strokeOpacity: 0.9 }
              }
              transition={
                animateActive
                  ? {
                      duration: 2,
                      repeat: Infinity,
                      ease: 'easeInOut',
                      delay: i * 0.35,
                    }
                  : { duration: 0.3 }
              }
            />
            <text
              x={r.x + r.w / 2}
              y={r.y + r.h / 2 + 3.5}
              textAnchor="middle"
              className={i === 0 ? 'wf-svg-mini-accent' : 'wf-svg-mini'}
            >
              {r.label}
            </text>
            <text
              x={r.x + r.w / 2}
              y="244"
              textAnchor="middle"
              className="wf-svg-micro"
            >
              {r.platform}
            </text>
          </g>
        ))}
      </g>

      {/* Bottom Speed Bar: 5–10 phút/bản */}
      <g>
        <rect
          x="14"
          y="272"
          width="532"
          height="34"
          rx="8"
          fill="#0F0F12"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="1"
        />
        <text x="28" y="293" className="wf-svg-meta">
          {copy.speedLabel}
        </text>
        <rect x="176" y="285" width="244" height="8" rx="4" fill="rgba(255,255,255,0.1)" />
        <motion.rect
          x="176"
          y="285"
          width="244"
          height="8"
          rx="4"
          fill="#FF7600"
          style={{ transformBox: 'fill-box', transformOrigin: 'left center' }}
          animate={animateActive ? { scaleX: [0.35, 1, 0.88, 1] } : { scaleX: 0.92 }}
          transition={
            animateActive
              ? { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.3 }
          }
        />
        <text x="532" y="293" textAnchor="end" className="wf-svg-speed">
          {copy.speedValue}
        </text>
      </g>
    </svg>
  );
};

/* ──────────────────────────────────────────────────────────────────────────
 * INFOGRAPHIC 03: Biểu Đồ Giữ Chân 3s + TOP HOOK → Vòng Lặp Nhân Bản Mở Rộng
 * ────────────────────────────────────────────────────────────────────────── */
const WorkflowInfographicStep03: React.FC<{
  animateActive: boolean;
  copy: DemoDictionary['workflow']['svg03'];
}> = ({ animateActive, copy }) => {
  const baselineY = 228;
  const bars = [
    { id: 'H01', x: 54, hBase: 56, hAlt: 46, pct: '38%', win: false },
    { id: 'H02', x: 108, hBase: 76, hAlt: 64, pct: '49%', win: false },
    { id: 'H03', x: 162, hBase: 106, hAlt: 94, pct: '74%', win: true },
    { id: 'H04', x: 216, hBase: 64, hAlt: 52, pct: '42%', win: false },
  ];

  const loopForward = 'M 294 134 C 324 134, 326 146, 358 146';
  const loopReturn = 'M 452 214 L 452 268 Q 452 280 440 280 L 182 280 Q 170 280 170 268 L 170 248';

  return (
    <svg
      viewBox="0 0 560 320"
      role="img"
      className="wf-svg"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="wf-grid-03" width="24" height="24" patternUnits="userSpaceOnUse">
          <path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke="rgba(255,255,255,0.032)"
            strokeWidth="1"
          />
        </pattern>
        <linearGradient id="wf-win-bar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FF963A" />
          <stop offset="100%" stopColor="#FF7600" />
        </linearGradient>
      </defs>

      <rect width="560" height="320" fill="url(#wf-grid-03)" />

      {/* Top meta */}
      <text x="16" y="22" className="wf-svg-meta">
        {copy.topLeft}
      </text>
      <text x="544" y="22" textAnchor="end" className="wf-svg-meta-accent">
        {copy.topRight}
      </text>

      {/* Left Panel: 3-Second Retention Bar Chart */}
      <rect
        x="16"
        y="40"
        width="278"
        height="208"
        rx="12"
        fill="#0F0F12"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1"
      />
      <text x="32" y="61" className="wf-svg-label">
        {copy.chartTitle}
      </text>
      <text x="32" y="76" className="wf-svg-sub">
        {copy.chartSub}
      </text>

      {/* Chart grid lines */}
      {[124, 158, 194].map((gy) => (
        <line
          key={gy}
          x1="34"
          y1={gy}
          x2="274"
          y2={gy}
          stroke="rgba(255,255,255,0.07)"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
      ))}
      <line x1="34" y1={baselineY} x2="274" y2={baselineY} stroke="rgba(255,255,255,0.22)" strokeWidth="1" />

      {/* Animated Bars */}
      {bars.map((b, i) => (
        <g key={b.id}>
          <motion.rect
            x={b.x}
            y={baselineY - b.hBase}
            width="34"
            height={b.hBase}
            rx="5"
            fill={b.win ? 'url(#wf-win-bar)' : 'rgba(255,255,255,0.16)'}
            stroke={b.win ? '#FFB36B' : 'rgba(255,255,255,0.12)'}
            strokeWidth={b.win ? 1.2 : 0.8}
            style={{ transformBox: 'fill-box', transformOrigin: 'bottom center' }}
            animate={
              animateActive
                ? { scaleY: [1, b.hAlt / b.hBase, 1] }
                : { scaleY: 1 }
            }
            transition={
              animateActive
                ? {
                    duration: b.win ? 2.2 : 2.6,
                    repeat: Infinity,
                    ease: 'easeInOut',
                    delay: i * 0.22,
                  }
                : { duration: 0.3 }
            }
          />
          <text
            x={b.x + 17}
            y={baselineY - b.hBase - 8}
            textAnchor="middle"
            className={b.win ? 'wf-svg-meta-accent' : 'wf-svg-mini'}
          >
            {b.pct}
          </text>
          <text
            x={b.x + 17}
            y={baselineY + 14}
            textAnchor="middle"
            className={b.win ? 'wf-svg-mini-accent' : 'wf-svg-micro'}
          >
            {b.id}
          </text>
        </g>
      ))}

      {/* TOP HOOK Badge above winning bar (H03) — clear gap above 74% & header */}
      <motion.g
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        animate={animateActive ? { y: [0, -3, 0] } : { y: 0 }}
        transition={
          animateActive
            ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 0.3 }
        }
      >
        <rect
          x="145"
          y="78"
          width="68"
          height="20"
          rx="999"
          fill="#FF7600"
        />
        <text x="179" y="91.5" textAnchor="middle" className="wf-svg-badge-dark">
          {copy.topHookBadge}
        </text>
      </motion.g>

      {/* Forward arrow: Winning Bar -> Scale Variants Block */}
      <path
        d={loopForward}
        fill="none"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="2"
      />
      <motion.path
        d={loopForward}
        fill="none"
        stroke="#FF7600"
        strokeWidth="2.5"
        strokeDasharray="16 64"
        animate={animateActive ? { strokeDashoffset: [18, -62] } : { strokeDashoffset: 0 }}
        transition={
          animateActive
            ? { duration: 1.5, repeat: Infinity, ease: 'linear' }
            : { duration: 0.3 }
        }
      />
      <polygon points="354,141 362,146 354,151" fill="#FF7600" />

      {/* Right Panel: Nhân bản biến thể mở rộng */}
      <g>
        <rect
          x="362"
          y="78"
          width="182"
          height="136"
          rx="12"
          fill="#101014"
          stroke="rgba(255,118,0,0.62)"
          strokeWidth="1.4"
        />
        <circle cx="380" cy="98" r="3.5" fill="#FF7600" />
        <text x="390" y="101" className="wf-svg-meta-accent">
          {copy.scaleTag}
        </text>
        <text x="378" y="124" className="wf-svg-label">
          {copy.scaleLine1}
        </text>
        <text x="378" y="140" className="wf-svg-label">
          {copy.scaleLine2}
        </text>

        {/* Derived winning variations */}
        {copy.derivedLabels.map((lbl, idx) => (
          <motion.g
            key={lbl}
            animate={
              animateActive
                ? { opacity: [0.7, 1, 0.7] }
                : { opacity: 1 }
            }
            transition={
              animateActive
                ? {
                    duration: 1.8,
                    repeat: Infinity,
                    ease: 'easeInOut',
                    delay: idx * 0.3,
                  }
                : { duration: 0.3 }
            }
          >
            <rect
              x="378"
              y={152 + idx * 18}
              width="148"
              height="14"
              rx="3"
              fill={idx === 0 ? 'rgba(255,118,0,0.18)' : 'rgba(255,255,255,0.06)'}
              stroke={idx === 0 ? 'rgba(255,118,0,0.45)' : 'rgba(255,255,255,0.12)'}
              strokeWidth="0.8"
            />
            <text x="385" y={162 + idx * 18} className="wf-svg-micro">
              {lbl}
            </text>
            <text x="518" y={162 + idx * 18} textAnchor="end" className="wf-svg-mini-accent">
              +1
            </text>
          </motion.g>
        ))}
      </g>

      {/* Closed Feedback Loop Return Arrow */}
      <path
        d={loopReturn}
        fill="none"
        stroke="rgba(255,118,0,0.28)"
        strokeWidth="1.75"
        strokeDasharray="6 5"
      />
      <motion.path
        d={loopReturn}
        fill="none"
        stroke="#FF7600"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="24 280"
        animate={animateActive ? { strokeDashoffset: [24, -280] } : { strokeDashoffset: 0 }}
        transition={
          animateActive
            ? { duration: 2.8, repeat: Infinity, ease: 'linear' }
            : { duration: 0.3 }
        }
      />
      <polygon points="165,254 170,245 175,254" fill="#FF7600" />
      <rect x="221" y="270" width="192" height="20" rx="999" fill="#0B0B0D" stroke="rgba(255,118,0,0.42)" strokeWidth="1" />
      <text x="317" y="283.5" textAnchor="middle" className="wf-svg-pill-text">
        {copy.loopPill}
      </text>

      {/* Bottom meta caption */}
      <text x="16" y="309" className="wf-svg-sub">
        {copy.bottomLeft}
      </text>
      <text x="544" y="309" textAnchor="end" className="wf-svg-meta">
        {copy.bottomRight}
      </text>
    </svg>
  );
};

/* ──────────────────────────────────────────────────────────────────────────
 * SINGLE STACKING CARD WRAPPER
 * ────────────────────────────────────────────────────────────────────────── */
interface StackingCardProps {
  step: '01' | '02' | '03';
  copy: WorkflowCardCopy;
  workflowCopy: DemoDictionary['workflow'];
  index: 0 | 1 | 2;
  scaleMV: MotionValue<number>;
  scrimOpacityMV: MotionValue<number>;
  isStatic: boolean;
  reducedMotion: boolean;
}

const WorkflowStackCard: React.FC<StackingCardProps> = ({
  step,
  copy,
  workflowCopy,
  index,
  scaleMV,
  scrimOpacityMV,
  isStatic,
  reducedMotion,
}) => {
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(surfaceRef, { amount: 0.18 });
  const animateActive = isInView && !reducedMotion;

  return (
    <article
      className="workflow-stack-card"
      data-step={step}
      style={{ '--stack-idx': index } as React.CSSProperties}
    >
      <motion.div
        ref={surfaceRef}
        className="workflow-stack-card__surface"
        style={
          isStatic
            ? undefined
            : {
                scale: scaleMV,
                transformOrigin: 'top center',
              }
        }
      >
        {/* Top 24px Spine — remains visible when subsequent cards stack on top */}
        <div className="workflow-card__spine">
          <div className="workflow-card__spine-left">
            <span className="workflow-card__spine-dot" aria-hidden="true" />
            <span className="type-mono-tag workflow-card__spine-label">
              {copy.spineLabel}
            </span>
          </div>
          <span className="type-mono-tag workflow-card__spine-index">
            {copy.spineIndex}
          </span>
        </div>

        {/* 2-Column Body: Left Copy (~44%) + Right Infographic (~56%) */}
        <div className="workflow-card__body">
          <div className="workflow-card__copy">
            <div className="step-numeral" aria-hidden="true">
              {step}
            </div>
            <div className="type-mono-tag workflow-card__mono">
              {copy.monoTag}
            </div>
            <h3 className="step-title workflow-card__title">{copy.title}</h3>
            <p className="step-desc workflow-card__desc">{copy.description}</p>
            <div className="step-tag type-mono-tag workflow-card__tag">
              {copy.footerTag}
            </div>
          </div>

          <div
            className="workflow-card__visual"
            role="img"
            aria-label={copy.visualAriaLabel}
          >
            {step === '01' && (
              <WorkflowInfographicStep01
                animateActive={animateActive}
                copy={workflowCopy.svg01}
              />
            )}
            {step === '02' && (
              <WorkflowInfographicStep02
                animateActive={animateActive}
                copy={workflowCopy.svg02}
              />
            )}
            {step === '03' && (
              <WorkflowInfographicStep03
                animateActive={animateActive}
                copy={workflowCopy.svg03}
              />
            )}
          </div>
        </div>

        {/* Dimming scrim (starts below 24px spine so spine label stays crisp & bright) */}
        {!isStatic && (
          <motion.div
            className="workflow-card__scrim"
            aria-hidden="true"
            style={{ opacity: scrimOpacityMV }}
          />
        )}
      </motion.div>
    </article>
  );
};

/* ──────────────────────────────────────────────────────────────────────────
 * MAIN SECTION: 04 // QUY TRÌNH PLUG-AND-PLAY
 * ────────────────────────────────────────────────────────────────────────── */
export const WorkflowStackingSection: React.FC<WorkflowStackingSectionProps> = ({
  reducedMotion,
}) => {
  const { t } = useDemoLocale();
  const [isMobile, setIsMobile] = useState<boolean>(false);

  // Non-sticky 0px anchors placed immediately before Card 02 and Card 03
  const anchor2Ref = useRef<HTMLDivElement | null>(null);
  const anchor3Ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(max-width: 1024px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, []);

  const { scrollYProgress: p2 } = useScroll({
    target: anchor2Ref,
    offset: ['start 92%', 'start 106px'],
  });

  const { scrollYProgress: p3 } = useScroll({
    target: anchor3Ref,
    offset: ['start 92%', 'start 130px'],
  });

  // Card 01 recedes as Card 02 (p2) and then Card 03 (p3) stack over it
  const scale01 = useTransform([p2, p3], ([a, b]) => {
    const v2 = Math.max(0, Math.min(1, Number(a ?? 0)));
    const v3 = Math.max(0, Math.min(1, Number(b ?? 0)));
    return Number((1 - v2 * 0.03 - v3 * 0.03).toFixed(4));
  });
  const scrim01 = useTransform([p2, p3], ([a, b]) => {
    const v2 = Math.max(0, Math.min(1, Number(a ?? 0)));
    const v3 = Math.max(0, Math.min(1, Number(b ?? 0)));
    return Number((v2 * 0.22 + v3 * 0.22).toFixed(4));
  });

  // Card 02 recedes as Card 03 (p3) stacks over it
  const scale02 = useTransform(p3, [0, 1], [1, 0.97], { clamp: true });
  const scrim02 = useTransform(p3, [0, 1], [0, 0.26], { clamp: true });

  // Card 03 stays full scale & crisp
  const scale03 = useTransform(p3, [0, 1], [1, 1], { clamp: true });
  const scrim03 = useTransform(p3, [0, 1], [0, 0], { clamp: true });

  const isStatic = reducedMotion || isMobile;

  return (
    <section id="workflow" className="section-band workflow-section">
      <div className="layout-shell">
        <div className="section-header">
          <div>
            <div className="section-eyebrow type-mono-tag">
              <span>{t.workflow.eyebrow}</span>
            </div>
            <h2 className="section-title">
              {t.workflow.titlePrefix}{' '}
              <span className="type-editorial-italic">{t.workflow.titleItalic}</span>
            </h2>
          </div>
          <p className="section-lead">
            {t.workflow.lead}
          </p>
        </div>

        <div
          className={`workflow-stack-track${
            reducedMotion ? ' workflow-stack-track--static' : ''
          }`}
        >
          <WorkflowStackCard
            step="01"
            copy={t.workflow.cards[0]}
            workflowCopy={t.workflow}
            index={0}
            scaleMV={scale01}
            scrimOpacityMV={scrim01}
            isStatic={isStatic}
            reducedMotion={reducedMotion}
          />

          <div className="workflow-stack-spacer workflow-stack-spacer--1" aria-hidden="true" />
          <div
            ref={anchor2Ref}
            className="workflow-stack-anchor"
            aria-hidden="true"
          />

          <WorkflowStackCard
            step="02"
            copy={t.workflow.cards[1]}
            workflowCopy={t.workflow}
            index={1}
            scaleMV={scale02}
            scrimOpacityMV={scrim02}
            isStatic={isStatic}
            reducedMotion={reducedMotion}
          />

          <div className="workflow-stack-spacer workflow-stack-spacer--2" aria-hidden="true" />
          <div
            ref={anchor3Ref}
            className="workflow-stack-anchor"
            aria-hidden="true"
          />

          <WorkflowStackCard
            step="03"
            copy={t.workflow.cards[2]}
            workflowCopy={t.workflow}
            index={2}
            scaleMV={scale03}
            scrimOpacityMV={scrim03}
            isStatic={isStatic}
            reducedMotion={reducedMotion}
          />
        </div>
      </div>
    </section>
  );
};
