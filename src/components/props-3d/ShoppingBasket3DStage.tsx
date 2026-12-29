import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

/**
 * CAPITAL-RESOURCES SSOT Component: ShoppingBasket3DStage
 * Tier: tier-1-universal
 * Architecture: BackAssembly -> ProductSlotAnchor -> FrontAssembly (Sandwich Layering)
 * Units: meters, grounded at y = 0, facing +Z.
 */

export type HandleFinish = 'tpe-matte' | 'brushed-metal';

export interface Pbr6Slot {
  map?: THREE.Texture | null;
  normalMap?: THREE.Texture | null;
  roughnessMap?: THREE.Texture | null;
  metalnessMap?: THREE.Texture | null;
  aoMap?: THREE.Texture | null;
  emissiveMap?: THREE.Texture | null;
}

export interface ProductImageItem {
  url: string;
  position?: [number, number, number];
  scale?: number;
  rotationY?: number;
}

export interface ShoppingBasket3DStageProps {
  /** Base polypropylene body color (auto albedo-clamped: dark >= #15171c, light <= 85%). */
  basketColor?: string;
  /** Handle arm & ergonomic grip accent color (auto albedo-clamped). */
  accentColor?: string;
  /** Handle material finish: matte non-slip TPE or brushed anodized metal. */
  handleFinish?: HandleFinish;
  /** Normalized hero animation progress [0..1]: drives handle lift & tilt toward rotateXDeg. */
  progress?: number;
  /** Optional explicit override for dual-handle open progress [0..1]. */
  handleOpenProgress?: number;
  /** Peak X-axis depth tilt in degrees at progress = 1 (default 20 deg). */
  rotateXDeg?: number;
  /** Enable subtle delta-accumulated breathing sway (false by default for deterministic capture). */
  enableIdleMotion?: boolean;
  /** Optional 6-slot PBR texture bundle for the basket body material. */
  pbr?: Pbr6Slot;
  /** Optional caller-owned material override for the basket body (not disposed by this component). */
  materialOverride?: THREE.Material;
  /** Optional product cutout images placed inside Basket_ProductSlot with grounded contact shadows. */
  productImages?: ProductImageItem[];
  /** Optional 3D children mounted inside Basket_ProductSlot (origin = innerFloorCenter). */
  children?: React.ReactNode;
  /** Root group position. */
  position?: [number, number, number];
  /** Root group Euler rotation. */
  rotation?: [number, number, number];
  /** Uniform or vector root scale. */
  scale?: number | [number, number, number];
  /** Toggle shadow casting/receiving flags. */
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Optional custom root name. */
  name?: string;
}

// ============================================================================
// EXACT PARAMETRIC DIMENSIONS (SSOT — synced with ShoppingBasket3DStage.meta.json)
// ============================================================================
const FLARE_DEG = 10;
const TAN_FLARE = Math.tan(THREE.MathUtils.degToRad(FLARE_DEG)); // ~0.176327

export const BASKET_DIMS = {
  flareDeg: FLARE_DEG,
  bottomHalfW: 0.175,
  bottomHalfD: 0.118,
  bottomCornerR: 0.036,
  wallTopY: 0.220,
  rimTopY: 0.235,
  rimOutwardOverhang: 0.015,
  rimInwardLip: 0.002,
  wallThickness: 0.0055,
  footHeight: 0.004,
  baseBottomY: 0.004,
  baseTopY: 0.015,
  innerFloorRibTopY: 0.018,
  skirtTopY: 0.056,
  topHalfW: 0.175 + 0.220 * TAN_FLARE, // 0.213792
  topHalfD: 0.118 + 0.220 * TAN_FLARE, // 0.156792
  topCornerR: 0.036 + 0.220 * TAN_FLARE * 0.22, // 0.044534
  handlePivotX: 0.175 + 0.220 * TAN_FLARE + 0.0115, // 0.225292
  handlePivotY: 0.226,
  handlePivotZOffset: 0.018,
  handleArmOuterX: 0.239,
  handleArmLength: 0.172,
  handleArmTubeR: 0.0058,
  handleGripR: 0.0108,
  handleGripHalfLen: 0.066,
  openRakeRad: 0.14, // ~8.02 deg slight outward rake when carried open
  foldedAngleRad: Math.PI / 2 - 0.025, // slight clearance above rim shoulders
  sidePilasterHalfZ: 0.026,
} as const;

const HORIZONTAL_RIB_BANDS: ReadonlyArray<[number, number]> = [
  [0.088, 0.097],
  [0.129, 0.138],
  [0.170, 0.179],
];

const RIM_NECK_BOTTOM_Y = 0.212;
const CORNER_SEGMENTS = 12;
const STRAIGHT_SEGMENTS_SIDE = 4;
const STRAIGHT_SEGMENTS_LONG = 12;

// ============================================================================
// DETERMINISTIC MATH & ALBEDO SAFETY HELPERS (Zero Math.random / Zero Clock)
// ============================================================================
function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic 2D integer hash returning [0, 1).
 */
function hash2D(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  n = (n ^ (n >>> 16)) >>> 0;
  return n / 4294967296;
}

