/**
 * Single Source of Truth (TypeScript) for Kingfoodmart Campaign Engine Demo — Chặng 2
 * - Original 1080px faststart MP4s & f68 posters served from Cloudflare R2 CDN
 * - Contiguous 90-frame RGBA WebP cart sequence served from ./cart_sequence/
 * - Exact 4-stage Hook | Body | Proof | CTA beat boundaries (30fps)
 */

export type AspectRatioKey = '9:16' | '4:5' | '1:1';
export type VariantId = 'v03' | 'v01' | 'v05' | 'v06' | 'v08' | 'v11';
export type HookTheme = 'orange' | 'flash';

export interface BeatSegment {
  id: 'hook' | 'body' | 'proof' | 'cta';
  label: string;
  startSec: number;
  endSec: number;
}

export interface MasterRatioConfig {
  ratioKey: AspectRatioKey;
  slug: string;
  label: string;
  platform: string;
  resolution: string;
  aspectCss: string;
  videoUrl: string;
  posterUrl: string;
  supportsTikTokOverlay: boolean;
  note: string;
}

export interface VariantConfig {
  id: VariantId;
  code: string;
  isMaster: boolean;
  groupId: string;
  presetId: string;
  hookLabel: string;
  title: string;
  shortDesc: string;
  badge: string;
  eyebrow: string;
  subline: string;
  tagSymbol: string;
  theme: HookTheme;
  durationSec: number;
  videoUrl: string;
  posterUrl: string;
  supportsMultiRatio: boolean;
  beats: BeatSegment[];
}

export interface VariantGroup {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  variantIds: VariantId[];
}

export interface HookQuickPreset {
  id: string;
  label: string;
  variantId: VariantId;
  eyebrow: string;
  offer: string;
  subline: string;
  tagSymbol: string;
  theme: HookTheme;
}

export interface LobbyItem {
  id: string;
  variantId: VariantId;
  ratioKey: AspectRatioKey;
  title: string;
  tag: string;
  badge: string;
  videoUrl: string;
  posterUrl: string;
}

export interface RailStepConfig {
  id: 1 | 2 | 3 | 4;
  code: string;
  label: string;
  shortLabel: string;
  start: number;
  end: number;
}

export interface ReceiptItemConfig {
  label: string;
  price: string;
}

export const R2_BASE =
  'https://pub-b61e4ba5294d47b594f0d427db0aa7b5.r2.dev/kingfoodmart-demo';

export const BRAND_LOGO_URL = `${R2_BASE}/assets/kingfoodmart_logo_wide.png`;

export const CART_SEQUENCE_FRAME_COUNT = 96;

export const HOOK05_STORE_BG_URL = './assets/hook05_store_bg.webp';
export const HOOK05_STORE_BG_TALL_URL = './assets/hook05_store_bg_tall.webp';
export const HOOK05_BANNER_URL = './assets/hook05_banner.webp';

/** Single contiguous array — never split across phases to prevent flicker on scrub */
export const CART_SEQUENCE_URLS: readonly string[] = Array.from(
  { length: CART_SEQUENCE_FRAME_COUNT },
  (_, idx) => `./cart_sequence/frame_${String(idx).padStart(3, '0')}.webp`
);

