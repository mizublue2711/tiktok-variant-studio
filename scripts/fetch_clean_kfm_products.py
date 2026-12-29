#!/usr/bin/env python3
"""
Fetch clean (non-framed) Kingfoodmart / Onelife product images for all 28 products
listed in campaigns/kingfoodmart_dai_tiec/_scraped/landing_audit.json.

Strategy per product:
  1. Probe unframed GCS URLs derived from the decoded *-noel.jpg URL
     (e.g., <SKU>.jpg, <SKU>.png, <SKU>.webp, <SKU>-1.jpg).
  2. If a PDP href is available and step 1 fails, fetch PDP HTML and search
     for unframed image URLs matching the SKU / product.
  3. Fallback: remove the identical static Noel campaign overlay computed across
     all 28 local 1360x1360 images_usable/*-noel_*.jpg files, replacing overlay
     pixels with pure white and cropping inside the outer red frame border.

Outputs:
  - campaigns/kingfoodmart_dai_tiec/_scraped/products_clean/<img_id>_<sku>.<ext>
  - campaigns/kingfoodmart_dai_tiec/_scraped/products_clean/manifest.json
"""

from __future__ import annotations

import base64
import io
import json
import os
import re
import ssl
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Optional

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
AUDIT_JSON = ROOT / "campaigns/kingfoodmart_dai_tiec/_scraped/landing_audit.json"
USABLE_DIR = ROOT / "campaigns/kingfoodmart_dai_tiec/_scraped/images_usable"
OUT_DIR = ROOT / "campaigns/kingfoodmart_dai_tiec/_scraped/products_clean"

# 13 hero products already mapped in src/campaigns/kingfoodmart_dai_tiec/brand.ts
HERO_KEY_BY_IMG_ID = {
    "img_009": "ca_saba",
    "img_008": "tom_the_non",
    "img_012": "ga_muoi",
    "img_011": "chan_gio_heo",
    "img_016": "cha_gio_hai_san",
    "img_017": "ha_cao_muc",
    "img_015": "xuc_xich_uc_ga",
    "img_022": "sot_dau_dam",
    "img_027": "nuoc_mam",
    "img_025": "mayonnaise_simply",
    "img_031": "gao_st25",
    "img_023": "power100_giat",
    "img_028": "power100_rua_chen",
}

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    )
}
SSL_CTX = ssl.create_default_context()


def decode_onelife(url: str) -> str:
    """Recursively decode base64 img.onelife.vn proxy URLs to the raw GCS URL."""
    parts = url.split("/")
    for p in reversed(parts):
        p_clean = p.split(".")[0]
        if p_clean.startswith("aHR0"):
            padded = p_clean + "=" * ((4 - len(p_clean) % 4) % 4)
            try:
                decoded = base64.b64decode(padded).decode("utf-8")
                if "img.onelife.vn" in decoded:
                    inner = decode_onelife(decoded)
                    return inner or decoded
                return decoded
            except Exception:
                continue
    return url


def has_red_campaign_frame(img: Image.Image) -> bool:
    """Detect the Noel campaign red border/banner."""
    rgb = np.array(img.convert("RGB"))
    h, w, _ = rgb.shape
    if h < 100 or w < 100:
        return True
    # Check top strip and left/right vertical border strips for solid campaign red
    top = rgb[: max(10, int(h * 0.04)), :]
    left = rgb[:, : max(6, int(w * 0.025))]
    right = rgb[:, -max(6, int(w * 0.025)) :]

    def red_ratio(strip: np.ndarray) -> float:
        mask = (strip[:, :, 0] > 150) & (strip[:, :, 1] < 80) & (strip[:, :, 2] < 80)
        return float(mask.mean())

    return red_ratio(top) > 0.35 or (red_ratio(left) > 0.45 and red_ratio(right) > 0.45)


def fetch_bytes(url: str, timeout: int = 8) -> Optional[bytes]:
    req = urllib.request.Request(url, headers=HEADERS)
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as resp:
            if resp.status == 200:
                return resp.read()
    except Exception:
        return None
    return None


def try_download_clean_image(urls: list[str]) -> Optional[tuple[str, Image.Image, bytes]]:
    for url in urls:
        data = fetch_bytes(url)
        if not data or len(data) < 5_000:
            continue
        try:
            img = Image.open(io.BytesIO(data))
            img.load()
        except Exception:
            continue
        w, h = img.size
        if w < 500 or h < 500:
            continue
        if has_red_campaign_frame(img):
            continue
        return url, img, data
    return None


