#!/usr/bin/env python3
"""
Convert clean Kingfoodmart product photos into tight-trimmed transparent RGBA PNGs
ready for ShoppingCart3DStage (Cart_ProductSlot), and generate a gray-checkerboard
contact sheet for visual QA.

Algorithm (deterministic, zero external downloads):
  1. Preserve existing alpha if input PNG/WebP already has real transparency.
  2. Convert RGB -> LAB to separate lightness from chromaticity.
  3. Border-seeded connected-component flood-fill using gradient-aware barrier
     so faint studio background/shadows are removed without eating white trays
     or white bottle labels.
  4. Hole-fill interior regions so white packaging & glossy highlights stay 100% opaque.
  5. Soft 1.5px outer edge feathering + white-defringe color decontamination.
  6. Tight bounding-box trim on alpha > 8 with 10px uniform padding.
  7. Save RGBA PNGs to public/campaigns/kingfoodmart_dai_tiec/products_png/
     and render contact_sheet_rgba.png on a gray checkerboard.
"""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = ROOT / "campaigns/kingfoodmart_dai_tiec/_scraped/products_clean/manifest.json"
OUT_PNG_DIR = ROOT / "public/campaigns/kingfoodmart_dai_tiec/products_png"
CONTACT_SHEET_PATH = (
    ROOT / "campaigns/kingfoodmart_dai_tiec/_scraped/products_clean/contact_sheet_rgba.png"
)

PAD_PX = 10


def _bg_flood_mask(rgb: np.ndarray) -> np.ndarray:
    """Return boolean mask where True = background pixel."""
    h, w, _ = rgb.shape
    lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB).astype(np.float32)
    L = lab[:, :, 0] * (100.0 / 255.0)
    a = lab[:, :, 1] - 128.0
    b = lab[:, :, 2] - 128.0
    chroma = np.sqrt(a * a + b * b)

    # Sample border pixels to estimate studio background color
    border = np.concatenate(
        [
            rgb[:4, :, :].reshape(-1, 3),
            rgb[-4:, :, :].reshape(-1, 3),
            rgb[:, :4, :].reshape(-1, 3),
            rgb[:, -4:, :].reshape(-1, 3),
        ],
        axis=0,
    )
    bg_rgb = np.median(border, axis=0).astype(np.uint8)
    bg_lab = cv2.cvtColor(bg_rgb.reshape(1, 1, 3), cv2.COLOR_RGB2LAB).astype(np.float32)[0, 0]
    bg_L = bg_lab[0] * (100.0 / 255.0)
    bg_a = bg_lab[1] - 128.0
    bg_b = bg_lab[2] - 128.0

    dist = np.sqrt((L - bg_L) ** 2 + 2.2 * (a - bg_a) ** 2 + 2.2 * (b - bg_b) ** 2)

    # Strong pure-white / near-white background candidate
    strict_bg = (dist < 6.0) & (L > 92.0) & (chroma < 5.5)

    # Edge strength barrier to prevent bleeding into pale trays or white bottles
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
    gray_blur = cv2.GaussianBlur(gray, (3, 3), 0.7)
    gx = cv2.Sobel(gray_blur, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray_blur, cv2.CV_32F, 0, 1, ksize=3)
    grad = np.sqrt(gx * gx + gy * gy)

    # Connected component from image border through strict_bg
    labeled, _ = ndimage.label(strict_bg)
    border_labels = set(labeled[0, :]) | set(labeled[-1, :]) | set(labeled[:, 0]) | set(labeled[:, -1])
    border_labels.discard(0)
    bg = np.isin(labeled, list(border_labels))

    # Second pass: swallow ultra-soft outer anti-alias / faint studio drop-shadow pixels
    # adjacent to bg as long as they have very low gradient and low chroma
    soft_bg_cand = (
        (L > 82.0)
        & (chroma < 4.5)
        & (dist < 18.0)
        & (grad < 10.0)
    )
    allowed = bg | soft_bg_cand
    labeled2, _ = ndimage.label(allowed)
    border_labels2 = (
        set(labeled2[0, :]) | set(labeled2[-1, :]) | set(labeled2[:, 0]) | set(labeled2[:, -1])
    )
    border_labels2.discard(0)
    bg = np.isin(labeled2, list(border_labels2))

    return bg


