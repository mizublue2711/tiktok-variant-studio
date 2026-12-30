import React from 'react';
import { Composition, Folder, type CalculateMetadataFunction } from 'remotion';
import v01Preset from '../configs/presets/v01_opening_cta.json';
import v02Preset from '../configs/presets/v02_intro_usecases_cta.json';
import v03Preset from '../configs/presets/v03_hook_problem_cta.json';
import v04Preset from '../configs/presets/v04_intro_templates_outro.json';
import v05Preset from '../configs/presets/v05_hook_value_cta.json';
import v06Preset from '../configs/presets/v06_problem_solution_ending.json';
import v07Preset from '../configs/presets/v07_prompt_scale_outro.json';
import v08Preset from '../configs/presets/v08_intro_usecases_outro.json';
import v09Preset from '../configs/presets/v09_intro_usecases_fast.json';
import v10Preset from '../configs/presets/v10_intro_builds_outro.json';
import v11Preset from '../configs/presets/v11_hook_reveal_cta.json';
import {
  ResolvedTimelineSchema,
  type ResolvedTimeline,
} from '../configs/schemas/ResolvedTimeline.schema';
import { VariantPresetSchema } from '../configs/schemas/TikTokVariant.schema';
import { TikTokBeatEngine } from './engine/TikTokBeatEngine';
import {
  getRatioSlug,
  resolveSupportedRatio,
  type SupportedRatio,
} from './engine/ratioLayout';
import { RATIO_CANVAS_DIMENSIONS } from './lego/motion/safeZones';
import {
  Hook01OnlineFreeship,
  Hook02FlashSale3012,
  Hook03Giam40CaSaba,
  Hook04TietKiem46K,
  Hook05DaiTiecCombo,
  Hook05AlphaForeground,
  Hook05BannerStill,
  Hook05StoreBackgroundStill,
  Hook05StoreBackgroundTallStill,
} from './campaigns/kingfoodmart_dai_tiec/HookClips';
import {
  Body01TiecNgonDuMon,
  Body02DoNhamTiec,
  Body03DuDayDonLe,
  Body04BrandCombo,
} from './campaigns/kingfoodmart_dai_tiec/BodyClips';
import {
  Proof01TietKiemSau,
  Proof02FlashSale3012,
  Proof03O2oSieuThi,
} from './campaigns/kingfoodmart_dai_tiec/ProofClips';
import {
  Cta01SanDealNgay,
  Cta02FreeshipSieuThi,
} from './campaigns/kingfoodmart_dai_tiec/CtaClips';
import { BannerLegoTestScene } from './lego/banner/BannerLegoTestScene';
import { CartAlphaSequence } from './campaigns/kingfoodmart_dai_tiec/CartAlphaSequence';

const RAW_PRESETS = [
  v01Preset,
  v02Preset,
  v03Preset,
  v04Preset,
  v05Preset,
  v06Preset,
  v07Preset,
  v08Preset,
  v09Preset,
  v10Preset,
  v11Preset,
];

const SUPPORTED_RATIOS: SupportedRatio[] = ['9:16', '4:5', '1:1'];

function buildDefaultTimeline(
  rawPreset: unknown,
  aspectRatio: SupportedRatio = '9:16'
): ResolvedTimeline {
  const preset = VariantPresetSchema.parse(rawPreset);
  const dims = RATIO_CANVAS_DIMENSIONS[aspectRatio];
  return ResolvedTimelineSchema.parse({
    ...preset,
    aspectRatio,
    width: dims.width,
    height: dims.height,
    brandName: 'TikTok Variant Studio',
    brandColor: preset.jellyTheme.primary,
    tagline: preset.name ?? `Variant ${preset.variantId.toUpperCase()}`,
    ctaText: 'Try It Free',
    subtitles: [],
    beats: preset.beats.map((beat) => ({
      ...beat,
      startFromFrame: 0,
      loop: true,
    })),
  });
}

const calculateTimelineMetadata: CalculateMetadataFunction<ResolvedTimeline> = ({
  props,
}) => {
  const ratio = resolveSupportedRatio(
    props.aspectRatio,
    props.width,
    props.height
  );
  const dims = RATIO_CANVAS_DIMENSIONS[ratio];

  return {
    durationInFrames: props.durationInFrames,
    fps: props.fps,
    width: dims.width,
    height: dims.height,
  };
};

