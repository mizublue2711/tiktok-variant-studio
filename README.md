# tiktok-variant-studio

Repo Remotion độc lập chuyên sản xuất hàng loạt video TikTok **9:16** (`1080×1920`, `30fps`, `18–30s` / `540–900` frames) cho **11 biến thể template** linh hoạt (`v01`–`v11`).

## Cấu trúc thư mục

```text
tiktok-variant-studio/
├── .capital-lock.json                  # Lockfile tương thích Capital Resources
├── package.json
├── tsconfig.json                       # Strict mode
├── remotion.config.ts                  # angle, yuv420p, h264, concurrency: 4
├── configs/
│   └── schemas/
│       └── TikTokVariant.schema.ts     # Zod schema (BeatTypeEnum, VariantPresetSchema)
├── campaigns/
│   └── _template_campaign/             # Thư mục mẫu drop-in cho mỗi chiến dịch
├── public/                             # Asset runtime cho Remotion
└── src/
    ├── index.ts                        # Entry point Remotion
    ├── Root.tsx                        # Composition gốc (placeholder Bước 1)
    └── lego/
        ├── motion/                     # Safe zones, subtitle, button, transitions
        ├── materials/                  # FrostedGlassMaterial (kèm .meta.json)
        └── ui-jelly/                   # Thư mục chờ pull bộ Lego UI Thạch 3D từ Capital
```

## Safe Zone chuẩn 9:16

Định nghĩa tại `src/lego/motion/safeZones.ts`:

| Cạnh | Inset (px) | Mục đích |
| --- | --- | --- |
| `top` | `140` | Header / status bar |
| `right` | `120` | Thanh nút like / comment / share |
| `bottom` | `340` | Caption, tên nhạc, thanh điều hướng |
| `left` | `80` | Biên trái an toàn |

## Quy trình 3 lệnh (1-click)

### Bước 1: Tạo chiến dịch mới
```bash
npm run new-campaign -- my-brand
```
Lệnh sẽ clone `campaigns/_template_campaign/` sang `campaigns/my-brand/` và tự cập nhật `brandName` trong `campaign.config.json`.

### Bước 2: Thả media vào 4 ngăn
Hỗ trợ `.mp4`, `.mov`, `.webm`, `.png`, `.jpg`, `.jpeg`, `.webp`:

- `00_brand_audio/`: `logo.png`, `vo.mp3`, `bgm.mp3`, `captions.json` (tùy chọn).
- `01_hook/`: `opening`, `hook`, `intro`, `introduction`, `logo_intro`, `prompt`.
- `02_body/`: `problem`, `solution`, `reveal`, `product`, `key_benefits`, `value`, `features`, `set_up`, `how_it_works`, `templates`, `controls`, `edits`, `build`.
- `03_proof_usecase/`: `use_case`, `proof`, `outcome`, `scale`.
- `04_outro_cta/`: `cta`, `call_to_action`, `outro`, `logo_ending`, `publish`, `launch`, `handoff`.

**Quy tắc nhặt file thông minh (2 lớp):**
1. **Khớp tag tên file (ưu tiên 1):** Đặt tên dạng `hook__scene1.mp4`, `use_case_1__demo.mp4`, `product__hero.png` để ép đúng file cho beat tương ứng.
2. **Xoay vòng theo ngăn (ưu tiên 2):** Không có tag sẽ tự lấy lần lượt `index % files.length` trong ngăn tương ứng (ngăn trống tự fallback sang `02_body/` hoặc `01_hook/`).

Script `ingest` tự gọi `ffprobe` để chuẩn hóa thời lượng: video ngắn hơn beat tự bật `loop: true`, video dài hơn tự tính `startFromFrame` hợp lý.

### Bước 3: Chạy Ingest → Validate → QA → Render đa tỷ lệ
```bash
# Render cả 11 biến thể (mặc định 9:16)
npm run render:variants -- my-brand --all

# Render đồng bộ cả 3 tỷ lệ 9:16, 4:5, 1:1
npm run render:variants -- my-brand --variants=v01,v03,v06 --ratios=9:16,4:5,1:1

# Đổi Hook 1-click cho cả 3 tỷ lệ và render luôn
npm run swap-hook -- my-brand --hook=hook_fast --variants=v01 --ratios=9:16,4:5,1:1 --render
```
Thành phẩm MP4 (`h264`, `yuv420p`, `30fps`) được xuất theo thư mục tỷ lệ:
- `out/my-brand/9x16/<variantId>.mp4` (`1080×1920`)
- `out/my-brand/4x5/<variantId>.mp4` (`1080×1350`)
- `out/my-brand/1x1/<variantId>.mp4` (`1080×1080`)

## Lệnh npm

- `npm run dev` — Mở Remotion Studio (tổ chức sẵn `<Folder>` cho `9x16`, `4x5`, `1x1`)
- `npm run type-check` — Chạy `tsc --noEmit`
- `npm run new-campaign -- <campaign_name>` — Clone chiến dịch mới từ template
- `npm run ingest -- <campaign_name> [--variants=v01,v03 | --all] [--copy | --symlink]` — Phân loại tương đối, `ffprobe` rhythm cut, đồng bộ `beatSubtitles`/scale phụ đề, sync `public/` và xuất `.generated/*.json`
- `npm run validate -- [campaign_name]` — Validate 11 presets (`VariantPresetSchema`) và manifest chiến dịch (`ResolvedTimelineSchema` + kiểm tra file trong `public/`)
- `npm run qa:layout -- <campaign_name> [--variants=v01,v03 | --all] [--ratios=9:16,4:5,1:1 | --ratios=all] [--render-stills]` — Kiểm tra Safe Zone cả 3 tỷ lệ và xuất `out/<campaign_name>/_qa/safezone_report.json`
- `npm run swap-hook -- <campaign_name> --hook=<hook_id_or_filename> [--variants=...] [--ratios=9:16,4:5,1:1] [--render]` — Đổi Hook 1-click không ghi đè manifest gốc
- `npm run render:variants -- <campaign_name> [--variants=v01,v03 | --all] [--ratios=9:16,4:5,1:1 | --ratios=all] [--skip-qa] [--symlink]` — Chạy trọn bộ `ingest` → `validate` → `qa:layout` → batch render MP4 đa tỷ lệ