def extract_pdp_candidate_urls(href: str, sku: str) -> list[str]:
    """Fetch Kingfoodmart PDP HTML and extract unframed image URLs."""
    full_url = f"https://kingfoodmart.com{href}" if href.startswith("/") else href
    raw = fetch_bytes(full_url, timeout=10)
    if not raw:
        return []
    html = raw.decode("utf-8", errors="ignore")
    # Collect any storage.googleapis.com/onelife-public URLs and decode img.onelife.vn
    candidates: list[str] = []
    for m in re.findall(r"https://storage\.googleapis\.com/onelife-public/[^\"'\\\s<>]+", html):
        if "noel" not in m.lower() and sku in m:
            candidates.append(m)
    for m in re.findall(r"https://img\.onelife\.vn/[^\"'\\\s<>]+\.(?:webp|jpg|jpeg|png)", html):
        dec = decode_onelife(m)
        if "noel" not in dec.lower() and sku in dec and "storage.googleapis.com" in dec:
            candidates.append(dec)
    # Deduplicate preserving order
    seen = set()
    out = []
    for c in candidates:
        if c not in seen:
            seen.add(c)
            out.append(c)
    return out[:6]


def compute_static_overlay_mask(local_paths: list[Path]) -> np.ndarray:
    """
    Compute pixels that belong to the identical Noel campaign overlay stamped on
    all 28 1360x1360 local images (low variance across images & non-white color).
    """
    stack = []
    for p in local_paths:
        arr = np.array(Image.open(p).convert("RGB"), dtype=np.float32)
        if arr.shape[:2] == (1360, 1360):
            stack.append(arr)
    arr_stack = np.stack(stack, axis=0)
    std_max = arr_stack.std(axis=0).max(axis=2)
    mean_rgb = arr_stack.mean(axis=0)
    non_white = (mean_rgb < 245).any(axis=2)
    static = (std_max < 8.0) & non_white
    # Restrict overlay mask to the border regions (never touch central product core)
    # Top 315px, bottom starting at 1125px, left 105px, right starting at 1300px
    region = np.zeros_like(static, dtype=bool)
    region[:315, :] = True
    region[1125:, :] = True
    region[:, :105] = True
    region[:, 1300:] = True
    mask = static & region
    return mask


def clean_with_overlay_mask(img_path: Path, overlay_mask: np.ndarray) -> Image.Image:
    rgb = np.array(Image.open(img_path).convert("RGB"))
    # Dilate slightly (2px) to catch anti-aliased fringe of red ribbon / text / snowflakes
    import cv2

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    dilated = cv2.dilate(overlay_mask.astype(np.uint8) * 255, kernel, iterations=1) > 0
    rgb[dilated] = 255

    # Crop out the far-outer red frame strip (always border), leaving generous white canvas
    cropped = rgb[195:1145, 55:1305]
    return Image.fromarray(cropped)