const DEFAULT_TIMELINES_9X16: ResolvedTimeline[] = RAW_PRESETS.map((preset) =>
  buildDefaultTimeline(preset, '9:16')
);

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* Canonical CLI compositions (auto-adapt aspectRatio/width/height via calculateMetadata) */}
      {DEFAULT_TIMELINES_9X16.map((timeline) => (
        <Composition
          key={timeline.variantId}
          id={`Variant-${timeline.variantId}`}
          component={TikTokBeatEngine}
          schema={ResolvedTimelineSchema}
          calculateMetadata={calculateTimelineMetadata}
          durationInFrames={timeline.durationInFrames}
          fps={timeline.fps}
          width={timeline.width}
          height={timeline.height}
          defaultProps={timeline}
        />
      ))}

      {/* Studio preview folders grouped by aspect ratio */}
      {SUPPORTED_RATIOS.map((ratio) => {
        const slug = getRatioSlug(ratio);
        const dims = RATIO_CANVAS_DIMENSIONS[ratio];
        return (
          <Folder key={slug} name={slug}>
            {RAW_PRESETS.map((rawPreset) => {
              const timeline = buildDefaultTimeline(rawPreset, ratio);
              return (
                <Composition
                  key={`${timeline.variantId}-${slug}`}
                  id={`Variant-${timeline.variantId}-${slug}`}
                  component={TikTokBeatEngine}
                  schema={ResolvedTimelineSchema}
                  calculateMetadata={calculateTimelineMetadata}
                  durationInFrames={timeline.durationInFrames}
                  fps={timeline.fps}
                  width={dims.width}
                  height={dims.height}
                  defaultProps={timeline}
                />
              );
            })}
          </Folder>
        );
      })}
      {/* Temporary Kingfoodmart Dai Tiec compositions (1080x1920 @ 30fps) */}
      <Folder name="KFM-DaiTiec-Temp">
        <Composition
          id="KFM-Hook-01"
          component={Hook01OnlineFreeship}
          durationInFrames={105}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Hook-02"
          component={Hook02FlashSale3012}
          durationInFrames={105}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Hook-03"
          component={Hook03Giam40CaSaba}
          durationInFrames={105}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Hook-04"
          component={Hook04TietKiem46K}
          durationInFrames={105}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Hook-05"
          component={Hook05DaiTiecCombo}
          durationInFrames={105}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Body-01"
          component={Body01TiecNgonDuMon}
          durationInFrames={165}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Body-02"
          component={Body02DoNhamTiec}
          durationInFrames={135}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Body-03"
          component={Body03DuDayDonLe}
          durationInFrames={165}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Body-04"
          component={Body04BrandCombo}
          durationInFrames={150}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Proof-01"
          component={Proof01TietKiemSau}
          durationInFrames={135}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Proof-02"
          component={Proof02FlashSale3012}
          durationInFrames={135}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Proof-03"
          component={Proof03O2oSieuThi}
          durationInFrames={150}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Cta-01"
          component={Cta01SanDealNgay}
          durationInFrames={135}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Cta-02"
          component={Cta02FreeshipSieuThi}
          durationInFrames={135}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-CartAlphaSequence"
          component={CartAlphaSequence}
          durationInFrames={96}
          fps={30}
          width={720}
          height={1280}
        />
        <Composition
          id="KFM-Hook05-AlphaForeground"
          component={Hook05AlphaForeground}
          durationInFrames={105}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Hook05-StoreBg"
          component={Hook05StoreBackgroundStill}
          durationInFrames={1}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Hook05-StoreBg-Tall"
          component={Hook05StoreBackgroundTallStill}
          durationInFrames={1}
          fps={30}
          width={1440}
          height={2400}
        />
        <Composition
          id="KFM-Hook05-BannerStill"
          component={Hook05BannerStill}
          durationInFrames={60}
          fps={30}
          width={960}
          height={440}
        />
      </Folder>

      {/* Banner Lego & Ratio Crop verification compositions */}
      <Folder name="Tests">
        <Composition
          id="BannerLego-Test-9x16"
          component={BannerLegoTestScene}
          durationInFrames={90}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="KFM-Body-01-4x5"
          component={Body01TiecNgonDuMon}
          durationInFrames={165}
          fps={30}
          width={1080}
          height={1350}
        />
        <Composition
          id="KFM-Body-01-1x1"
          component={Body01TiecNgonDuMon}
          durationInFrames={165}
          fps={30}
          width={1080}
          height={1080}
        />
        <Composition
          id="KFM-Cta-01-4x5"
          component={Cta01SanDealNgay}
          durationInFrames={135}
          fps={30}
          width={1080}
          height={1350}
        />
        <Composition
          id="KFM-Cta-01-1x1"
          component={Cta01SanDealNgay}
          durationInFrames={135}
          fps={30}
          width={1080}
          height={1080}
        />
        <Composition
          id="KFM-Hook-01-4x5"
          component={Hook01OnlineFreeship}
          durationInFrames={105}
          fps={30}
          width={1080}
          height={1350}
        />
        <Composition
          id="KFM-Hook-01-1x1"
          component={Hook01OnlineFreeship}
          durationInFrames={105}
          fps={30}
          width={1080}
          height={1080}
        />
        <Composition
          id="KFM-Hook-05-4x5"
          component={Hook05DaiTiecCombo}
          durationInFrames={105}
          fps={30}
          width={1080}
          height={1350}
        />
        <Composition
          id="KFM-Hook-05-1x1"
          component={Hook05DaiTiecCombo}
          durationInFrames={105}
          fps={30}
          width={1080}
          height={1080}
        />
        <Composition
          id="KFM-Body-03-4x5"
          component={Body03DuDayDonLe}
          durationInFrames={165}
          fps={30}
          width={1080}
          height={1350}
        />
        <Composition
          id="KFM-Body-03-1x1"
          component={Body03DuDayDonLe}
          durationInFrames={165}
          fps={30}
          width={1080}
          height={1080}
        />
        <Composition
          id="KFM-Body-04-4x5"
          component={Body04BrandCombo}
          durationInFrames={150}
          fps={30}
          width={1080}
          height={1350}
        />
        <Composition
          id="KFM-Body-04-1x1"
          component={Body04BrandCombo}
          durationInFrames={150}
          fps={30}
          width={1080}
          height={1080}
        />
        <Composition
          id="KFM-Proof-01-4x5"
          component={Proof01TietKiemSau}
          durationInFrames={135}
          fps={30}
          width={1080}
          height={1350}
        />
        <Composition
          id="KFM-Proof-01-1x1"
          component={Proof01TietKiemSau}
          durationInFrames={135}
          fps={30}
          width={1080}
          height={1080}
        />
      </Folder>
    </>
  );
};