export const MASTER_RATIOS: Record<AspectRatioKey, MasterRatioConfig> = {
  '9:16': {
    ratioKey: '9:16',
    slug: '9x16',
    label: '9:16',
    platform: 'TikTok / Reels',
    resolution: '1080×1920',
    aspectCss: '9 / 16',
    videoUrl: `${R2_BASE}/videos/9x16/v03.mp4`,
    posterUrl: `${R2_BASE}/posters/9x16/v03.jpg`,
    supportsTikTokOverlay: true,
    note: 'Khung dọc toàn màn hình, giữ trọn Safe-Zone né thanh nút TikTok/Reels.',
  },
  '4:5': {
    ratioKey: '4:5',
    slug: '4x5',
    label: '4:5',
    platform: 'FB / IG Feed',
    resolution: '1080×1350',
    aspectCss: '4 / 5',
    videoUrl: `${R2_BASE}/videos/4x5/v03.mp4`,
    posterUrl: `${R2_BASE}/posters/4x5/v03.jpg`,
    supportsTikTokOverlay: false,
    note: 'Tự căn lại bố cục tràn viền cho bảng tin Facebook/Instagram, không viền mờ 2 bên.',
  },
  '1:1': {
    ratioKey: '1:1',
    slug: '1x1',
    label: '1:1',
    platform: 'Square',
    resolution: '1080×1080',
    aspectCss: '1 / 1',
    videoUrl: `${R2_BASE}/videos/1x1/v03.mp4`,
    posterUrl: `${R2_BASE}/posters/1x1/v03.jpg`,
    supportsTikTokOverlay: false,
    note: 'Bố cục vuông sắc nét cho bài đăng đa kênh, giá và xe đẩy 3D tự co gọn cân đối.',
  },
};

export const VARIANT_GROUPS: VariantGroup[] = [
  {
    id: 'deal-shock',
    code: '01',
    title: 'Giá & Deal sốc',
    subtitle: 'Đánh thẳng tâm lý săn sale chớp nhoáng & mức giảm sâu',
    variantIds: ['v01', 'v05'],
  },
  {
    id: 'market-party',
    code: '02',
    title: 'Nhu cầu đi chợ / Tiệc cuối năm',
    subtitle: 'Gợi giỏ hàng đầy ắp & không gian siêu thị quen thuộc',
    variantIds: ['v03', 'v11', 'v08'],
  },
  {
    id: 'gift-savings',
    code: '03',
    title: 'Mở quà & Tiết kiệm sâu',
    subtitle: 'Kích thích tò mò mở hộp quà lì xì & con số tiết kiệm cụ thể',
    variantIds: ['v06'],
  },
];