def remove_white_bg_to_rgba(img: Image.Image) -> Image.Image:
    rgba = np.array(img.convert("RGBA"))
    # If image already carries genuine transparency around borders, keep it
    alpha_in = rgba[:, :, 3]
    border_alpha = np.concatenate(
        [alpha_in[0, :], alpha_in[-1, :], alpha_in[:, 0], alpha_in[:, -1]]
    )
    if (border_alpha < 30).mean() > 0.5 and (alpha_in < 250).mean() > 0.05:
        return Image.fromarray(rgba, mode="RGBA")

    rgb = rgba[:, :, :3]
    h, w, _ = rgb.shape
    bg = _bg_flood_mask(rgb)
    fg = ~bg

    # Remove tiny isolated dust/speckle components (< 0.15% of image area)
    labeled_fg, num_fg = ndimage.label(fg)
    if num_fg > 0:
        sizes = ndimage.sum(fg, labeled_fg, range(1, num_fg + 1))
        min_area = max(40, int(h * w * 0.0015))
        keep_ids = [i + 1 for i, s in enumerate(sizes) if s >= min_area]
        if keep_ids:
            fg = np.isin(labeled_fg, keep_ids)

    # Fill interior holes so white labels/reflections stay 100% solid
    fg = ndimage.binary_fill_holes(fg)

    # Build soft alpha strictly along a thin outer transition ring (anti-aliasing)
    kernel3 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    fg_u8 = fg.astype(np.uint8) * 255
    eroded = cv2.erode(fg_u8, kernel3, iterations=1)
    edge_ring = (fg_u8 > 0) & (eroded == 0)

    alpha = fg_u8.astype(np.float32) / 255.0

    # Color-distance ramp on the 1px outer ring to remove white jpeg fringes
    lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB).astype(np.float32)
    L = lab[:, :, 0] * (100.0 / 255.0)
    a_ch = lab[:, :, 1] - 128.0
    b_ch = lab[:, :, 2] - 128.0
    chroma = np.sqrt(a_ch * a_ch + b_ch * b_ch)
    whiteness = np.clip((L - 82.0) / 18.0, 0.0, 1.0) * np.clip((10.0 - chroma) / 10.0, 0.0, 1.0)
    alpha[edge_ring] = np.clip(1.0 - whiteness[edge_ring] * 0.85, 0.15, 1.0)

    # Tiny Gaussian blur on alpha only along edge band for silky smooth curves
    alpha_blur = cv2.GaussianBlur(alpha, (3, 3), 0.6)
    alpha = np.where(eroded > 0, 1.0, alpha_blur)
    alpha = np.where(alpha < 0.03, 0.0, alpha)

    # Defringe semi-transparent boundary pixels against pure white background
    out_rgb = rgb.astype(np.float32).copy()
    semi = (alpha > 0.05) & (alpha < 0.96)
    if np.any(semi):
        a_s = alpha[semi, None]
        out_rgb[semi] = np.clip((out_rgb[semi] - (1.0 - a_s) * 255.0) / np.maximum(a_s, 0.15), 0.0, 255.0)

    out_rgba = np.dstack([out_rgb.astype(np.uint8), (np.clip(alpha, 0.0, 1.0) * 255.0).astype(np.uint8)])
    return Image.fromarray(out_rgba, mode="RGBA")


def trim_with_padding(img_rgba: Image.Image, pad: int = PAD_PX) -> Image.Image:
    arr = np.array(img_rgba)
    alpha = arr[:, :, 3]
    ys, xs = np.where(alpha > 8)
    if len(xs) == 0 or len(ys) == 0:
        return img_rgba
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    cropped = img_rgba.crop((x0, y0, x1, y1))
    cw, ch = cropped.size
    canvas = Image.new("RGBA", (cw + pad * 2, ch + pad * 2), (0, 0, 0, 0))
    canvas.paste(cropped, (pad, pad))
    return canvas


