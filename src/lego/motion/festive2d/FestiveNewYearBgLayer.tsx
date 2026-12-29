import React from 'react';
import { AbsoluteFill } from 'remotion';
import { ApricotBlossom2D } from './ApricotBlossom2D';
import { ApricotBranch2D } from './ApricotBranch2D';
import { GoldCoin2D } from './GoldCoin2D';
import { RedEnvelope2D } from './RedEnvelope2D';
import {
  useFestiveBgMotionRig,
  type FestiveBgMotionRigOptions,
} from './FestiveBgMotionRig';

export interface FestiveNewYearBgLayerProps extends FestiveBgMotionRigOptions {
  /** Overall layer opacity so foreground text & product cards stay crisp (default 0.62). */
  opacity?: number;
  /** Optional className */
  className?: string;
  /** Optional container style */
  style?: React.CSSProperties;
}

/**
 * FestiveNewYearBgLayer
 * Composed background layer driven deterministically by `useFestiveBgMotionRig`:
 * - Top-left & top-right curved apricot branches with staggered blooming blossoms
 * - 2 softly swaying hanging red envelopes near outer margins
 * - 6 floating/spinning gold coins at subtle opacity
 */
export const FestiveNewYearBgLayer: React.FC<FestiveNewYearBgLayerProps> = ({
  delayFrames = 0,
  branchGrowthFrames,
  accentColors,
  opacity = 0.62,
  className,
  style,
}) => {
  const { colors, branchProgress, blossoms, envelopes, coins } =
    useFestiveBgMotionRig({
      delayFrames,
      branchGrowthFrames,
      accentColors,
    });

  return (
    <AbsoluteFill
      className={className}
      style={{
        pointerEvents: 'none',
        overflow: 'hidden',
        opacity,
        ...style,
      }}
    >
      {/* Top-Left Apricot Branch + 4 staggered blossoms */}
      <ApricotBranch2D
        width={380}
        height={268}
        growthProgress={branchProgress}
        branchColor={colors.branchBrown}
        highlightColor={colors.orangeDeep}
        budColor={colors.gold}
        leafColor={colors.leafGreen}
        style={{ position: 'absolute', top: 0, left: -14 }}
      />
      <ApricotBlossom2D
        size={58}
        bloomProgress={blossoms[0].bloomProgress}
        rotationDeg={blossoms[0].rotationDeg}
        petalColor={colors.gold}
        petalEdgeColor={colors.orangeDeep}
        centerColor={colors.orangePrimary}
        stamenColor={colors.red}
        style={{ position: 'absolute', top: 44, left: 88 }}
      />
      <ApricotBlossom2D
        size={46}
        bloomProgress={blossoms[1].bloomProgress}
        rotationDeg={blossoms[1].rotationDeg}
        petalColor={colors.gold}
        petalEdgeColor={colors.orangeDeep}
        centerColor={colors.orangePrimary}
        stamenColor={colors.red}
        style={{ position: 'absolute', top: 10, left: 162 }}
      />
      <ApricotBlossom2D
        size={52}
        bloomProgress={blossoms[2].bloomProgress}
        rotationDeg={blossoms[2].rotationDeg}
        petalColor={colors.gold}
        petalEdgeColor={colors.orangeDeep}
        centerColor={colors.orangePrimary}
        stamenColor={colors.red}
        style={{ position: 'absolute', top: 112, left: 120 }}
      />
      <ApricotBlossom2D
        size={40}
        bloomProgress={blossoms[3].bloomProgress}
        rotationDeg={blossoms[3].rotationDeg}
        petalColor={colors.gold}
        petalEdgeColor={colors.orangeDeep}
        centerColor={colors.orangePrimary}
        stamenColor={colors.red}
        style={{ position: 'absolute', top: 140, left: 266 }}
      />

      {/* Top-Right Mirrored Apricot Branch + 4 staggered blossoms */}
      <ApricotBranch2D
        width={380}
        height={268}
        growthProgress={branchProgress}
        branchColor={colors.branchBrown}
        highlightColor={colors.orangeDeep}
        budColor={colors.gold}
        leafColor={colors.leafGreen}
        flipX
        style={{ position: 'absolute', top: 0, right: -14 }}
      />
      <ApricotBlossom2D
        size={56}
        bloomProgress={blossoms[4].bloomProgress}
        rotationDeg={blossoms[4].rotationDeg}
        petalColor={colors.gold}
        petalEdgeColor={colors.orangeDeep}
        centerColor={colors.orangePrimary}
        stamenColor={colors.red}
        style={{ position: 'absolute', top: 48, right: 92 }}
      />
      <ApricotBlossom2D
        size={44}
        bloomProgress={blossoms[5].bloomProgress}
        rotationDeg={blossoms[5].rotationDeg}
        petalColor={colors.gold}
        petalEdgeColor={colors.orangeDeep}
        centerColor={colors.orangePrimary}
        stamenColor={colors.red}
        style={{ position: 'absolute', top: 16, right: 170 }}
      />
      <ApricotBlossom2D
        size={50}
        bloomProgress={blossoms[6].bloomProgress}
        rotationDeg={blossoms[6].rotationDeg}
        petalColor={colors.gold}
        petalEdgeColor={colors.orangeDeep}
        centerColor={colors.orangePrimary}
        stamenColor={colors.red}
        style={{ position: 'absolute', top: 120, right: 132 }}
      />
      <ApricotBlossom2D
        size={38}
        bloomProgress={blossoms[7].bloomProgress}
        rotationDeg={blossoms[7].rotationDeg}
        petalColor={colors.gold}
        petalEdgeColor={colors.orangeDeep}
        centerColor={colors.orangePrimary}
        stamenColor={colors.red}
        style={{ position: 'absolute', top: 148, right: 274 }}
      />

      {/* Ambient Hanging Red Envelopes (outer margins, never behind core headline) */}
      <RedEnvelope2D
        width={54}
        swayDeg={envelopes[0].swayDeg}
        scale={envelopes[0].scale}
        bodyColor={colors.red}
        flapColor={colors.orangeDeep}
        accentColor={colors.gold}
        cordColor={colors.orangePrimary}
        opacity={0.85}
        style={{ position: 'absolute', top: 136, left: 20 }}
      />
      <RedEnvelope2D
        width={48}
        swayDeg={envelopes[1].swayDeg}
        scale={envelopes[1].scale}
        bodyColor={colors.red}
        flapColor={colors.orangeDeep}
        accentColor={colors.gold}
        cordColor={colors.orangePrimary}
        opacity={0.82}
        style={{ position: 'absolute', top: 146, right: 22 }}
      />

      {/* Ambient Floating Gold Coins */}
      <GoldCoin2D
        size={38}
        scaleX={coins[0].scaleX}
        opacity={coins[0].opacity}
        color={colors.gold}
        rimColor={colors.orangeDeep}
        style={{
          position: 'absolute',
          top: `${(360 + coins[0].offsetY).toFixed(1)}px`,
          left: `${(22 + coins[0].offsetX).toFixed(1)}px`,
        }}
      />
      <GoldCoin2D
        size={30}
        scaleX={coins[1].scaleX}
        opacity={coins[1].opacity}
        color={colors.gold}
        rimColor={colors.orangeDeep}
        style={{
          position: 'absolute',
          top: `${(470 + coins[1].offsetY).toFixed(1)}px`,
          right: `${(34 + coins[1].offsetX).toFixed(1)}px`,
        }}
      />
      <GoldCoin2D
        size={34}
        scaleX={coins[2].scaleX}
        opacity={coins[2].opacity}
        color={colors.gold}
        rimColor={colors.orangeDeep}
        style={{
          position: 'absolute',
          bottom: `${(520 + coins[2].offsetY).toFixed(1)}px`,
          left: `${(26 + coins[2].offsetX).toFixed(1)}px`,
        }}
      />
      <GoldCoin2D
        size={28}
        scaleX={coins[3].scaleX}
        opacity={coins[3].opacity}
        color={colors.gold}
        rimColor={colors.orangeDeep}
        style={{
          position: 'absolute',
          bottom: `${(440 + coins[3].offsetY).toFixed(1)}px`,
          right: `${(42 + coins[3].offsetX).toFixed(1)}px`,
        }}
      />
      <GoldCoin2D
        size={32}
        scaleX={coins[4].scaleX}
        opacity={coins[4].opacity}
        color={colors.gold}
        rimColor={colors.orangeDeep}
        style={{
          position: 'absolute',
          top: `${(92 + coins[4].offsetY).toFixed(1)}px`,
          left: `${(410 + coins[4].offsetX).toFixed(1)}px`,
        }}
      />
      <GoldCoin2D
        size={26}
        scaleX={coins[5].scaleX}
        opacity={coins[5].opacity}
        color={colors.gold}
        rimColor={colors.orangeDeep}
        style={{
          position: 'absolute',
          bottom: `${(650 + coins[5].offsetY).toFixed(1)}px`,
          right: `${(28 + coins[5].offsetX).toFixed(1)}px`,
        }}
      />
    </AbsoluteFill>
  );
};

export default FestiveNewYearBgLayer;