def main() -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with open(AUDIT_JSON, encoding="utf-8") as f:
        audit = json.load(f)

    # Map resolvedUrl -> img_XXX
    img_by_url = {im["resolvedUrl"]: im for im in audit.get("images", [])}
    usable_files = sorted(USABLE_DIR.iterdir())

    # Map alt/text -> PDP href from desktop/mobile sections
    href_by_name: dict[str, str] = {}
    for vp in ("desktop", "mobile"):
        for sec in audit.get(vp, {}).get("sections", []):
            for cta in sec.get("content", {}).get("ctas", []):
                href = cta.get("href")
                if not href or not href.startswith("/"):
                    continue
                text = cta.get("text", "")
                href_by_name[text] = href

    # Gather all 28 local paths first for overlay mask fallback
    records = []
    local_paths: list[Path] = []
    for p in audit.get("products", []):
        alt = p.get("alt", "")
        src = p.get("imgSrc", "")
        im_entry = img_by_url.get(src, {})
        im_id = im_entry.get("id", "unknown")
        matches = [fp for fp in usable_files if fp.name.startswith(f"{im_id}_")]
        local_path = matches[0] if matches else None
        if local_path:
            local_paths.append(local_path)

        raw_gcs = decode_onelife(src)
        sku_match = re.search(r"/([^/]+?)-noel\.(?:jpg|jpeg|png|webp)$", raw_gcs, re.I)
        sku = sku_match.group(1) if sku_match else im_id

        # Match PDP href if present
        pdp_href = None
        for txt, h in href_by_name.items():
            if alt and alt[:25].lower() in txt.lower():
                pdp_href = h
                break

        records.append(
            {
                "imgId": im_id,
                "heroKey": HERO_KEY_BY_IMG_ID.get(im_id),
                "alt": alt,
                "sku": sku,
                "rawGcsNoel": raw_gcs,
                "pdpHref": pdp_href,
                "localPath": local_path,
            }
        )

    print(f"Found {len(records)} products ({len(local_paths)} local usable files).")
    overlay_mask = compute_static_overlay_mask(local_paths) if local_paths else None

    network_ok = True
    manifest = []
    counts = {"cdn_clean": 0, "pdp_clean": 0, "overlay_cropped": 0}

    for idx, rec in enumerate(records, 1):
        sku = rec["sku"]
        im_id = rec["imgId"]
        base_name = f"{im_id}_{sku}"
        result = None
        source_type = ""
        source_url = ""

        if network_ok:
            # Step 1: Try unframed GCS candidates directly
            gcs_base = f"https://storage.googleapis.com/onelife-public/{sku}"
            gcs_candidates = [
                f"{gcs_base}.jpg",
                f"{gcs_base}.png",
                f"{gcs_base}.webp",
                f"{gcs_base}-1.jpg",
                f"{gcs_base}-2.jpg",
                f"{gcs_base}_1.jpg",
            ]
            hit = try_download_clean_image(gcs_candidates)
            if hit:
                source_url, img_obj, raw_bytes = hit
                ext = Path(source_url.split("?")[0]).suffix.lower() or ".jpg"
                out_path = OUT_DIR / f"{base_name}{ext}"
                out_path.write_bytes(raw_bytes)
                result = (out_path, img_obj.size)
                source_type = "cdn_clean"
            elif rec["pdpHref"]:
                # Step 2: Check PDP HTML for unframed image URLs
                pdp_urls = extract_pdp_candidate_urls(rec["pdpHref"], sku)
                hit = try_download_clean_image(pdp_urls)
                if hit:
                    source_url, img_obj, raw_bytes = hit
                    ext = Path(source_url.split("?")[0]).suffix.lower() or ".jpg"
                    out_path = OUT_DIR / f"{base_name}{ext}"
                    out_path.write_bytes(raw_bytes)
                    result = (out_path, img_obj.size)
                    source_type = "pdp_clean"

            # If very first product fails all network fetches, probe one host quickly
            if idx == 1 and result is None:
                probe = fetch_bytes("https://storage.googleapis.com/onelife-public/8938568878002-noel.jpg", timeout=5)
                if probe is None:
                    print("Network unavailable — switching straight to local static-overlay fallback.")
                    network_ok = False

        if result is None and rec["localPath"] is not None and overlay_mask is not None:
            # Step 3: Static overlay mask + crop fallback
            cleaned = clean_with_overlay_mask(rec["localPath"], overlay_mask)
            out_path = OUT_DIR / f"{base_name}.png"
            cleaned.save(out_path, "PNG")
            result = (out_path, cleaned.size)
            source_type = "overlay_cropped"
            source_url = str(rec["localPath"].relative_to(ROOT))

        if result:
            out_path, (w, h) = result
            counts[source_type] += 1
            print(f"[{idx:2d}/28] {source_type:15s} {w}x{h:4d}  {im_id}  {rec['heroKey'] or '-':18s}  {rec['alt'][:40]}")
            manifest.append(
                {
                    "imgId": im_id,
                    "heroKey": rec["heroKey"],
                    "sku": sku,
                    "alt": rec["alt"],
                    "sourceType": source_type,
                    "sourceUrl": source_url,
                    "outputFile": str(out_path.relative_to(ROOT)),
                    "width": w,
                    "height": h,
                }
            )
        else:
            print(f"[{idx:2d}/28] FAILED          {im_id}  {rec['alt']}")

    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(
        json.dumps({"counts": counts, "total": len(manifest), "items": manifest}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"\nDone! Summary: {counts} | manifest: {manifest_path.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