function valueNoise2D(x: number, y: number, period: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const px0 = ((x0 % period) + period) % period;
  const py0 = ((y0 % period) + period) % period;
  const px1 = (px0 + 1) % period;
  const py1 = (py0 + 1) % period;

  const a = hash2D(px0, py0, seed);
  const b = hash2D(px1, py0, seed);
  const c = hash2D(px0, py1, seed);
  const d = hash2D(px1, py1, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/**
 * Albedo Safety Clamp:
 * - Prevents crushed blacks (floors luminance/channels to #15171c floor).
 * - Prevents blown-out whites (caps brightness <= 85% sRGB).
 */
function clampAlbedoColor(hexInput: string): THREE.Color {
  const col = new THREE.Color(hexInput);
  const srgb = { r: 0, g: 0, b: 0 };
  col.getRGB(srgb, THREE.SRGBColorSpace);

  const floorR = 0x15 / 255; // ~0.08235
  const floorG = 0x17 / 255; // ~0.09020
  const floorB = 0x1c / 255; // ~0.10980
  const maxAllowed = 0.85;

  const maxChannel = Math.max(srgb.r, srgb.g, srgb.b);
  if (maxChannel > maxAllowed) {
    const scale = maxAllowed / maxChannel;
    srgb.r *= scale;
    srgb.g *= scale;
    srgb.b *= scale;
  }

  const luma = 0.2126 * srgb.r + 0.7152 * srgb.g + 0.0722 * srgb.b;
  const floorLuma = 0.2126 * floorR + 0.7152 * floorG + 0.0722 * floorB;
  if (luma < floorLuma) {
    const t = luma <= 1e-4 ? 0 : luma / floorLuma;
    srgb.r = floorR + (srgb.r - floorR) * t;
    srgb.g = floorG + (srgb.g - floorG) * t;
    srgb.b = floorB + (srgb.b - floorB) * t;
  }

  srgb.r = Math.max(floorR * 0.82, Math.min(maxAllowed, srgb.r));
  srgb.g = Math.max(floorG * 0.82, Math.min(maxAllowed, srgb.g));
  srgb.b = Math.max(floorB * 0.82, Math.min(maxAllowed, srgb.b));

  const out = new THREE.Color();
  out.setRGB(srgb.r, srgb.g, srgb.b, THREE.SRGBColorSpace);
  return out;
}

// ============================================================================
// PROCEDURAL TEXTURE FACTORIES (NoColorSpace for Data Maps, Deterministic)
// ============================================================================
function createCanvas(size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

interface PpTextureBundle {
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function createMicroStippleTextures(size = 256): PpTextureBundle {
  const roughCanvas = createCanvas(size);
  const bumpCanvas = createCanvas(size);
  const rCtx = roughCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');

  if (rCtx && bCtx) {
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Fine injection-molded mold-spark grain + subtle medium modulation
        const nFine = hash2D(x, y, 101);
        const nMed = valueNoise2D((x / size) * 32, (y / size) * 32, 32, 207);
        const nCoarse = valueNoise2D((x / size) * 8, (y / size) * 8, 8, 313);
        const combined = nFine * 0.56 + nMed * 0.28 + nCoarse * 0.16;

        // Multiplier range [0.87 .. 1.00] paired with base roughness = 0.46 -> [0.40 .. 0.46]
        const roughByte = Math.round((0.87 + combined * 0.13) * 255);
        // Subtle tactile stipple centered at mid-gray
        const bumpByte = Math.round((0.40 + combined * 0.20) * 255);

        const idx = (y * size + x) * 4;
        rImg.data[idx] = roughByte;
        rImg.data[idx + 1] = roughByte;
        rImg.data[idx + 2] = roughByte;
        rImg.data[idx + 3] = 255;

        bImg.data[idx] = bumpByte;
        bImg.data[idx + 1] = bumpByte;
        bImg.data[idx + 2] = bumpByte;
        bImg.data[idx + 3] = 255;
      }
    }
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  bumpMap.needsUpdate = true;

  return { roughnessMap, bumpMap };
}

function createHandleRoughnessTexture(finish: HandleFinish, size = 256): THREE.CanvasTexture {
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let grain: number;
        if (finish === 'brushed-metal') {
          const streak = valueNoise2D((x / size) * 4, (y / size) * 64, 64, 419);
          const fineLine = hash2D(x % 6, y, 523);
          grain = streak * 0.62 + fineLine * 0.38;
        } else {
          // Non-slip TPE elastomer pebble stipple
          const n1 = hash2D(x, y, 601);
          const n2 = valueNoise2D((x / size) * 48, (y / size) * 48, 48, 709);
          grain = n1 * 0.45 + n2 * 0.55;
        }
        const byteVal = Math.round((finish === 'brushed-metal' ? 0.80 + grain * 0.20 : 0.86 + grain * 0.14) * 255);
        const idx = (y * size + x) * 4;
        img.data[idx] = byteVal;
        img.data[idx + 1] = byteVal;
        img.data[idx + 2] = byteVal;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(finish === 'brushed-metal' ? 2 : 3, finish === 'brushed-metal' ? 2 : 3);
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(size = 128): THREE.CanvasTexture {
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, size * 0.04, half, half, half);
    grad.addColorStop(0.0, 'rgba(12, 14, 18, 0.52)');
    grad.addColorStop(0.42, 'rgba(12, 14, 18, 0.26)');
    grad.addColorStop(0.75, 'rgba(12, 14, 18, 0.07)');
    grad.addColorStop(1.0, 'rgba(12, 14, 18, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// PROCEDURAL GEOMETRY BUILDERS (Real 3D Thickness, Exact 10° Flare, CCW Outward)
// ============================================================================
interface PerimeterSample {
  x: number;
  z: number;
  nx: number;
  nz: number;
  s: number; // cumulative arc length from z = 0 start
}

/**
 * Returns outer halfW, halfD, cornerR at exact height y (10-degree outward flare).
 */
function wallProfileAtY(y: number): { hw: number; hd: number; r: number } {
  const delta = y * TAN_FLARE;
  return {
    hw: BASKET_DIMS.bottomHalfW + delta,
    hd: BASKET_DIMS.bottomHalfD + delta,
    r: BASKET_DIMS.bottomCornerR + delta * 0.22,
  };
}

/**
 * Samples half of a rounded-rectangle perimeter at y = 0 reference (then shifted by exact y flare).
 * half='back'  traces (+hw, 0) -> back-right -> back (-Z) -> back-left -> (-hw, 0)
 * half='front' traces (-hw, 0) -> front-left -> front (+Z) -> front-right -> (+hw, 0)
 * Both satisfy T x Up(+Y) = Outward Normal (+N)!
 */
function sampleHalfPerimeter(
  y: number,
  half: 'back' | 'front',
  drOffset = 0
): PerimeterSample[] {
  const { hw: baseHw, hd: baseHd, r: baseR } = wallProfileAtY(y);
  const hw = baseHw + drOffset;
  const hd = baseHd + drOffset;
  const r = Math.max(0.004, baseR + drOffset);

  const straightSide = Math.max(0.001, hd - r);
  const pts: Array<{ x: number; z: number; nx: number; nz: number }> = [];

  if (half === 'back') {
    // 1. Right flank: (+hw, 0) -> (+hw, -(hd - r))
    for (let i = 0; i <= STRAIGHT_SEGMENTS_SIDE; i++) {
      const t = i / STRAIGHT_SEGMENTS_SIDE;
      pts.push({ x: hw, z: -straightSide * t, nx: 1, nz: 0 });
    }
    // 2. Back-right corner: angle 0 -> pi/2
    for (let i = 1; i <= CORNER_SEGMENTS; i++) {
      const a = (i / CORNER_SEGMENTS) * (Math.PI / 2);
      const nx = Math.cos(a);
      const nz = -Math.sin(a);
      pts.push({ x: hw - r + nx * r, z: -(hd - r) + nz * r, nx, nz });
    }
    // 3. Back flat wall: +(hw - r) -> -(hw - r) at z = -hd
    for (let i = 1; i <= STRAIGHT_SEGMENTS_LONG; i++) {
      const t = i / STRAIGHT_SEGMENTS_LONG;
      const x = (hw - r) * (1 - 2 * t);
      pts.push({ x, z: -hd, nx: 0, nz: -1 });
    }
    // 4. Back-left corner: angle pi/2 -> pi
    for (let i = 1; i <= CORNER_SEGMENTS; i++) {
      const a = Math.PI / 2 + (i / CORNER_SEGMENTS) * (Math.PI / 2);
      const nx = Math.cos(a);
      const nz = -Math.sin(a);
      pts.push({ x: -(hw - r) + nx * r, z: -(hd - r) + nz * r, nx, nz });
    }
    // 5. Left flank: (-hw, -(hd - r)) -> (-hw, 0)
    for (let i = 1; i <= STRAIGHT_SEGMENTS_SIDE; i++) {
      const t = i / STRAIGHT_SEGMENTS_SIDE;
      pts.push({ x: -hw, z: -straightSide * (1 - t), nx: -1, nz: 0 });
    }
  } else {
    // 1. Left flank: (-hw, 0) -> (-hw, +(hd - r))
    for (let i = 0; i <= STRAIGHT_SEGMENTS_SIDE; i++) {
      const t = i / STRAIGHT_SEGMENTS_SIDE;
      pts.push({ x: -hw, z: straightSide * t, nx: -1, nz: 0 });
    }
    // 2. Front-left corner: angle pi -> 3pi/2 -> outward (-cos, +sin)
    for (let i = 1; i <= CORNER_SEGMENTS; i++) {
      const a = (i / CORNER_SEGMENTS) * (Math.PI / 2);
      const nx = -Math.cos(a);
      const nz = Math.sin(a);
      pts.push({ x: -(hw - r) + nx * r, z: hd - r + nz * r, nx, nz });
    }
    // 3. Front flat wall: -(hw - r) -> +(hw - r) at z = +hd
    for (let i = 1; i <= STRAIGHT_SEGMENTS_LONG; i++) {
      const t = i / STRAIGHT_SEGMENTS_LONG;
      const x = -(hw - r) * (1 - 2 * t);
      pts.push({ x, z: hd, nx: 0, nz: 1 });
    }
    // 4. Front-right corner
    for (let i = 1; i <= CORNER_SEGMENTS; i++) {
      const a = (i / CORNER_SEGMENTS) * (Math.PI / 2);
      const nx = Math.sin(a);
      const nz = Math.cos(a);
      pts.push({ x: hw - r + nx * r, z: hd - r + nz * r, nx, nz });
    }
    // 5. Right flank: (+hw, +(hd - r)) -> (+hw, 0)
    for (let i = 1; i <= STRAIGHT_SEGMENTS_SIDE; i++) {
      const t = i / STRAIGHT_SEGMENTS_SIDE;
      pts.push({ x: hw, z: straightSide * (1 - t), nx: 1, nz: 0 });
    }
  }

  let arc = 0;
  const result: PerimeterSample[] = [];
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) {
      arc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    }
    result.push({ ...pts[i], s: arc });
  }
  return result;
}

/**
 * Evaluates a point (x, y, z) on a half-perimeter at exact height y and radial offset dr.
 * Uses parametric corner interpolation matched to sample count index for crisp flared bands.
 */
function sampleHalfPointAtFraction(
  y: number,
  half: 'back' | 'front',
  drOffset: number,
  sFraction: number
): { x: number; z: number; nx: number; nz: number } {
  const { hw: baseHw, hd: baseHd, r: baseR } = wallProfileAtY(y);
  const hw = baseHw + drOffset;
  const hd = baseHd + drOffset;
  const r = Math.max(0.004, baseR + drOffset);

  const lSide = Math.max(0.001, hd - r);
  const lArc = (Math.PI / 2) * r;
  const lLong = Math.max(0.001, 2 * (hw - r));
  const total = lSide + lArc + lLong + lArc + lSide;
  const target = clamp01(sFraction) * total;

  let x = 0;
  let z = 0;
  let nx = 0;
  let nz = 0;

  if (target <= lSide) {
    const t = target / lSide;
    x = hw;
    z = -lSide * t;
    nx = 1;
    nz = 0;
  } else if (target <= lSide + lArc) {
    const a = ((target - lSide) / lArc) * (Math.PI / 2);
    nx = Math.cos(a);
    nz = -Math.sin(a);
    x = hw - r + nx * r;
    z = -(hd - r) + nz * r;
  } else if (target <= lSide + lArc + lLong) {
    const t = (target - lSide - lArc) / lLong;
    x = (hw - r) * (1 - 2 * t);
    z = -hd;
    nx = 0;
    nz = -1;
  } else if (target <= lSide + lArc + lLong + lArc) {
    const a = Math.PI / 2 + ((target - lSide - lArc - lLong) / lArc) * (Math.PI / 2);
    nx = Math.cos(a);
    nz = -Math.sin(a);
    x = -(hw - r) + nx * r;
    z = -(hd - r) + nz * r;
  } else {
    const t = Math.min(1, (target - lSide - lArc - lLong - lArc) / lSide);
    x = -hw;
    z = -lSide * (1 - t);
    nx = -1;
    nz = 0;
  }

  if (half === 'front') {
    return { x: -x, z: -z, nx: -nx, nz: -nz };
  }
  return { x, z, nx, nz };
}

interface ProfilePt {
  dr: number;
  y: number;
  smoothNext?: boolean;
}

/**
 * Lofts a closed 2D cross-section profile (ordered UP outer -> IN top -> DOWN inner -> OUT bottom)
 * along a flared half-perimeter arc segment [sFracStart..sFracEnd].
 * Emits crisp per-edge strips (smooth along curved rim edges, sharp creases along flat faces).
 */
function buildLoftedHalfBandGeometry(
  half: 'back' | 'front',
  profile: ProfilePt[],
  sFracStart = 0,
  sFracEnd = 1,
  arcSteps = 44
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const m = profile.length;
  const rows: Array<Array<{ x: number; y: number; z: number }>> = [];
  for (let i = 0; i <= arcSteps; i++) {
    const u = i / arcSteps;
    const sFrac = sFracStart + (sFracEnd - sFracStart) * u;
    const ring: Array<{ x: number; y: number; z: number }> = [];
    for (let j = 0; j < m; j++) {
      const p = profile[j];
      const pt = sampleHalfPointAtFraction(p.y, half, p.dr, sFrac);
      ring.push({ x: pt.x, y: p.y, z: pt.z });
    }
    rows.push(ring);
  }

  // Build side strips grouped by smoothness runs so rolled rims shade silky smooth
  const addQuad = (
    a: { x: number; y: number; z: number },
    b: { x: number; y: number; z: number },
    c: { x: number; y: number; z: number },
    d: { x: number; y: number; z: number },
    ua: number,
    ub: number,
    va: number,
    vb: number
  ) => {
    const base = positions.length / 3;
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
    uvs.push(ua, va, ub, va, ub, vb, ua, vb);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  let jStart = 0;
  while (jStart < m) {
    // Check if edge jStart is part of a smooth curved run
    if (profile[jStart].smoothNext) {
      const runVerts: number[] = [jStart];
      let cur = jStart;
      while (profile[cur].smoothNext && runVerts.length <= m) {
        cur = (cur + 1) % m;
        runVerts.push(cur);
        if (cur === 0) break;
      }

      const base = positions.length / 3;
      const stride = runVerts.length;
      for (let i = 0; i <= arcSteps; i++) {
        const u = (i / arcSteps) * 2.0;
        for (let k = 0; k < stride; k++) {
          const p = rows[i][runVerts[k]];
          positions.push(p.x, p.y, p.z);
          uvs.push(u, p.y * 4.0);
        }
      }
      for (let i = 0; i < arcSteps; i++) {
        for (let k = 0; k < stride - 1; k++) {
          const a = base + i * stride + k;
          const b = base + (i + 1) * stride + k;
          const c = base + (i + 1) * stride + k + 1;
          const d = base + i * stride + k + 1;
          indices.push(a, b, c, a, c, d);
        }
      }
      jStart += stride - 1;
      if (jStart === 0) break;
    } else {
      const jNext = (jStart + 1) % m;
      const base = positions.length / 3;
      for (let i = 0; i <= arcSteps; i++) {
        const u = (i / arcSteps) * 2.0;
        const p0 = rows[i][jStart];
        const p1 = rows[i][jNext];
        positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
        uvs.push(u, p0.y * 4.0, u, p1.y * 4.0);
      }
      for (let i = 0; i < arcSteps; i++) {
        const a = base + i * 2;
        const b = base + (i + 1) * 2;
        const c = base + (i + 1) * 2 + 1;
        const d = base + i * 2 + 1;
        indices.push(a, b, c, a, c, d);
      }
      jStart += 1;
    }
  }

  // Seal both end caps cleanly using centroid fan projected in cap plane
  const addCap = (rowIdx: number, reverse: boolean) => {
    const ring = rows[rowIdx];
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let j = 0; j < m; j++) {
      cx += ring[j].x;
      cy += ring[j].y;
      cz += ring[j].z;
    }
    cx /= m;
    cy /= m;
    cz /= m;

    const base = positions.length / 3;
    positions.push(cx, cy, cz);
    uvs.push(0.5, 0.5);
    for (let j = 0; j < m; j++) {
      positions.push(ring[j].x, ring[j].y, ring[j].z);
      uvs.push(ring[j].x * 4, ring[j].y * 4);
    }
    for (let j = 0; j < m; j++) {
      const a = base;
      const b = base + 1 + j;
      const c = base + 1 + ((j + 1) % m);
      if (reverse) {
        indices.push(a, c, b);
      } else {
        indices.push(a, b, c);
      }
    }
  };

  // Start cap outward normal is -T; ring ordering p0->p1 goes UP on outer wall so (p_j - c)x(p_{j+1}-c) aligns with -T.
  addCap(0, true);
  addCap(arcSteps, false);

  // Subtle unused reference helper check eliminated cleanly
  void addQuad;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Merges an array of indexed BufferGeometries (matching position/normal/uv attributes)
 * into a single lean draw call.
 */
function mergeIndexedGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;

  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;

  for (const g of geos) {
    const pos = g.attributes.position;
    let norm = g.attributes.normal;
    if (!norm) {
      g.computeVertexNormals();
      norm = g.attributes.normal;
    }
    const uv = g.attributes.uv;

    positions.set(pos.array as Float32Array, vOffset * 3);
    normals.set(norm.array as Float32Array, vOffset * 3);
    if (uv) {
      uvs.set(uv.array as Float32Array, vOffset * 2);
    }

    if (g.index) {
      const idxArr = g.index.array;
      for (let k = 0; k < idxArr.length; k++) {
        indices[iOffset + k] = idxArr[k] + vOffset;
      }
      iOffset += idxArr.length;
    } else {
      for (let k = 0; k < pos.count; k++) {
        indices[iOffset + k] = vOffset + k;
      }
      iOffset += pos.count;
    }
    vOffset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

/**
 * Generates one real 3D flared vertical lattice rib with draft taper (wider outside, slightly narrower inside).
 */
function buildVerticalRibGeometry(
  half: 'back' | 'front',
  sFraction: number,
  yBottom: number,
  yTop: number,
  outerHalfWidth = 0.0046,
  innerHalfWidth = 0.0038
): THREE.BufferGeometry {
  const t = BASKET_DIMS.wallThickness;
  const pBot = sampleHalfPointAtFraction(yBottom, half, 0, sFraction);
  const pTop = sampleHalfPointAtFraction(yTop, half, 0, sFraction);

  // Tangent perpendicular to horizontal outward normal: T = (nz, 0, -nx)
  const tx = pBot.nz;
  const tz = -pBot.nx;
  const nx = pBot.nx;
  const nz = pBot.nz;

  const makeCorners = (p: { x: number; z: number }, y: number) => [
    // 0: inner-start, 1: outer-start, 2: outer-end, 3: inner-end
    [p.x - nx * t - tx * innerHalfWidth, y, p.z - nz * t - tz * innerHalfWidth],
    [p.x - tx * outerHalfWidth, y, p.z - tz * outerHalfWidth],
    [p.x + tx * outerHalfWidth, y, p.z + tz * outerHalfWidth],
    [p.x - nx * t + tx * innerHalfWidth, y, p.z - nz * t + tz * innerHalfWidth],
  ];

  const b = makeCorners(pBot, yBottom);
  const u = makeCorners(pTop, yTop);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushFace = (c0: number[], c1: number[], c2: number[], c3: number[]) => {
    const base = positions.length / 3;
    positions.push(...c0, ...c1, ...c2, ...c3);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  // Outward CCW faces
  pushFace(b[1], b[2], u[2], u[1]); // Outer face
  pushFace(b[3], b[0], u[0], u[3]); // Inner face
  pushFace(b[0], b[1], u[1], u[0]); // Start side face
  pushFace(b[2], b[3], u[3], u[2]); // End side face
  pushFace(u[1], u[2], u[3], u[0]); // Top cap
  pushFace(b[0], b[3], b[2], b[1]); // Bottom cap

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates the rounded thick flanged top rim cross-section (rolled ergonomic outer lip).
 */
function buildRolledRimProfile(): ProfilePt[] {
  const t = BASKET_DIMS.wallThickness;
  const ov = BASKET_DIMS.rimOutwardOverhang;
  const y0 = RIM_NECK_BOTTOM_Y;
  const yNeck = BASKET_DIMS.wallTopY;
  const yTop = BASKET_DIMS.rimTopY;

  return [
    { dr: 0.0, y: y0 },
    { dr: ov * 0.85, y: yNeck - 0.001 },
    { dr: ov, y: yNeck + 0.003, smoothNext: true },
    { dr: ov * 0.98, y: yTop - 0.004, smoothNext: true },
    { dr: ov * 0.72, y: yTop - 0.0005, smoothNext: true },
    { dr: ov * 0.35, y: yTop, smoothNext: true },
    { dr: -t * 0.45, y: yTop, smoothNext: true },
    { dr: -t - BASKET_DIMS.rimInwardLip, y: yTop - 0.003, smoothNext: true },
    { dr: -t - BASKET_DIMS.rimInwardLip * 0.4, y: yNeck, smoothNext: false },
    { dr: -t, y: y0 },
  ];
}

/**
 * Builds an entire half-shell basket wall assembly (skirt + horizontal bands + vertical 3D ribs
 * + rolled top rim + side pilaster gussets) cleanly split at z = 0.
 */
function buildBasketHalfShellGeometry(half: 'back' | 'front'): THREE.BufferGeometry {
  const t = BASKET_DIMS.wallThickness;
  const parts: THREE.BufferGeometry[] = [];

  // 1. Solid lower skirt band (y = baseTopY - 0.002 .. skirtTopY) with subtle bottom chamfer
  const skirtProfile: ProfilePt[] = [
    { dr: -0.0015, y: BASKET_DIMS.baseTopY - 0.003 },
    { dr: 0.0, y: BASKET_DIMS.baseTopY + 0.003 },
    { dr: 0.0008, y: BASKET_DIMS.skirtTopY - 0.002 },
    { dr: 0.0, y: BASKET_DIMS.skirtTopY },
    { dr: -t, y: BASKET_DIMS.skirtTopY },
    { dr: -t, y: BASKET_DIMS.baseTopY - 0.003 },
  ];
  parts.push(buildLoftedHalfBandGeometry(half, skirtProfile, 0, 1, 56));

  // 2. Three structural horizontal lattice bands with subtle bevels
  for (const [yBot, yTop] of HORIZONTAL_RIB_BANDS) {
    const bandProfile: ProfilePt[] = [
      { dr: -0.0006, y: yBot },
      { dr: 0.0006, y: yBot + 0.0015 },
      { dr: 0.0006, y: yTop - 0.0015 },
      { dr: -0.0006, y: yTop },
      { dr: -t, y: yTop },
      { dr: -t, y: yBot },
    ];
    parts.push(buildLoftedHalfBandGeometry(half, bandProfile, 0, 1, 52));
  }

  // 3. Thick rolled ergonomic top rim
  parts.push(buildLoftedHalfBandGeometry(half, buildRolledRimProfile(), 0, 1, 64));

  // 4. Side vertical pilaster columns at left/right flanks supporting the handle bosses (hides split seam!)
  const { hd: topHd, r: topR } = wallProfileAtY(BASKET_DIMS.wallTopY);
  const { hw: topHw } = wallProfileAtY(BASKET_DIMS.wallTopY);
  const totalHalfArc =
    (topHd - topR) * 2 + Math.PI * topR + 2 * (topHw - topR);
  const pilasterFrac = BASKET_DIMS.sidePilasterHalfZ / totalHalfArc;

  const pilasterProfile: ProfilePt[] = [
    { dr: 0.0, y: BASKET_DIMS.skirtTopY - 0.002 },
    { dr: 0.0024, y: BASKET_DIMS.skirtTopY + 0.004 },
    { dr: 0.0032, y: RIM_NECK_BOTTOM_Y + 0.002 },
    { dr: -t, y: RIM_NECK_BOTTOM_Y + 0.002 },
    { dr: -t, y: BASKET_DIMS.skirtTopY - 0.002 },
  ];
  parts.push(buildLoftedHalfBandGeometry(half, pilasterProfile, 0, pilasterFrac, 3));
  parts.push(buildLoftedHalfBandGeometry(half, pilasterProfile, 1 - pilasterFrac, 1, 3));

  // 5. Real 3D flared vertical lattice ribs evenly spaced around the half-perimeter
  const ribCount = 16;
  for (let i = 1; i < ribCount; i++) {
    const f = i / ribCount;
    // Skip right inside the structural side pilaster flanks
    if (f < pilasterFrac + 0.024 || f > 1 - (pilasterFrac + 0.024)) continue;

    // Slightly wider reinforcement pillars near the curved corners
    const nearCorner = Math.abs(f - 0.22) < 0.04 || Math.abs(f - 0.78) < 0.04;
    parts.push(
      buildVerticalRibGeometry(
        half,
        f,
        BASKET_DIMS.skirtTopY - 0.002,
        RIM_NECK_BOTTOM_Y + 0.002,
        nearCorner ? 0.0060 : 0.0046,
        nearCorner ? 0.0050 : 0.0038
      )
    );
  }

  return mergeIndexedGeometries(parts);
}

/**
 * Helper: Rounded rectangle THREE.Shape in XY plane centered at (0, 0).
 */
function createRoundedRectShape(hw: number, hd: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const cr = Math.min(r, hw * 0.9, hd * 0.9);
  shape.moveTo(-hw + cr, -hd);
  shape.lineTo(hw - cr, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + cr);
  shape.lineTo(hw, hd - cr);
  shape.quadraticCurveTo(hw, hd, hw - cr, hd);
  shape.lineTo(-hw + cr, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - cr);
  shape.lineTo(-hw, -hd + cr);
  shape.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);
  return shape;
}

/**
 * Builds the complete solid basket floor with underside waffle reinforcement ribs,
 * subtle inner drainage/stiffening ribs, and 4 grounded feet pads (min.y === 0.0).
 */
function buildBasketBaseGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const { hw, hd, r } = wallProfileAtY(BASKET_DIMS.baseTopY);

  // Main bottom slab
  const slabShape = createRoundedRectShape(hw - 0.0005, hd - 0.0005, r - 0.0005);
  const slabGeo = new THREE.ExtrudeGeometry(slabShape, {
    depth: BASKET_DIMS.baseTopY - BASKET_DIMS.baseBottomY,
    bevelEnabled: true,
    bevelThickness: 0.0018,
    bevelSize: 0.0015,
    bevelSegments: 2,
    curveSegments: CORNER_SEGMENTS,
  });
  slabGeo.rotateX(-Math.PI / 2);
  slabGeo.translate(0, BASKET_DIMS.baseBottomY, 0);
  parts.push(slabGeo);

  // Inner floor low-profile stiffening ribs (top exactly at innerFloorRibTopY = 0.018)
  const ribH = BASKET_DIMS.innerFloorRibTopY - BASKET_DIMS.baseTopY;
  const xRibCount = 5;
  for (let i = 0; i < xRibCount; i++) {
    const zPos = ((i / (xRibCount - 1)) * 2 - 1) * (hd - 0.026);
    const rib = new THREE.BoxGeometry((hw - 0.028) * 2, ribH + 0.001, 0.006);
    rib.translate(0, BASKET_DIMS.baseTopY + ribH / 2 - 0.0005, zPos);
    parts.push(rib);
  }
  const zRibCount = 3;
  for (let i = 0; i < zRibCount; i++) {
    const xPos = ((i / (zRibCount - 1)) * 2 - 1) * (hw - 0.065);
    const rib = new THREE.BoxGeometry(0.006, ribH + 0.001, (hd - 0.024) * 2);
    rib.translate(xPos, BASKET_DIMS.baseTopY + ribH / 2 - 0.0005, 0);
    parts.push(rib);
  }

  // Underside waffle reinforcement ribs (y = 0.002 .. 0.006)
  const underH = 0.004;
  for (let i = 0; i < 4; i++) {
    const zPos = ((i / 3) * 2 - 1) * (hd - 0.032);
    const rib = new THREE.BoxGeometry((hw - 0.036) * 2, underH, 0.007);
    rib.translate(0, BASKET_DIMS.baseBottomY - underH / 2, zPos);
    parts.push(rib);
  }
  for (let i = 0; i < 5; i++) {
    const xPos = ((i / 4) * 2 - 1) * (hw - 0.046);
    const rib = new THREE.BoxGeometry(0.007, underH, (hd - 0.030) * 2);
    rib.translate(xPos, BASKET_DIMS.baseBottomY - underH / 2, 0);
    parts.push(rib);
  }

  // 4 grounded corner wear-feet pads (bottom EXACTLY at y = 0.000)
  const footH = BASKET_DIMS.footHeight;
  const footX = hw - 0.042;
  const footZ = hd - 0.034;
  const footOffsets: Array<[number, number]> = [
    [-footX, -footZ],
    [footX, -footZ],
    [-footX, footZ],
    [footX, footZ],
  ];
  for (const [fx, fz] of footOffsets) {
    const pad = new THREE.BoxGeometry(0.036, footH + 0.002, 0.022);
    pad.translate(fx, footH / 2, fz);
    // Shift up slightly so min.y is strictly 0.000
    pad.translate(0, 0.001, 0);
    parts.push(pad);
  }

  // Ensure exact bottom grounding without floating/sinking
  const merged = mergeIndexedGeometries(parts);
  merged.computeBoundingBox();
  if (merged.boundingBox && Math.abs(merged.boundingBox.min.y) > 1e-5) {
    merged.translate(0, -merged.boundingBox.min.y, 0);
  }
  return merged;
}

/**
 * Builds handle mounting flange boss on left/right rim outer face for one half-assembly.
 */
function buildHandleMountBossGeometry(half: 'back' | 'front'): THREE.BufferGeometry {
  const zSign = half === 'back' ? -1 : 1;
  const zCenter = zSign * BASKET_DIMS.handlePivotZOffset;
  const parts: THREE.BufferGeometry[] = [];

  for (const xSign of [-1, 1]) {
    // Structural bridge block from pilaster wall out to pivot pin
    const bridge = new THREE.BoxGeometry(0.024, 0.022, 0.024);
    bridge.translate(xSign * (BASKET_DIMS.topHalfW + 0.004), BASKET_DIMS.handlePivotY - 0.001, zCenter);
    parts.push(bridge);

    // Cylindrical bearing collar facing outward
    const collar = new THREE.CylinderGeometry(0.0115, 0.0115, 0.014, 20);
    collar.rotateZ(Math.PI / 2);
    collar.translate(xSign * (BASKET_DIMS.handlePivotX - 0.004), BASKET_DIMS.handlePivotY, zCenter);
    parts.push(collar);
  }

  return mergeIndexedGeometries(parts);
}

/**
 * Builds one tubular U-shaped handle arm curve in local pivot space.
 * Pivot sits at (0, 0, 0); +Y extends toward grip bar (matches vertical carry at rotation.x = 0).
 * Clears outer rim lip & rounded corner cleanly when folded flat at +/-foldedAngleRad!
 */
function buildHandleArmGeometry(): THREE.BufferGeometry {
  const px = BASKET_DIMS.handlePivotX;
  const ax = BASKET_DIMS.handleArmOuterX;
  const len = BASKET_DIMS.handleArmLength;

  const curvePts = [
    new THREE.Vector3(-px, 0, 0),
    new THREE.Vector3(-ax, 0.016, 0),
    new THREE.Vector3(-ax, 0.104, 0),
    new THREE.Vector3(-ax + 0.016, 0.146, 0),
    new THREE.Vector3(-ax + 0.056, len, 0),
    new THREE.Vector3(0, len + 0.002, 0),
    new THREE.Vector3(ax - 0.056, len, 0),
    new THREE.Vector3(ax - 0.016, 0.146, 0),
    new THREE.Vector3(ax, 0.104, 0),
    new THREE.Vector3(ax, 0.016, 0),
    new THREE.Vector3(px, 0, 0),
  ];

  const curve = new THREE.CatmullRomCurve3(curvePts, false, 'centripetal', 0.35);
  return new THREE.TubeGeometry(curve, 68, BASKET_DIMS.handleArmTubeR, 14, false);
}

/**
 * Builds contoured ergonomic grip sleeve + beveled end collars centered at top of handle.
 */
function buildHandleGripSleeveGeometry(): THREE.BufferGeometry {
  const len = BASKET_DIMS.handleArmLength + 0.002;
  const halfLen = BASKET_DIMS.handleGripHalfLen;
  const r = BASKET_DIMS.handleGripR;
  const parts: THREE.BufferGeometry[] = [];

  // Slightly oval ergonomic main grip barrel
  const sleeve = new THREE.CylinderGeometry(r, r, halfLen * 2, 24, 1);
  sleeve.rotateZ(Math.PI / 2);
  sleeve.scale(1, 0.88, 1.08);
  sleeve.translate(0, len, 0);
  parts.push(sleeve);

  // End collar rings for machined/molded retail realism
  for (const s of [-1, 1]) {
    const collar = new THREE.CylinderGeometry(r * 1.12, r * 0.92, 0.010, 20);
    collar.rotateZ(s * (Math.PI / 2));
    collar.scale(1, 0.9, 1.06);
    collar.translate(s * (halfLen + 0.004), len, 0);
    parts.push(collar);
  }

  return mergeIndexedGeometries(parts);
}

/**
 * Builds dark pivot hardware end-caps on left/right handle hinges.
 */
function buildHandlePivotCapsGeometry(): THREE.BufferGeometry {
  const px = BASKET_DIMS.handlePivotX;
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const cap = new THREE.CylinderGeometry(0.0076, 0.0076, 0.009, 16);
    cap.rotateZ(Math.PI / 2);
    cap.translate(s * (px + 0.003), 0, 0);
    parts.push(cap);
  }
  return mergeIndexedGeometries(parts);
}

// ============================================================================
// PRODUCT IMAGE CUTOUT + CONTACT SHADOW CHILD COMPONENT
// ============================================================================
interface ProductCutoutPlaneProps {
  item: ProductImageItem;
  contactShadowTex: THREE.CanvasTexture;
  castShadow: boolean;
  receiveShadow: boolean;
}

const ProductCutoutPlane: React.FC<ProductCutoutPlaneProps> = ({
  item,
  contactShadowTex,
  castShadow,
  receiveShadow,
}) => {
  const [loaded, setLoaded] = useState<{ tex: THREE.Texture; aspect: number } | null>(null);

  useEffect(() => {
    let active = true;
    const loader = new THREE.TextureLoader();
    let ownTex: THREE.Texture | null = null;

    loader.load(
      item.url,
      (tex) => {
        if (!active) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        ownTex = tex;
        const img = tex.image as { width?: number; height?: number } | undefined;
        const aspect =
          img && img.width && img.height && img.height > 0 ? img.width / img.height : 1.0;
        setLoaded({ tex, aspect });
      },
      undefined,
      () => {
        if (active) setLoaded(null);
      }
    );

    return () => {
      active = false;
      if (ownTex) {
        ownTex.dispose();
      }
    };
  }, [item.url]);

  const scale = item.scale ?? 1.0;
  const baseHeight = 0.22 * scale;
  const width = baseHeight * (loaded?.aspect ?? 1.0);
  const pos = item.position ?? [0, 0, 0];
  const rotY = item.rotationY ?? 0;

  if (!loaded) return null;

  return (
    <group position={pos} rotation={[0, rotY, 0]} name="Basket_ProductImage">
      {/* Grounded contact shadow disc right on the basket inner floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0012, 0]} renderOrder={1}>
        <planeGeometry args={[Math.max(0.08, width * 0.92), Math.max(0.06, width * 0.42)]} />
        <meshBasicMaterial
          map={contactShadowTex}
          transparent
          depthWrite={false}
          opacity={0.78}
        />
      </mesh>

      {/* Product cutout resting vertically at y = 0 inside Basket_ProductSlot */}
      <mesh
        position={[0, baseHeight / 2 + 0.001, 0]}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
      >
        <planeGeometry args={[width, baseHeight]} />
        <meshStandardMaterial
          map={loaded.tex}
          transparent
          alphaTest={0.06}
          roughness={0.65}
          metalness={0.0}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================
export const ShoppingBasket3DStage: React.FC<ShoppingBasket3DStageProps> = ({
  basketColor = '#c8332b',
  accentColor = '#2d323b',
  handleFinish = 'tpe-matte',
  progress = 0.85,
  handleOpenProgress,
  rotateXDeg = 20,
  enableIdleMotion = false,
  pbr,
  materialOverride,
  productImages,
  children,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  castShadow = true,
  receiveShadow = true,
  name = 'ShoppingBasket3DStage',
}) => {
  const heroTiltRef = useRef<THREE.Group>(null);
  const backHandleRef = useRef<THREE.Group>(null);
  const frontHandleRef = useRef<THREE.Group>(null);
  const elapsedRef = useRef(0);

  // Build reusable static 3D geometries once & cleanly dispose on unmount
  const geometries = useMemo(() => {
    return {
      base: buildBasketBaseGeometry(),
      backShell: buildBasketHalfShellGeometry('back'),
      frontShell: buildBasketHalfShellGeometry('front'),
      backBoss: buildHandleMountBossGeometry('back'),
      frontBoss: buildHandleMountBossGeometry('front'),
      handleArm: buildHandleArmGeometry(),
      handleGrip: buildHandleGripSleeveGeometry(),
      handleCaps: buildHandlePivotCapsGeometry(),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [geometries]);

  // Procedural deterministic textures (owned and disposed cleanly by this component)
  const ppTextures = useMemo(() => createMicroStippleTextures(256), []);
  useEffect(() => {
    return () => {
      ppTextures.roughnessMap.dispose();
      ppTextures.bumpMap.dispose();
    };
  }, [ppTextures]);

  const handleRoughnessTex = useMemo(
    () => createHandleRoughnessTexture(handleFinish, 256),
    [handleFinish]
  );
  useEffect(() => {
    return () => {
      handleRoughnessTex.dispose();
    };
  }, [handleRoughnessTex]);

  const contactShadowTex = useMemo(() => createContactShadowTexture(128), []);
  useEffect(() => {
    return () => {
      contactShadowTex.dispose();
    };
  }, [contactShadowTex]);

  // Albedo-clamped colors
  const safeBasketColor = useMemo(() => clampAlbedoColor(basketColor), [basketColor]);
  const safeAccentColor = useMemo(() => clampAlbedoColor(accentColor), [accentColor]);
  const safeHardwareColor = useMemo(() => clampAlbedoColor('#23272e'), []);

  // Industrial semi-matte PP body material (supports pbr 6-slot overrides)
  const internalBodyMaterial = useMemo(() => {
    const useExternalRough = Boolean(pbr?.roughnessMap);
    const mat = new THREE.MeshPhysicalMaterial({
      color: safeBasketColor,
      metalness: pbr?.metalnessMap ? 1.0 : 0.0,
      roughness: useExternalRough ? 1.0 : 0.46,
      clearcoat: 0.14,
      clearcoatRoughness: 0.48,
      map: pbr?.map ?? null,
      normalMap: pbr?.normalMap ?? null,
      roughnessMap: pbr?.roughnessMap ?? ppTextures.roughnessMap,
      metalnessMap: pbr?.metalnessMap ?? null,
      aoMap: pbr?.aoMap ?? null,
      emissiveMap: pbr?.emissiveMap ?? null,
      bumpMap: pbr?.normalMap ? null : ppTextures.bumpMap,
      bumpScale: pbr?.normalMap ? 0.0 : 0.00038,
    });
    if (mat.roughnessMap) {
      mat.roughnessMap.colorSpace = THREE.NoColorSpace;
    }
    if (mat.metalnessMap) {
      mat.metalnessMap.colorSpace = THREE.NoColorSpace;
    }
    if (mat.normalMap) {
      mat.normalMap.colorSpace = THREE.NoColorSpace;
    }
    return mat;
  }, [safeBasketColor, pbr, ppTextures]);

  useEffect(() => {
    return () => {
      internalBodyMaterial.dispose();
    };
  }, [internalBodyMaterial]);

  // Dual handle structural arm & grip sleeve materials
  const handleMaterials = useMemo(() => {
    const isBrushed = handleFinish === 'brushed-metal';

    const gripMat = new THREE.MeshStandardMaterial({
      color: safeAccentColor,
      roughness: 0.62,
      metalness: isBrushed ? 0.85 : 0.25,
      roughnessMap: handleRoughnessTex,
    });

    const armMat = new THREE.MeshStandardMaterial({
      color: isBrushed ? clampAlbedoColor('#9ba3ad') : safeAccentColor,
      roughness: isBrushed ? 0.34 : 0.56,
      metalness: isBrushed ? 0.88 : 0.28,
      roughnessMap: handleRoughnessTex,
    });

    const hardwareMat = new THREE.MeshStandardMaterial({
      color: safeHardwareColor,
      roughness: 0.42,
      metalness: 0.72,
    });

    return { gripMat, armMat, hardwareMat };
  }, [handleFinish, safeAccentColor, safeHardwareColor, handleRoughnessTex]);

  useEffect(() => {
    return () => {
      handleMaterials.gripMat.dispose();
      handleMaterials.armMat.dispose();
      handleMaterials.hardwareMat.dispose();
    };
  }, [handleMaterials]);

  const activeBodyMaterial = materialOverride ?? internalBodyMaterial;

  // Compute deterministic target angles from progress / handleOpenProgress
  const p = clamp01(progress);
  const resolvedHandleOpen = clamp01(
    handleOpenProgress !== undefined ? handleOpenProgress : smoothstep01(0.0, 0.82, p)
  );
  const peakTiltRad = THREE.MathUtils.degToRad(rotateXDeg);

  // Subtle organic oscillation curve peaking cleanly at progress = 1 -> exact rotateXDeg
  const baseTiltRad =
    peakTiltRad * (Math.sin(p * Math.PI * 0.5) + 0.08 * Math.sin(p * Math.PI * 2));

  // Back handle swings from folded backward (-foldedAngleRad) to slight rear rake (-openRakeRad)
  const backHandleAngle = THREE.MathUtils.lerp(
    -BASKET_DIMS.foldedAngleRad,
    -BASKET_DIMS.openRakeRad,
    resolvedHandleOpen
  );
  // Front handle swings from folded forward (+foldedAngleRad) to slight front rake (+openRakeRad)
  const frontHandleAngle = THREE.MathUtils.lerp(
    BASKET_DIMS.foldedAngleRad,
    BASKET_DIMS.openRakeRad,
    resolvedHandleOpen
  );

  // Optional subtle delta-accumulated breathing motion (zero THREE.Clock!)
  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;

    if (heroTiltRef.current) {
      const swayX = enableIdleMotion ? Math.sin(elapsedRef.current * 1.15) * 0.032 : 0;
      const swayZ = enableIdleMotion ? Math.sin(elapsedRef.current * 0.72) * 0.018 : 0;
      heroTiltRef.current.rotation.x = baseTiltRad + swayX;
      heroTiltRef.current.rotation.z = swayZ;
    }
    if (backHandleRef.current) {
      const hBob = enableIdleMotion ? Math.sin(elapsedRef.current * 1.15 - 0.3) * 0.02 : 0;
      backHandleRef.current.rotation.x = backHandleAngle + hBob;
    }
    if (frontHandleRef.current) {
      const hBob = enableIdleMotion ? Math.sin(elapsedRef.current * 1.15 - 0.3) * 0.02 : 0;
      frontHandleRef.current.rotation.x = frontHandleAngle - hBob;
    }
  });

  // Shift pivot to basket mid-height slightly during tilt so base stays visually anchored
  const tiltPivotY = 0.08;

  return (
    <group name={name} position={position} rotation={rotation} scale={scale}>
      <group position={[0, tiltPivotY, 0]} ref={heroTiltRef} rotation={[baseTiltRad, 0, 0]}>
        <group position={[0, -tiltPivotY, 0]}>
          {/* ================================================================ */}
          {/* LAYER 1: BACK ASSEMBLY (Floor + Ribs + Rear Lattice + Back Handle) */}
          {/* ================================================================ */}
          <group name="Basket_BackAssembly">
            <mesh
              name="Basket_FloorBase"
              geometry={geometries.base}
              material={activeBodyMaterial}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            />
            <mesh
              name="Basket_BackWallLattice"
              geometry={geometries.backShell}
              material={activeBodyMaterial}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            />
            <mesh
              name="Basket_BackHandleBoss"
              geometry={geometries.backBoss}
              material={activeBodyMaterial}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            />

            {/* Back Dual Handle (folds backward / lifts open via handleOpenProgress) */}
            <group
              name="Basket_HandleBack"
              ref={backHandleRef}
              position={[0, BASKET_DIMS.handlePivotY, -BASKET_DIMS.handlePivotZOffset]}
              rotation={[backHandleAngle, 0, 0]}
            >
              <mesh
                geometry={geometries.handleArm}
                material={handleMaterials.armMat}
                castShadow={castShadow}
                receiveShadow={receiveShadow}
              />
              <mesh
                geometry={geometries.handleGrip}
                material={handleMaterials.gripMat}
                castShadow={castShadow}
                receiveShadow={receiveShadow}
              />
              <mesh
                geometry={geometries.handleCaps}
                material={handleMaterials.hardwareMat}
                castShadow={castShadow}
              />
            </group>
          </group>

          {/* ================================================================ */}
          {/* LAYER 2: PRODUCT SLOT ANCHOR (Sandwiched Behind Front 3D Lattice) */}
          {/* ================================================================ */}
          <group
            name="Basket_ProductSlot"
            position={[0, BASKET_DIMS.innerFloorRibTopY, 0]}
          >
            {productImages?.map((item, idx) => (
              <ProductCutoutPlane
                key={`${item.url}-${idx}`}
                item={item}
                contactShadowTex={contactShadowTex}
                castShadow={castShadow}
                receiveShadow={receiveShadow}
              />
            ))}
            {children}
          </group>

          {/* ================================================================ */}
          {/* LAYER 3: FRONT ASSEMBLY (3D Front Lattice + Rolled Rim + Handle) */}
          {/* ================================================================ */}
          <group name="Basket_FrontAssembly">
            <mesh
              name="Basket_FrontWallLattice"
              geometry={geometries.frontShell}
              material={activeBodyMaterial}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            />
            <mesh
              name="Basket_FrontHandleBoss"
              geometry={geometries.frontBoss}
              material={activeBodyMaterial}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            />

            {/* Front Dual Handle */}
            <group
              name="Basket_HandleFront"
              ref={frontHandleRef}
              position={[0, BASKET_DIMS.handlePivotY, BASKET_DIMS.handlePivotZOffset]}
              rotation={[frontHandleAngle, 0, 0]}
            >
              <mesh
                geometry={geometries.handleArm}
                material={handleMaterials.armMat}
                castShadow={castShadow}
                receiveShadow={receiveShadow}
              />
              <mesh
                geometry={geometries.handleGrip}
                material={handleMaterials.gripMat}
                castShadow={castShadow}
                receiveShadow={receiveShadow}
              />
              <mesh
                geometry={geometries.handleCaps}
                material={handleMaterials.hardwareMat}
                castShadow={castShadow}
              />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};

export default ShoppingBasket3DStage;