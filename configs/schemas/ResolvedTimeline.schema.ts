import { z } from 'zod';
import {
  BeatSchema,
  VariantPresetSchema,
} from './TikTokVariant.schema';

/**
 * Single subtitle cue timed in absolute composition frames (30fps).
 */
export const SubtitleCueSchema = z
  .object({
    startFrame: z.number().int().min(0),
    endFrame: z.number().int().positive(),
    text: z.string().min(1),
  })
  .superRefine((cue, ctx) => {
    if (cue.endFrame <= cue.startFrame) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endFrame'],
        message: `Subtitle endFrame (${cue.endFrame}) must be greater than startFrame (${cue.startFrame}).`,
      });
    }
  });

export type SubtitleCue = z.infer<typeof SubtitleCueSchema>;

/**
 * Optional per-beat text/content overrides injected by campaign.config.json or manifest.
 */
export const BeatOverridesSchema = z.object({
  headline: z.string().optional(),
  subtext: z.string().optional(),
  title: z.string().optional(),
  metricValue: z.string().optional(),
  bullets: z.array(z.string()).optional(),
  tagline: z.string().optional(),
  ctaText: z.string().optional(),
});

export type BeatOverrides = z.infer<typeof BeatOverridesSchema>;

/**
 * Optional subtitles grouped by relative bucket ("hook", "body", "proof", "cta")
 * or exact beatType (e.g. "problem", "solution", "use_case").
 */
export const BeatSubtitlesSchema = z.record(
  z.string(),
  z.array(z.string().min(1))
);

export type BeatSubtitles = z.infer<typeof BeatSubtitlesSchema>;

/**
 * Single hook entry inside campaign.config.json's optional hooksBank.
 */
export const HookBankEntrySchema = z.object({
  mediaFile: z.string().min(1),
  startFromSec: z.number().min(0).optional(),
  headline: z.string().optional(),
  subtext: z.string().optional(),
  subtitle: z.string().optional(),
});

export type HookBankEntry = z.infer<typeof HookBankEntrySchema>;

/**
 * Optional bank of alternative hooks for 1-click swapping via swap_hook.mjs.
 */
export const HooksBankSchema = z.record(z.string(), HookBankEntrySchema);

export type HooksBank = z.infer<typeof HooksBankSchema>;

/**
 * Optional UI overlay & transition presentation controls injected from campaign.config.json.
 * Defaults preserve full backwards compatibility for showoff / preset preview modes.
 */
export const UiOverlaysSchema = z.object({
  showProgressPill: z.boolean().default(true),
  showReadabilityScrim: z.boolean().default(true),
  stageBackgroundColor: z.string().min(1).default('#070910'),
  disableBeatCardOverlays: z.boolean().default(false),
  disableSubtitles: z.boolean().default(false),
  disableSubtitlesOnTypes: z.array(z.string()).default([]),
  defaultTransitionMap: z
    .record(
      z.string(),
      z.enum(['none', 'blur_zoom', 'luma_burn', 'shutter_flash', 'crossfade'])
    )
    .optional(),
});

export type UiOverlays = z.infer<typeof UiOverlaysSchema>;

/**
 * Optional per-ratio media override map so 4:5 and 1:1 renders use native uncropped clips.
 */
export const MediaSrcByRatioSchema = z.object({
  '9:16': z.string().min(1).optional(),
  '4:5': z.string().min(1).optional(),
  '1:1': z.string().min(1).optional(),
});

export type MediaSrcByRatio = z.infer<typeof MediaSrcByRatioSchema>;

/**
 * Optional schema for campaigns/<name>/campaign.config.json.
 * Keeps backwards compatibility with existing subtitles[] and beatOverrides.
 */
export const CampaignConfigSchema = z.object({
  brandName: z.string().min(1),
  brandColor: z.string().min(1),
  tagline: z.string().optional(),
  ctaText: z.string().optional(),
  subtitles: z.array(SubtitleCueSchema).optional(),
  beatSubtitles: BeatSubtitlesSchema.optional(),
  beatOverrides: z.record(z.string(), BeatOverridesSchema).optional(),
  hooksBank: HooksBankSchema.optional(),
  variantHookMap: z.record(z.string(), z.string().min(1)).optional(),
  uiOverlays: UiOverlaysSchema.optional(),
});

export type CampaignConfig = z.infer<typeof CampaignConfigSchema>;

/**
 * Beat entry enriched with resolved media paths and optional overrides.
 */
export const ResolvedBeatSchema = BeatSchema.extend({
  mediaSrc: z.string().min(1).optional(),
  mediaSrcByRatio: MediaSrcByRatioSchema.optional(),
  mediaType: z.enum(['video', 'image']).optional(),
  mediaDurationSec: z.number().positive().optional(),
  startFromFrame: z.number().int().min(0).default(0),
  loop: z.boolean().default(true),
  beatOverrides: BeatOverridesSchema.optional(),
});

export type ResolvedBeat = z.infer<typeof ResolvedBeatSchema>;

/**
 * Full ingested timeline manifest schema passed into TikTokBeatEngine.
 * Inherits all fields from VariantPresetSchema (via innerType().extend).
 */
export const ResolvedTimelineSchema = VariantPresetSchema.innerType()
  .extend({
    beats: z.array(ResolvedBeatSchema).min(1),
    voPath: z.string().min(1).optional(),
    bgmPath: z.string().min(1).optional(),
    logoPath: z.string().min(1).optional(),
    brandName: z.string().min(1).default('Brand'),
    brandColor: z.string().min(1).default('#00E5FF'),
    tagline: z.string().optional(),
    ctaText: z.string().optional(),
    subtitles: z.array(SubtitleCueSchema).default([]),
    uiOverlays: UiOverlaysSchema.optional(),
  })
  .superRefine((timeline, ctx) => {
    const totalBeatFrames = timeline.beats.reduce(
      (sum, beat) => sum + beat.durationFrames,
      0
    );
    if (totalBeatFrames < timeline.durationInFrames) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['beats'],
        message: `Total beat duration (${totalBeatFrames} frames) is shorter than durationInFrames (${timeline.durationInFrames} frames).`,
      });
    }
  });

export type ResolvedTimeline = z.infer<typeof ResolvedTimelineSchema>;