export const VARIANTS: Record<VariantId, VariantConfig> = {
  v03: {
    id: 'v03',
    code: 'v03',
    isMaster: true,
    groupId: 'market-party',
    presetId: 'combo-save',
    hookLabel: 'Master · 3 tỷ lệ',
    title: 'Xe đẩy 3D Đại tiệc Combo -50%',
    shortDesc: 'Phiên bản Master xuất đủ 3 tỷ lệ 9:16 · 4:5 · 1:1 từ cùng 1 dữ liệu gốc.',
    badge: 'GIẢM 50%',
    eyebrow: 'MÂM TIỆC 5 NGƯỜI',
    subline: 'ĐỦ MÓN NGON · KHÔNG LO ĐẮT ĐỎ',
    tagSymbol: '%',
    theme: 'orange',
    durationSec: 22,
    videoUrl: `${R2_BASE}/videos/9x16/v03.mp4`,
    posterUrl: `${R2_BASE}/posters/9x16/v03.jpg`,
    supportsMultiRatio: true,
    beats: [
      { id: 'hook', label: 'Hook', startSec: 0, endSec: 3 },
      { id: 'body', label: 'Body', startSec: 3, endSec: 13 },
      { id: 'proof', label: 'Proof', startSec: 13, endSec: 18 },
      { id: 'cta', label: 'CTA', startSec: 18, endSec: 22 },
    ],
  },
  v01: {
    id: 'v01',
    code: 'v01',
    isMaster: false,
    groupId: 'deal-shock',
    presetId: 'price-shock',
    hookLabel: 'Hook 02 · Flash Sale',
    title: 'Đồng hồ đếm ngược 3D Flash Sale 30/12',
    shortDesc: 'Tạo cảm giác gấp rút với đồng hồ 3D đếm ngược, mở bán từ 9.9K.',
    badge: 'TỪ 9.9K',
    eyebrow: 'ĐI CHỢ TIỆC CUỐI NĂM',
    subline: 'THỊT TƯƠI · RAU SẠCH · GIAO NHANH 2H',
    tagSymbol: 'HOT',
    theme: 'flash',
    durationSec: 22,
    videoUrl: `${R2_BASE}/videos/9x16/v01.mp4`,
    posterUrl: `${R2_BASE}/posters/9x16/v01.jpg`,
    supportsMultiRatio: false,
    beats: [
      { id: 'hook', label: 'Hook', startSec: 0, endSec: 3 },
      { id: 'body', label: 'Body', startSec: 3, endSec: 12 },
      { id: 'proof', label: 'Proof', startSec: 12, endSec: 17 },
      { id: 'cta', label: 'CTA', startSec: 17, endSec: 22 },
    ],
  },
  v05: {
    id: 'v05',
    code: 'v05',
    isMaster: false,
    groupId: 'deal-shock',
    presetId: 'price-shock',
    hookLabel: 'Hook 01 · Online',
    title: 'Xe đẩy 3D nền kem ấm -50%',
    shortDesc: 'Nền kem ấm thương hiệu Kingfoodmart, nổi bật mức giảm -50% & Freeship.',
    badge: '-50%',
    eyebrow: 'ĐẠI TIỆC CUỐI NĂM',
    subline: 'GIẢM ĐẾN 50% · FREESHIP ONLINE',
    tagSymbol: '%',
    theme: 'orange',
    durationSec: 26,
    videoUrl: `${R2_BASE}/videos/9x16/v05.mp4`,
    posterUrl: `${R2_BASE}/posters/9x16/v05.jpg`,
    supportsMultiRatio: false,
    beats: [
      { id: 'hook', label: 'Hook', startSec: 0, endSec: 3 },
      { id: 'body', label: 'Body', startSec: 3, endSec: 12 },
      { id: 'proof', label: 'Proof', startSec: 12, endSec: 22 },
      { id: 'cta', label: 'CTA', startSec: 22, endSec: 26 },
    ],
  },
  v06: {
    id: 'v06',
    code: 'v06',
    isMaster: false,
    groupId: 'gift-savings',
    presetId: 'gift-tet',
    hookLabel: 'Hook 04 · Hộp quà',
    title: 'Hộp quà 3D lớn + Hoa mai 46K',
    shortDesc: 'Bung hộp quà 3D kèm bao lì xì -50% & hóa đơn tiết kiệm ngay 46.000đ.',
    badge: 'DEAL HỜI',
    eyebrow: 'TRÁI CÂY & QUÀ TẾT',
    subline: 'CHUẨN TƯƠI NGON · SĂN NGAY HÔM NAY',
    tagSymbol: '★',
    theme: 'orange',
    durationSec: 18,
    videoUrl: `${R2_BASE}/videos/9x16/v06.mp4`,
    posterUrl: `${R2_BASE}/posters/9x16/v06.jpg`,
    supportsMultiRatio: false,
    beats: [
      { id: 'hook', label: 'Hook', startSec: 0, endSec: 4 },
      { id: 'body', label: 'Body', startSec: 4, endSec: 9 },
      { id: 'proof', label: 'Proof', startSec: 9, endSec: 14 },
      { id: 'cta', label: 'CTA', startSec: 14, endSec: 18 },
    ],
  },
  v08: {
    id: 'v08',
    code: 'v08',
    isMaster: false,
    groupId: 'market-party',
    presetId: 'combo-save',
    hookLabel: 'Hook 03 · Giỏ cam',
    title: 'Giỏ xách cam + Mặt tiền siêu thị -40%',
    shortDesc: 'Phối cảnh mặt tiền Kingfoodmart kèm giỏ cam 3D đầy món tiệc Cá Saba -40%.',
    badge: '-40%',
    eyebrow: 'MÓN NGON BÀN TIỆC · CÁ SABA',
    subline: 'TIẾT KIỆM 46.000Đ · GIÁ SỐC 69K',
    tagSymbol: '%',
    theme: 'orange',
    durationSec: 20,
    videoUrl: `${R2_BASE}/videos/9x16/v08.mp4`,
    posterUrl: `${R2_BASE}/posters/9x16/v08.jpg`,
    supportsMultiRatio: false,
    beats: [
      { id: 'hook', label: 'Hook', startSec: 0, endSec: 4 },
      { id: 'body', label: 'Body', startSec: 4, endSec: 10 },
      { id: 'proof', label: 'Proof', startSec: 10, endSec: 16 },
      { id: 'cta', label: 'CTA', startSec: 16, endSec: 20 },
    ],
  },
  v11: {
    id: 'v11',
    code: 'v11',
    isMaster: false,
    groupId: 'market-party',
    presetId: 'combo-save',
    hookLabel: 'Hook 05 · Siêu thị',
    title: 'Xe đẩy 3D + Mặt tiền siêu thị -50%',
    shortDesc: 'Nhấn nhận diện điểm bán Kingfoodmart kết hợp xe đẩy combo cuối năm -50%.',
    badge: '-50%',
    eyebrow: 'GIỎ HÀNG ĐẠI TIỆC',
    subline: 'CHỐT ĐƠN HÔM NAY · ĐỦ ĐẦY MÓN',
    tagSymbol: '%',
    theme: 'orange',
    durationSec: 22,
    videoUrl: `${R2_BASE}/videos/9x16/v11.mp4`,
    posterUrl: `${R2_BASE}/posters/9x16/v11.jpg`,
    supportsMultiRatio: false,
    beats: [
      { id: 'hook', label: 'Hook', startSec: 0, endSec: 3 },
      { id: 'body', label: 'Body', startSec: 3, endSec: 13 },
      { id: 'proof', label: 'Proof', startSec: 13, endSec: 18 },
      { id: 'cta', label: 'CTA', startSec: 18, endSec: 22 },
    ],
  },
};

