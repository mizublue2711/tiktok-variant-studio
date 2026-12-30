import type { AspectRatioKey, VariantId } from '../data';

export type DemoLocale = 'vi' | 'en';

export interface RatioCopy {
  platform: string;
  note: string;
}

export interface VariantCopy {
  hookLabel: string;
  title: string;
  shortDesc: string;
  badge: string;
  eyebrow: string;
  subline: string;
  mobileChipLabel: string;
}

export interface VariantGroupCopy {
  title: string;
  subtitle: string;
}

export interface HookPresetCopy {
  label: string;
  eyebrow: string;
  offer: string;
  subline: string;
}

export interface LobbyItemCopy {
  title: string;
  tag: string;
  badge: string;
}

export interface RailStepCopy {
  code: string;
  label: string;
  shortLabel: string;
}

export interface ComparisonRowCopy {
  criterion: string;
  manualValue?: string;
  manualBody: string;
  engineStrong: string;
  engineBody: string;
}

export interface WorkflowCardCopy {
  spineLabel: string;
  spineIndex: string;
  monoTag: string;
  title: string;
  description: string;
  footerTag: string;
  visualAriaLabel: string;
}

export interface DemoDictionary {
  meta: {
    title: string;
    description: string;
  };
  nav: {
    brandName: string;
    ariaLabel: string;
    links: {
      lobby: string;
      journey: string;
      playground: string;
      comparison: string;
      contact: string;
    };
    cta: string;
    langToggleAria: string;
  };
  lobby: {
    ariaLabel: string;
    badgePrefix: string;
    titlePrefix: string;
    titleAccent: string;
    titleJoin: string;
    titleItalic: string;
    metrics: [
      { val: string; label: string },
      { val: string; label: string },
      { val: string; label: string },
    ];
    cardAriaSuffix: string;
    cardCta: string;
    scrollCue: string;
    skipInline: string;
    items: Record<string, LobbyItemCopy>;
  };
  rail: {
    ariaLabelStatic: string;
    ariaLabel: string;
    rulerAriaLabel: string;
    staticMeta: string;
    staticTitle: string;
    staticCartAria: string;
    liveCartAria: string;
    partingMeta: string;
    partingLeft: string;
    partingRight: string;
    chipLeftLabel: string;
    chipRightLabel: string;
    uiDealLabel: string;
    uiBannerAlt: string;
    receiptHead: string;
    receiptItems: Array<{ label: string; price: string }>;
    receiptTotalLabel: string;
    receiptTotalValue: string;
    steps: Record<1 | 2 | 3 | 4, RailStepCopy>;
  };
  playground: {
    eyebrow: string;
    titlePrefix: string;
    titleAccent: string;
    titleSuffix: string;
    lead: string;
    ratioTablistAria: string;
    tiktokToggle: string;
    tiktokToggleTitle: string;
    safeZoneTikTok: string;
    safeZoneGeneral: string;
    resumeScrollSync: string;
    muteLabel: string;
    unmuteLabel: string;
    audioHint: string;
    tiktokFollowing: string;
    tiktokForYou: string;
    tiktokCaption: string;
    tiktokMusic: string;
    mobileStripAria: string;
    playLabel: string;
    pauseLabel: string;
    loopHookLabel: string;
    scrubberAria: string;
    timelineHeader: string;
    timelineAria: string;
    beatJumpTitle: (label: string, start: number, end: number) => string;
    openOriginalMp4: string;
    matrixTitle: string;
    matrixTag: string;
    variantHoverSelect: string;
    hookTitle: string;
    hookTag: string;
    hookPresetsAria: string;
    inputTitleLabel: string;
    inputTitlePlaceholder: string;
    inputOfferLabel: string;
    inputOfferPlaceholder: string;
    previewLabel: string;
    previewTag: string;
    previewFallbackTitle: string;
    previewFallbackOffer: string;
    previewCaption: string;
    copyHookBtn: string;
    copyHookDone: string;
    runCampaignBtn: string;
    briefLockedTag: string;
    briefClose: string;
    briefCustomLabel: string;
    briefSummaryParts: {
      base: string;
      hookGroup: string;
      title: string;
      offer: string;
      ratios: string;
      eta: string;
      etaValue: string;
    };
    copyBriefBtn: string;
    copyBriefDone: string;
    contactForTrialBtn: string;
    briefClipboardText: (args: {
      code: string;
      presetLabel: string;
      title: string;
      offer: string;
      subline: string;
    }) => string;
    ratios: Record<AspectRatioKey, RatioCopy>;
    groups: Record<'deal-shock' | 'market-party' | 'gift-savings', VariantGroupCopy>;
    variants: Record<VariantId, VariantCopy>;
    presets: Record<'price-shock' | 'combo-save' | 'gift-tet', HookPresetCopy>;
  };
  comparison: {
    eyebrow: string;
    titlePrefix: string;
    titleAccent: string;
    lead: string;
    headers: {
      criterion: string;
      manual: string;
      engine: string;
    };
    rows: [ComparisonRowCopy, ComparisonRowCopy, ComparisonRowCopy, ComparisonRowCopy];
  };
  workflow: {
    eyebrow: string;
    titlePrefix: string;
    titleItalic: string;
    lead: string;
    cards: [WorkflowCardCopy, WorkflowCardCopy, WorkflowCardCopy];
    svg01: {
      topLeft: string;
      topRight: string;
      sources: [
        { title: string; sub: string },
        { title: string; sub: string },
        { title: string; sub: string },
      ];
      hubTag: string;
      hubLine1: string;
      hubLine2: string;
      hubPill: string;
      outLine1: string;
      outLine2: string;
      outSub: string;
      bottomLeft: string;
      bottomRight: string;
    };
    svg02: {
      topLeft: string;
      topRight: string;
      leftLine1: string;
      leftLine2: string;
      leftSub: string;
      scanTitle: string;
      scanSub: string;
      passBadge: string;
      clusterATitle: string;
      clusterASub: string;
      clusterBTitle: string;
      ratioPlatforms: [string, string, string];
      speedLabel: string;
      speedValue: string;
    };
    svg03: {
      topLeft: string;
      topRight: string;
      chartTitle: string;
      chartSub: string;
      topHookBadge: string;
      scaleTag: string;
      scaleLine1: string;
      scaleLine2: string;
      derivedLabels: [string, string, string];
      loopPill: string;
      bottomLeft: string;
      bottomRight: string;
    };
  };
  closing: {
    eyebrow: string;
    titlePrefix: string;
    titleAccent: string;
    quoteBefore: string;
    quoteHighlight: string;
    quoteAfter: string;
    portfolioBtn: string;
    cvBtn: string;
    footnoteTag: string;
    copyEmailBtn: string;
    copyEmailDone: string;
  };
}
