import { z } from 'zod';

/**
 * Full set of beat types covering all 11 TikTok variant templates.
 */
export const BeatTypeEnum = z.enum([
  'opening',
  'hook',
  'intro',
  'introduction',
  'logo_intro',
  'problem',
  'solution',
  'reveal',
  'product',
  'key_benefits',
  'value',
  'features',
  'set_up',
  'how_it_works',
  'use_case',
  'templates',
  'prompt',
  'controls',
  'edits',
  'build',
  'scale',
  'handoff',
  'publish',
  'launch',
  'proof',
  'outcome',
  'cta',
  'call_to_action',
  'outro',
  'logo_ending',
]);

export type BeatType = z.infer<typeof BeatTypeEnum>;

/**
 * Supported output aspect ratios for multi-ratio rendering.
 */
export const AspectRatioEnum = z.enum(['9:16', '4:5', '1:1']);

export type AspectRatio = z.infer<typeof AspectRatioEnum>;

/**
 * Supported variant preset IDs: v01 .. v11.
 */
export const VariantIdEnum = z.enum([
  'v01',
  'v02',
  'v03',
  'v04',
  'v05',
  'v06',
  'v07',
  'v08',
  'v09',
  'v10',
  'v11',
]);

export type VariantId = z.infer<typeof VariantIdEnum>;

/**
 * Transition type exiting a beat.
 */
export const TransitionOutEnum = z.enum([
  'none',
  'blur_zoom',
  'luma_burn',
  'shutter_flash',
  'crossfade',
]);

export type TransitionOut = z.infer<typeof TransitionOutEnum>;

/**
 * Per-beat UI zone toggles.
 */
export const ZoneConfigSchema = z.object({
  showTagline: z.boolean().default(false),
  showCenterCard: z.boolean().default(false),
  showSubtitle: z.boolean().default(true),
  showCta: z.boolean().default(false),
});

export type ZoneConfig = z.infer<typeof ZoneConfigSchema>;

/**
 * Jelly / Frosted-glass theme styling for UI Thạch 3D & overlays.
 */
export const JellyThemeSchema = z.object({
  primary: z.string().min(1),
  secondary: z.string().min(1),
  accent: z.string().min(1),
  tint: z.string().min(1).optional(),
  surface: z.string().min(1).default('rgba(255, 255, 255, 0.14)'),
  textPrimary: z.string().min(1).default('#FFFFFF'),
  textSecondary: z.string().min(1).default('rgba(255, 255, 255, 0.72)'),
  opacity: z.number().min(0).max(1).default(0.88),
  blurPx: z.number().min(0).max(64).default(16),
  roughness: z.number().min(0).max(1).default(0.22),
  transmission: z.number().min(0).max(1).default(0.85),
});

export type JellyTheme = z.infer<typeof JellyThemeSchema>;

/**
 * Single beat configuration inside a variant timeline.
 */
export const BeatSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  beatType: BeatTypeEnum,
  durationFrames: z.number().int().positive(),
  zoneConfig: ZoneConfigSchema,
  transitionOut: TransitionOutEnum.default('none'),
  transitionDurationFrames: z.number().int().min(0).max(45).optional(),
});

export type BeatConfig = z.infer<typeof BeatSchema>;

/**
 * Complete preset schema for a 9:16 TikTok variant template (1080x1920, 30fps, 18-30s).
 */
export const VariantPresetSchema = z
  .object({
    variantId: VariantIdEnum,
    name: z.string().min(1).optional(),
    aspectRatio: AspectRatioEnum.default('9:16'),
    fps: z.literal(30),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    durationInFrames: z.number().int().min(540).max(900),
    jellyTheme: JellyThemeSchema,
    beats: z.array(BeatSchema).min(1),
  })
  .superRefine((preset, ctx) => {
    const totalBeatFrames = preset.beats.reduce(
      (sum, beat) => sum + beat.durationFrames,
      0
    );
    if (totalBeatFrames < preset.durationInFrames) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['beats'],
        message: `Total beat duration (${totalBeatFrames} frames) is shorter than durationInFrames (${preset.durationInFrames} frames).`,
      });
    }
  });

export type VariantPreset = z.infer<typeof VariantPresetSchema>;