export const HOOK_QUICK_PRESETS: HookQuickPreset[] = [
  {
    id: 'price-shock',
    label: 'Giá sốc',
    variantId: 'v01',
    eyebrow: 'ĐI CHỢ TIỆC CUỐI NĂM',
    offer: 'TỪ 9.9K',
    subline: 'THỊT TƯƠI · RAU SẠCH · GIAO NHANH 2H',
    tagSymbol: 'HOT',
    theme: 'flash',
  },
  {
    id: 'combo-save',
    label: 'Combo tiết kiệm',
    variantId: 'v03',
    eyebrow: 'MÂM TIỆC 5 NGƯỜI',
    offer: 'GIẢM 50%',
    subline: 'ĐỦ MÓN NGON · KHÔNG LO ĐẮT ĐỎ',
    tagSymbol: '%',
    theme: 'orange',
  },
  {
    id: 'gift-tet',
    label: 'Biếu tặng',
    variantId: 'v06',
    eyebrow: 'TRÁI CÂY & QUÀ TẾT',
    offer: 'DEAL HỜI',
    subline: 'CHUẨN TƯƠI NGON · SĂN NGAY HÔM NAY',
    tagSymbol: '★',
    theme: 'orange',
  },
];

/**
 * 8 finished outputs shown across the 12-slot CSS 3D cylinder lobby
 * (v03 Master in 9:16, 4:5, 1:1 + 5 Replica variants v01, v05, v06, v08, v11).
 */