def make_checkerboard(w: int, h: int, tile: int = 16) -> Image.Image:
    yy, xx = np.indices((h, w))
    grid = ((xx // tile) + (yy // tile)) % 2
    c1 = np.array([170, 170, 170], dtype=np.uint8)
    c2 = np.array([218, 218, 218], dtype=np.uint8)
    rgb = np.where(grid[:, :, None] == 0, c1, c2)
    return Image.fromarray(rgb, mode="RGB")


def build_contact_sheet(entries: list[tuple[str, Path, tuple[int, int], float]]) -> None:
    cols = 5
    rows = math.ceil(len(entries) / cols)
    cell_w, cell_h = 340, 360
    img_box_h = 288
    margin = 20
    header_h = 56
    sheet_w = cols * cell_w + (cols + 1) * margin
    sheet_h = header_h + rows * cell_h + (rows + 1) * margin

    sheet = Image.new("RGB", (sheet_w, sheet_h), (28, 32, 38))
    draw = ImageDraw.Draw(sheet)

    try:
        font_title = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 22)
        font_lbl = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 14)
        font_sub = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 12)
    except Exception:
        font_title = ImageFont.load_default()
        font_lbl = ImageFont.load_default()
        font_sub = ImageFont.load_default()

    draw.text(
        (margin, 16),
        f"Kingfoodmart Hero Product Cutouts QA ({len(entries)} RGBA PNGs, {PAD_PX}px pad)",
        fill=(245, 247, 250),
        font=font_title,
    )

    for idx, (key, path, (w, h), transp_pct) in enumerate(entries):
        r = idx // cols
        c = idx % cols
        x = margin + c * (cell_w + margin)
        y = header_h + margin + r * (cell_h + margin)

        # Checkerboard panel
        checker = make_checkerboard(cell_w, img_box_h, tile=16)
        prod = Image.open(path).convert("RGBA")
        # Fit with small visual inset
        max_w, max_h = cell_w - 24, img_box_h - 24
        scale = min(max_w / prod.width, max_h / prod.height)
        nw = max(1, int(round(prod.width * scale)))
        nh = max(1, int(round(prod.height * scale)))
        prod_resized = prod.resize((nw, nh), Image.Resampling.LANCZOS)
        px = (cell_w - nw) // 2
        py = (img_box_h - nh) // 2
        checker.paste(prod_resized, (px, py), prod_resized)
        sheet.paste(checker, (x, y))

        # Subtle border & footer bar
        draw.rectangle([x, y, x + cell_w - 1, y + cell_h - 1], outline=(70, 78, 90), width=1)
        draw.rectangle([x, y + img_box_h, x + cell_w - 1, y + cell_h - 1], fill=(40, 45, 54))
        draw.text((x + 12, y + img_box_h + 10), f"{idx + 1:02d}. {key}.png", fill=(255, 210, 140), font=font_lbl)
        draw.text(
            (x + 12, y + img_box_h + 34),
            f"{w}x{h} px  |  alpha=0: {transp_pct:.0f}%",
            fill=(205, 212, 222),
            font=font_sub,
        )

    CONTACT_SHEET_PATH.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(CONTACT_SHEET_PATH, "PNG")
    print(f"Contact sheet saved: {CONTACT_SHEET_PATH.relative_to(ROOT)} ({sheet_w}x{sheet_h})")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--all", action="store_true", help="Process all 28 products instead of 13 heroes")
    args = parser.parse_args()

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    items = manifest["items"]
    if not args.all:
        items = [it for it in items if it.get("heroKey")]

    OUT_PNG_DIR.mkdir(parents=True, exist_ok=True)
    entries = []
    for it in items:
        key = it.get("heroKey") or f"{it['imgId']}_{it['sku']}"
        src_path = ROOT / it["outputFile"]
        img = Image.open(src_path)
        cutout = remove_white_bg_to_rgba(img)
        trimmed = trim_with_padding(cutout, pad=PAD_PX)
        out_path = OUT_PNG_DIR / f"{key}.png"
        trimmed.save(out_path, "PNG", optimize=True)

        alpha = np.array(trimmed)[:, :, 3]
        transp_pct = float((alpha < 8).mean() * 100.0)
        print(f"  {key:18s} {src_path.name:28s} -> {trimmed.size[0]:4d}x{trimmed.size[1]:4d} px | transp={transp_pct:4.1f}% | {it['sourceType']}")
        entries.append((key, out_path, trimmed.size, transp_pct))

    build_contact_sheet(entries)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
