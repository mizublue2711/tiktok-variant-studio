import React from 'react';
import { DEFAULT_BANNER_THEME, type BannerThemeTokens } from './types';

export interface ExtrudedTitleStackProps {
  /** Top lead-in line (e.g. "ĐẠI TIỆC CUỐI NĂM") */
  eyebrow: string;
  /** Main headline or giant 3D discount figure (e.g. "-50%", "9.9K") */
  mainText: string;
  /** Scale driven by BannerMotionRig (e.g. 1.55 -> 1.0 impact slam) */
  titleScale: number;
  /** Vertical offset in px driven by BannerMotionRig */
  titleTranslateY: number;
  /** Optional explicit font size for mainText; auto-fits by length if omitted */
  mainFontSize?: number;
  /** Optional explicit font size for eyebrow */
  eyebrowFontSize?: number;
  theme?: BannerThemeTokens;
}

function resolveMainFontSize(text: string, override?: number): number {
  if (override) return override;
  const len = text.trim().length;
  if (len <= 4) return 112;
  if (len <= 6) return 96;
  if (len <= 9) return 76;
  if (len <= 13) return 60;
  return 48;
}

/**
 * Layer 3 — ExtrudedTitleStack (Stateless Visual Primitive)
 * 2-tier promotional typography stack:
 * - Tier 1: Crisp uppercase eyebrow pill / lead-in line
 * - Tier 2: Deep multi-layer 3D extruded main title / discount number with sharp outer rim & glossy gradient face
 */
export const ExtrudedTitleStack: React.FC<ExtrudedTitleStackProps> = ({
  eyebrow,
  mainText,
  titleScale,
  titleTranslateY,
  mainFontSize,
  eyebrowFontSize = 24,
  theme = DEFAULT_BANNER_THEME,
}) => {
  const fontSize = resolveMainFontSize(mainText, mainFontSize);
  const strokeWidth = Math.max(8, Math.round(fontSize * 0.13));

  // Build deep stepped 3D extrusion stack from theme.titleExtrudeColors
  const extrudeColors =
    theme.titleExtrudeColors.length > 0
      ? theme.titleExtrudeColors
      : DEFAULT_BANNER_THEME.titleExtrudeColors;

  const extrusionShadows: string[] = [];
  const stepPx = Math.max(2, Math.round(fontSize * 0.028));
  extrudeColors.forEach((color, idx) => {
    const dy = (idx + 1) * stepPx;
    extrusionShadows.push(`0 ${dy}px 0 ${color}`);
  });
  extrusionShadows.push(
    `0 ${(extrudeColors.length + 1) * stepPx + 4}px 18px ${theme.titleShadowColor}`
  );
  const textShadowStack = extrusionShadows.join(', ');

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        transform: `translateY(${titleTranslateY.toFixed(2)}px) scale(${Math.max(0.001, titleScale).toFixed(4)})`,
        transformOrigin: 'center center',
        fontFamily: theme.fontFamily,
        userSelect: 'none',
        width: '100%',
      }}
    >
      {/* Tier 1: Eyebrow Lead-In */}
      {eyebrow ? (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.eyebrowBg,
            color: theme.eyebrowText,
            border: `2.5px solid ${theme.eyebrowBorder}`,
            borderRadius: 999,
            padding: '5px 22px',
            fontSize: eyebrowFontSize,
            fontWeight: 900,
            letterSpacing: 1.4,
            lineHeight: 1.1,
            textTransform: 'uppercase',
            boxShadow: `0 4px 0 ${theme.titleStrokeOuter}, 0 8px 16px rgba(0, 0, 0, 0.22)`,
            whiteSpace: 'nowrap',
            maxWidth: '100%',
          }}
        >
          {eyebrow}
        </div>
      ) : null}

      {/* Tier 2: Giant 3D Extruded Headline / Discount Number */}
      <div
        style={{
          position: 'relative',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          paddingTop: 2,
          paddingBottom: extrudeColors.length * stepPx + 2,
        }}
      >
        {/* Back layer: crisp outer stroke + deep multi-layer 3D extrusion */}
        <span
          aria-hidden
          style={{
            position: 'absolute',
            fontSize,
            fontWeight: 900,
            lineHeight: 0.94,
            letterSpacing: fontSize >= 90 ? -3.5 : -1.5,
            color: theme.titleStrokeOuter,
            WebkitTextStroke: `${strokeWidth}px ${theme.titleStrokeOuter}`,
            textShadow: textShadowStack,
            whiteSpace: 'nowrap',
            textAlign: 'center',
          }}
        >
          {mainText}
        </span>

        {/* Mid bevel highlight stroke */}
        <span
          aria-hidden
          style={{
            position: 'absolute',
            fontSize,
            fontWeight: 900,
            lineHeight: 0.94,
            letterSpacing: fontSize >= 90 ? -3.5 : -1.5,
            color: theme.titleStrokeInner,
            WebkitTextStroke: `${Math.max(3, Math.round(strokeWidth * 0.42))}px ${theme.titleStrokeInner}`,
            whiteSpace: 'nowrap',
            textAlign: 'center',
          }}
        >
          {mainText}
        </span>

        {/* Front glossy luminous gradient face */}
        <span
          style={{
            position: 'relative',
            fontSize,
            fontWeight: 900,
            lineHeight: 0.94,
            letterSpacing: fontSize >= 90 ? -3.5 : -1.5,
            backgroundImage: `linear-gradient(180deg, ${theme.titleFaceStart} 0%, ${theme.titleFaceMid} 54%, ${theme.titleFaceEnd} 100%)`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter: 'drop-shadow(0 2px 0 rgba(255, 255, 255, 0.55))',
            whiteSpace: 'nowrap',
            textAlign: 'center',
          }}
        >
          {mainText}
        </span>
      </div>
    </div>
  );
};