export const LOBBY_ITEMS: LobbyItem[] = [
  {
    id: 'lobby-v03-9x16',
    variantId: 'v03',
    ratioKey: '9:16',
    title: 'Xe đẩy 3D Đại tiệc Combo -50%',
    tag: 'MASTER · 9:16',
    badge: 'GIẢM 50%',
    videoUrl: MASTER_RATIOS['9:16'].videoUrl,
    posterUrl: MASTER_RATIOS['9:16'].posterUrl,
  },
  {
    id: 'lobby-v01-9x16',
    variantId: 'v01',
    ratioKey: '9:16',
    title: 'Đồng hồ LED 3D Flash Sale 30/12',
    tag: 'V01 · HOOK 02',
    badge: 'TỪ 9.9K',
    videoUrl: VARIANTS.v01.videoUrl,
    posterUrl: VARIANTS.v01.posterUrl,
  },
  {
    id: 'lobby-v05-9x16',
    variantId: 'v05',
    ratioKey: '9:16',
    title: 'Xe đẩy 3D nền kem thương hiệu',
    tag: 'V05 · HOOK 01',
    badge: '-50%',
    videoUrl: VARIANTS.v05.videoUrl,
    posterUrl: VARIANTS.v05.posterUrl,
  },
  {
    id: 'lobby-v03-4x5',
    variantId: 'v03',
    ratioKey: '4:5',
    title: 'Master v03 · Bảng tin FB / IG',
    tag: 'MASTER · 4:5',
    badge: '4:5 FEED',
    videoUrl: MASTER_RATIOS['4:5'].videoUrl,
    posterUrl: MASTER_RATIOS['4:5'].posterUrl,
  },
  {
    id: 'lobby-v06-9x16',
    variantId: 'v06',
    ratioKey: '9:16',
    title: 'Hộp quà 3D lớn + Hoa mai 46K',
    tag: 'V06 · HOOK 04',
    badge: 'DEAL HỜI',
    videoUrl: VARIANTS.v06.videoUrl,
    posterUrl: VARIANTS.v06.posterUrl,
  },
  {
    id: 'lobby-v08-9x16',
    variantId: 'v08',
    ratioKey: '9:16',
    title: 'Giỏ xách cam + Mặt tiền -40%',
    tag: 'V08 · HOOK 03',
    badge: '-40%',
    videoUrl: VARIANTS.v08.videoUrl,
    posterUrl: VARIANTS.v08.posterUrl,
  },
  {
    id: 'lobby-v03-1x1',
    variantId: 'v03',
    ratioKey: '1:1',
    title: 'Master v03 · Khung vuông đa kênh',
    tag: 'MASTER · 1:1',
    badge: '1:1 SQUARE',
    videoUrl: MASTER_RATIOS['1:1'].videoUrl,
    posterUrl: MASTER_RATIOS['1:1'].posterUrl,
  },
  {
    id: 'lobby-v11-9x16',
    variantId: 'v11',
    ratioKey: '9:16',
    title: 'Xe đẩy 3D + Mặt tiền siêu thị',
    tag: 'V11 · HOOK 05',
    badge: '-50%',
    videoUrl: VARIANTS.v11.videoUrl,
    posterUrl: VARIANTS.v11.posterUrl,
  },
];

export const RAIL_STEPS: readonly RailStepConfig[] = [
  { id: 1, code: '01 · 00%', label: 'Nền đầu & Tiêu đề', shortLabel: 'Mở đầu', start: 0.0, end: 0.25 },
  { id: 2, code: '02 · 25%', label: 'Rơi qua mặt tiền', shortLabel: 'Sản phẩm', start: 0.25, end: 0.5 },
  { id: 3, code: '03 · 50%', label: 'Cố định sàn xanh', shortLabel: 'Hộp quà', start: 0.5, end: 0.75 },
  { id: 4, code: '04 · 75%', label: 'Hoàn thiện Deal', shortLabel: 'Giao diện', start: 0.75, end: 1.0 },
];

export const RECEIPT_ITEMS: readonly ReceiptItemConfig[] = [
  { label: 'Gạo ST25 túi 3kg', price: 'GIÁ SỐC' },
  { label: 'Cá Saba Na Uy 300g', price: '69.000đ' },
  { label: 'Nước mắm Hồng Hạnh', price: '33.000đ' },
];
