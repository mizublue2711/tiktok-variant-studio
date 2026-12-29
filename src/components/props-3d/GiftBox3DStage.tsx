import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/* ========================================================================== */
/* PUBLIC TYPES & INTERFACES                                                  */
/* ========================================================================== */

export interface GiftBoxProductImage {
  url: string;
  position?: [number, number, number];
  scale?: number;
  rotationY?: number;
}

export interface Pbr6Slot {
  map?: THREE.Texture;
  normalMap?: THREE.Texture;
  roughnessMap?: THREE.Texture;
  metalnessMap?: THREE.Texture;
  aoMap?: THREE.Texture;
  emissiveMap?: THREE.Texture;
}

export interface GiftBox3DStageProps {
  /** Normalized master timeline progress [0..1]. Lid opens [0.0..0.45], product rises [0.35..1.0]. */
  progress?: number;
  /** Optional direct override for lid opening ratio [0..1] (0 = closed, 1 = 105° open). */
  lidOpenProgress?: number;
  /** Base paper color of the box body and lid (clamped automatically for PBR safety). */
  boxColor?: string;
  /** Inner velvet/kraft liner color visible inside cavity and under lid. */
  linerColor?: string;
  /** Satin ribbon and sculpted bow color. */
  ribbonColor?: string;
  /** Outer width of the gift box (X axis). */
  boxWidth?: number;
  /** Outer height of the gift box base (Y axis, bottom sits at y = 0). */
  boxHeight?: number;
  /** Outer depth of the gift box (Z axis). */
  boxDepth?: number;
  /** Physical wall thickness for beveled panels. */
  wallThickness?: number;
  /** Height of the lid side/front skirts hanging over the base rim. */
  lidSkirtHeight?: number;
  /** Width of the satin ribbon straps. */
  ribbonWidth?: number;
  /** Maximum rise height of products inside the slot when progress reaches 1.0. */
  productRiseHeight?: number;
  /** Cutout 2D product images placed inside the box cavity with grounded contact shadows. */
  productImages?: GiftBoxProductImage[];
  /** Custom 3D children mounted at the product slot anchor inside the box. */
  children?: React.ReactNode;
  /** Opacity for the front assembly cutaway [0..1] (default 1.0). */
  frontCutawayOpacity?: number;
  /** Z-axis forward offset to explode the front assembly for inspection/presentation. */
  explodeFrontZ?: number;
  /** Optional image URL printed on the inner surface of the hinged lid (rotates with lid). */
  lidInnerLogoUrl?: string;
  /** Width ratio of inner lid logo relative to the inner lid liner width (default 0.68). */
  lidInnerLogoWidthRatio?: number;
  /** Optional external 6-slot PBR texture pack applied to the paper box surfaces. */
  pbr?: Pbr6Slot;
  /** Optional material override applied across structural box, lid, and ribbon meshes. */
  materialOverride?: THREE.Material;
  /** World transform helpers for the root stage group. */
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  /** Optional group name override. */
  name?: string;
}

interface LoadedProductAsset {
  texture: THREE.Texture;
  aspect: number;
}

/* ========================================================================== */
/* CONSTANTS & DETERMINISTIC HELPERS                                          */
/* ========================================================================== */

const FIXED_PAPER_SEED = 20260401;
const FIXED_SATIN_SEED = 20260409;
const MAX_LID_OPEN_RAD = (105 * Math.PI) / 180;
const SOFT_WHITE_HEX = "#e6e9ed";
const FLOOR_THICKNESS = 0.05;
const LINER_THICKNESS = 0.025;
const LID_TOP_THICKNESS = 0.045;
const RIBBON_THICKNESS = 0.009;
const PAPER_REPEAT_X = 4;
const PAPER_REPEAT_Y = 4;

/** Clamp numeric value to [min, max]. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Map value t linearly from [inMin, inMax] to clamped [0, 1]. */
function smoothWindow(t: number, inMin: number, inMax: number): number {
  if (inMax <= inMin) return t >= inMax ? 1 : 0;
  const x = clamp((t - inMin) / (inMax - inMin), 0, 1);
  return x * x * (3 - 2 * x);
}

/** Smooth cubic ease-out curve for natural physical motion. */
function easeOutCubic(x: number): number {
  const c = clamp(x, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

/** Deterministic Mulberry32 PRNG (Zero Math.random). */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * PBR Albedo Safety Clamp:
 * Ensures surface reflectance stays below 85% luminance.
 * Pure white (#ffffff) and near-white neutral tones smoothly interpolate to #e6e9ed.
 */
function clampPbrAlbedo(input: string, maxLuminance = 0.85): THREE.Color {
  const color = new THREE.Color(input);
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl);

  const srgbR = Math.pow(clamp(color.r, 0, 1), 1 / 2.2);
  const srgbG = Math.pow(clamp(color.g, 0, 1), 1 / 2.2);
  const srgbB = Math.pow(clamp(color.b, 0, 1), 1 / 2.2);
  const perceivedLuma = 0.2126 * srgbR + 0.7152 * srgbG + 0.0722 * srgbB;

  if (perceivedLuma > maxLuminance) {
    if (hsl.s < 0.08) {
      const blend = clamp((perceivedLuma - maxLuminance) / (1 - maxLuminance), 0, 1);
      const softWhite = new THREE.Color(SOFT_WHITE_HEX);
      color.lerp(softWhite, blend);
    } else {
      const scale = Math.pow(maxLuminance / Math.max(perceivedLuma, 0.001), 2.2);
      color.multiplyScalar(clamp(scale, 0.15, 0.92));
    }
  }

  return color;
}

/** Derives a brighter sheen tint (~20% brighter) for silk/satin anisotropy. */
function deriveSheenColor(base: THREE.Color, boost = 0.2): THREE.Color {
  const result = base.clone();
  const hsl = { h: 0, s: 0, l: 0 };
  result.getHSL(hsl);
  result.setHSL(hsl.h, clamp(hsl.s * 0.85, 0, 1), clamp(hsl.l + boost, 0, 0.96));
  return result;
}

/* ========================================================================== */
/* PROCEDURAL DATA TEXTURES (DETERMINISTIC, ZERO <CANVAS>, ZERO RANDOM)       */
/* ========================================================================== */

/**
 * Generates paired 128x128 uncoated fine art paper bump and roughness DataTextures.
 * ColorSpace is strictly NoColorSpace for non-albedo micro-surface channels.
 */
function createPaperGrainTextures(): {
  bumpMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
} {
  const size = 128;
  const pixelCount = size * size;
  const heightField = new Float32Array(pixelCount);
  const rng = createSeededRandom(FIXED_PAPER_SEED);

  // Layer 1: isotropic fine mineral grain
  for (let i = 0; i < pixelCount; i++) {
    heightField[i] = rng() * 0.58;
  }

  // Layer 2: subtle cotton fibers horizontally and vertically (tileable)
  const fiberCount = 420;
  for (let f = 0; f < fiberCount; f++) {
    const startX = Math.floor(rng() * size);
    const startY = Math.floor(rng() * size);
    const len = 4 + Math.floor(rng() * 14);
    const horizontal = rng() > 0.45;
    const strength = (rng() - 0.38) * 0.24;

    for (let k = 0; k < len; k++) {
      const px = horizontal ? (startX + k) % size : startX;
      const py = horizontal ? startY : (startY + k) % size;
      const idx = py * size + px;
      heightField[idx] = clamp(heightField[idx] + strength, 0, 1);
    }
  }

  // Layer 3: light box blur for smooth tactile tooth without digital aliasing
  const smoothed = new Float32Array(pixelCount);
  for (let y = 0; y < size; y++) {
    const yUp = (y - 1 + size) % size;
    const yDn = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xLt = (x - 1 + size) % size;
      const xRt = (x + 1) % size;
      const center = heightField[y * size + x] * 0.44;
      const cross =
        (heightField[y * size + xLt] +
          heightField[y * size + xRt] +
          heightField[yUp * size + x] +
          heightField[yDn * size + x]) *
        0.14;
      smoothed[y * size + x] = clamp(center + cross, 0, 1);
    }
  }

  const bumpData = new Uint8Array(pixelCount * 4);
  const roughData = new Uint8Array(pixelCount * 4);

  for (let i = 0; i < pixelCount; i++) {
    const h = smoothed[i];
    const bumpByte = Math.round(h * 255);
    // Modulate roughness tightly around 0.90..1.00 so material.roughness=0.84 stays authentically matte.
    const roughByte = Math.round((0.9 + (1 - h) * 0.1) * 255);

    const o = i * 4;
    bumpData[o] = bumpByte;
    bumpData[o + 1] = bumpByte;
    bumpData[o + 2] = bumpByte;
    bumpData[o + 3] = 255;

    roughData[o] = roughByte;
    roughData[o + 1] = roughByte;
    roughData[o + 2] = roughByte;
    roughData[o + 3] = 255;
  }

  const bumpMap = new THREE.DataTexture(bumpData, size, size, THREE.RGBAFormat);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(PAPER_REPEAT_X, PAPER_REPEAT_Y);
  bumpMap.generateMipmaps = true;
  bumpMap.minFilter = THREE.LinearMipmapLinearFilter;
  bumpMap.magFilter = THREE.LinearFilter;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(PAPER_REPEAT_X, PAPER_REPEAT_Y);
  roughnessMap.generateMipmaps = true;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.needsUpdate = true;

  return { bumpMap, roughnessMap };
}

/** Generates subtle 128x128 directional silk weave micro-bump for satin ribbons. */
function createSatinWeaveBumpTexture(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const rng = createSeededRandom(FIXED_SATIN_SEED);

  for (let y = 0; y < size; y++) {
    const warp = Math.sin((y / size) * Math.PI * 64) * 0.5 + 0.5;
    for (let x = 0; x < size; x++) {
      const weft = Math.sin((x / size) * Math.PI * 16 + (y % 4) * 0.4) * 0.5 + 0.5;
      const micro = rng() * 0.08;
      const val = Math.round(clamp(warp * 0.62 + weft * 0.3 + micro, 0, 1) * 255);
      const o = (y * size + x) * 4;
      data[o] = val;
      data[o + 1] = val;
      data[o + 2] = val;
      data[o + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 2);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Generates a soft radial Gaussian contact shadow DataTexture (transparent edges). */
function createContactShadowTexture(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const half = (size - 1) * 0.5;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const distSq = dx * dx + dy * dy;
      const dist = Math.sqrt(distSq);
      const falloff = dist >= 1 ? 0 : Math.pow(1 - dist, 2.2) * Math.exp(-distSq * 1.45);
      const alpha = Math.round(clamp(falloff, 0, 1) * 255);

      const o = (y * size + x) * 4;
      data[o] = 18;
      data[o + 1] = 16;
      data[o + 2] = 20;
      data[o + 3] = alpha;
    }
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/* ========================================================================== */
/* PROCEDURAL BEVELED & SCULPTED GEOMETRY BUILDERS                            */
/* ========================================================================== */

/**
 * Builds a centered beveled rectangular panel with exact outer dimensions [w, h, d].
 * Uses ExtrudeGeometry so edges catch studio specular highlights softly.
 */
function createBeveledBoxGeometry(
  width: number,
  height: number,
  depth: number,
  bevelSize: number,
  bevelSegments = 2
): THREE.BufferGeometry {
  const safeBevel = Math.min(bevelSize, width * 0.22, height * 0.22, depth * 0.22);
  const innerW = Math.max(0.002, width - safeBevel * 2);
  const innerH = Math.max(0.002, height - safeBevel * 2);
  const innerD = Math.max(0.002, depth - safeBevel * 2);
  const halfW = innerW * 0.5;
  const halfH = innerH * 0.5;
  const cornerR = Math.min(safeBevel * 0.65, halfW * 0.5, halfH * 0.5);

  const shape = new THREE.Shape();
  shape.moveTo(-halfW + cornerR, -halfH);
  shape.lineTo(halfW - cornerR, -halfH);
  shape.quadraticCurveTo(halfW, -halfH, halfW, -halfH + cornerR);
  shape.lineTo(halfW, halfH - cornerR);
  shape.quadraticCurveTo(halfW, halfH, halfW - cornerR, halfH);
  shape.lineTo(-halfW + cornerR, halfH);
  shape.quadraticCurveTo(-halfW, halfH, -halfW, halfH - cornerR);
  shape.lineTo(-halfW, -halfH + cornerR);
  shape.quadraticCurveTo(-halfW, -halfH, -halfW + cornerR, -halfH);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: true,
    bevelThickness: safeBevel,
    bevelSize: safeBevel,
    bevelOffset: 0,
    bevelSegments,
    curveSegments: 6,
  });

  geom.translate(0, 0, -innerD * 0.5);

  // Normalize UVs smoothly to world meters so grain scale matches across all panels
  const uv = geom.attributes.uv;
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  if (uv && pos && norm) {
    for (let i = 0; i < pos.count; i++) {
      const nx = Math.abs(norm.getX(i));
      const ny = Math.abs(norm.getY(i));
      const nz = Math.abs(norm.getZ(i));
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);

      if (ny >= nx && ny >= nz) {
        uv.setXY(i, px * 0.5 + 0.5, pz * 0.5 + 0.5);
      } else if (nx >= ny && nx >= nz) {
        uv.setXY(i, pz * 0.5 + 0.5, py * 0.5 + 0.5);
      } else {
        uv.setXY(i, px * 0.5 + 0.5, py * 0.5 + 0.5);
      }
    }
    uv.needsUpdate = true;
  }

  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a thick solid sculpted ribbon loop starting and ending at the knot origin.
 * Cross-section is subtly arched with real thickness to catch silky sheen highlights.
 */
function createSatinLoopGeometry(
  loopLength: number,
  loopHeight: number,
  ribbonWidth: number,
  thickness: number,
  yawAngle: number,
  tiltZ: number,
  segments = 36
): THREE.BufferGeometry {
  const halfW = ribbonWidth * 0.5;
  const halfT = thickness * 0.5;
  const profileSteps = 10;

  const ctrlPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    const angle = u * Math.PI * 2;
    // Teardrop bow loop curve puffed outward along +X and arched gently upward in +Y
    const r = Math.pow(Math.sin(u * Math.PI), 0.78);
    const x = r * loopLength;
    const y = Math.sin(angle) * loopHeight * 0.52 + r * loopHeight * 0.38;
    const z = Math.sin(u * Math.PI) * Math.cos(u * Math.PI) * ribbonWidth * 0.14;
    ctrlPoints.push(new THREE.Vector3(x, y, z));
  }

  const curve = new THREE.CatmullRomCurve3(ctrlPoints, false, "centripetal");
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const rotMatrix = new THREE.Matrix4().compose(
    new THREE.Vector3(0, 0, 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yawAngle, tiltZ, "YXZ")),
    new THREE.Vector3(1, 1, 1)
  );

  const worldUp = new THREE.Vector3(0, 1, 0);
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPoint(t, point);
    curve.getTangent(t, tangent).normalize();

    // Pinch width near the knot (t ~ 0 and t ~ 1) for authentic gathered satin folds
    const pinch = 0.28 + 0.72 * Math.sin(t * Math.PI);
    const localHalfW = halfW * pinch;

    // Cross-axis keeping ribbon broadface oriented softly outward
    side.set(0, 0, 1);
    if (Math.abs(tangent.dot(side)) > 0.92) {
      side.copy(worldUp);
    }
    normal.crossVectors(tangent, side).normalize();
    side.crossVectors(normal, tangent).normalize();

    for (let j = 0; j <= profileSteps; j++) {
      const pAngle = (j / profileSteps) * Math.PI * 2;
      const sx = Math.cos(pAngle) * localHalfW;
      // Flatten ribbon profile along normal while keeping subtle pillowed camber
      const camber = Math.sin(pAngle) * halfT + (1 - Math.abs(Math.cos(pAngle))) * thickness * 0.65;

      vertex
        .copy(point)
        .addScaledVector(side, sx)
        .addScaledVector(normal, camber)
        .applyMatrix4(rotMatrix);

      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push(t * 2, j / profileSteps);
    }
  }

  const stride = profileSteps + 1;
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < profileSteps; j++) {
      const a = i * stride + j;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a thick sculpted satin ribbon tail along a 3D CatmullRomCurve3
 * with closed edges and an authentic subtle swallowtail flare at the tip.
 */
function createSatinTailGeometry(
  curvePoints: THREE.Vector3[],
  width: number,
  thickness: number,
  segments = 24
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(curvePoints, false, "centripetal");
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const upHint = new THREE.Vector3(0, 1, 0);
  const altHint = new THREE.Vector3(0, 0, 1);
  const pt = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  // Rectangular beveled ribbon cross-section (4 vertices top + 4 vertices bottom ring = 8)
  const ringProfile: Array<[number, number]> = [
    [-1.0, 0.5],
    [-0.35, 0.65],
    [0.35, 0.65],
    [1.0, 0.5],
    [1.0, -0.5],
    [0.35, -0.65],
    [-0.35, -0.65],
    [-1.0, -0.5],
  ];
  const ringLen = ringProfile.length;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPoint(t, pt);
    curve.getTangent(t, tangent).normalize();

    const ref = Math.abs(tangent.dot(upHint)) > 0.9 ? altHint : upHint;
    binormal.crossVectors(tangent, ref).normalize();
    normal.crossVectors(binormal, tangent).normalize();

    // Subtle taper from knot out to a gracefully flared edge
    const widthScale = 0.52 + 0.48 * smoothWindow(t, 0, 0.35) + t * 0.08;
    const halfW = width * 0.5 * widthScale;

    for (let j = 0; j < ringLen; j++) {
      const [px, py] = ringProfile[j];
      // Slight central V-notch pull at the very end of the ribbon tail
      const notchPull = i === segments ? (1 - Math.abs(px)) * width * 0.24 : 0;

      tmp
        .copy(pt)
        .addScaledVector(binormal, px * halfW)
        .addScaledVector(normal, py * thickness)
        .addScaledVector(tangent, -notchPull);

      positions.push(tmp.x, tmp.y, tmp.z);
      uvs.push(t * 2.5, (px + 1) * 0.5);
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < ringLen; j++) {
      const nextJ = (j + 1) % ringLen;
      const a = i * ringLen + j;
      const b = (i + 1) * ringLen + j;
      const c = (i + 1) * ringLen + nextJ;
      const d = i * ringLen + nextJ;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Cap both ends cleanly
  const endOffset = segments * ringLen;
  for (let j = 1; j < ringLen - 1; j++) {
    indices.push(0, j + 1, j);
    indices.push(endOffset, endOffset + j, endOffset + j + 1);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/** Builds a smooth pillowed center knot for satin bows using TubeGeometry. */
function createSatinKnotGeometry(
  radiusX: number,
  radiusY: number,
  tubeRadius: number
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const count = 16;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radiusX, Math.sin(a) * radiusY, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const geom = new THREE.TubeGeometry(curve, 24, tubeRadius, 12, true);
  geom.computeVertexNormals();
  return geom;
}

/** Builds a clean flat beveled ribbon knot pad to sit solidly inside the knot ring. */
function createKnotCoreGeometry(width: number, height: number, depth: number): THREE.BufferGeometry {
  return createBeveledBoxGeometry(width, height, depth, Math.min(width, height, depth) * 0.28, 2);
}

/* ========================================================================== */
/* MAIN COMPONENT                                                             */
/* ========================================================================== */

export const GiftBox3DStage: React.FC<GiftBox3DStageProps> = ({
  progress = 0.0,
  lidOpenProgress,
  boxColor = "#f4f1ec",
  linerColor = "#2f2a29",
  ribbonColor = "#8c2332",
  boxWidth = 2.4,
  boxHeight = 1.65,
  boxDepth = 1.9,
  wallThickness = 0.045,
  lidSkirtHeight = 0.34,
  ribbonWidth = 0.28,
  productRiseHeight = 0.72,
  productImages = [],
  children,
  frontCutawayOpacity = 1.0,
  explodeFrontZ = 0.0,
  lidInnerLogoUrl,
  lidInnerLogoWidthRatio = 0.68,
  pbr,
  materialOverride,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  name = "GiftBox3DStage",
}) => {
  /* ------------------------------------------------------------------------ */
  /* 1. DIMENSION & TIMELINE CALCULATIONS                                     */
  /* ------------------------------------------------------------------------ */

  const safeW = Math.max(0.6, boxWidth);
  const safeH = Math.max(0.5, boxHeight);
  const safeD = Math.max(0.6, boxDepth);
  const safeT = clamp(wallThickness, 0.02, Math.min(safeW, safeD) * 0.12);
  const safeRibbonW = clamp(ribbonWidth, 0.08, Math.min(safeW, safeD) * 0.32);
  const bevel = Math.min(0.011, safeT * 0.24);
  const floorY = FLOOR_THICKNESS + LINER_THICKNESS;

  // Guarantee mathematical clearance so lid skirt never clips front/side ribbon strips
  const ribbonClearance = RIBBON_THICKNESS + 0.006;
  const lidOverhang = safeT + ribbonClearance;
  const lidW = safeW + lidOverhang * 2;
  const lidD = safeD + lidOverhang;
  const safeSkirtH = clamp(lidSkirtHeight, 0.12, safeH * 0.42);
  const cavityWallH = Math.max(0.1, safeH - FLOOR_THICKNESS);
  const cavityWallCenterY = FLOOR_THICKNESS + cavityWallH * 0.5;
  const innerLinerW = Math.max(0.1, safeW - safeT * 2 - 0.016);
  const innerLinerD = Math.max(0.1, safeD - safeT * 2 - 0.016);
  const frontRibbonY = Math.min(safeH - safeSkirtH - 0.22, safeH * 0.52);

  // Deterministic animation curves (Zero GSAP, Zero THREE.Clock)
  const clampedProgress = clamp(progress, 0, 1);
  const computedLidRatio =
    lidOpenProgress !== undefined
      ? clamp(lidOpenProgress, 0, 1)
      : easeOutCubic(smoothWindow(clampedProgress, 0.0, 0.45));
  const lidAngleRad = -computedLidRatio * MAX_LID_OPEN_RAD;

  const productRiseRatio = easeOutCubic(smoothWindow(clampedProgress, 0.35, 1.0));
  const productLiftY = productRiseRatio * productRiseHeight;

  const clampedFrontOpacity = clamp(frontCutawayOpacity, 0, 1);
  const isFrontTransparent = clampedFrontOpacity < 0.999;

  /* ------------------------------------------------------------------------ */
  /* 2. PROCEDURAL TEXTURES (OWNED & DISPOSED INTERNALLY)                     */
  /* ------------------------------------------------------------------------ */

  const textures = useMemo(() => {
    const paper = createPaperGrainTextures();
    const satinBump = createSatinWeaveBumpTexture();
    const contactShadow = createContactShadowTexture();
    return {
      paperBump: paper.bumpMap,
      paperRoughness: paper.roughnessMap,
      satinBump,
      contactShadow,
    };
  }, []);

  useEffect(() => {
    // Ensure fresh GPU upload if React StrictMode remounts after cleanup
    textures.paperBump.needsUpdate = true;
    textures.paperRoughness.needsUpdate = true;
    textures.satinBump.needsUpdate = true;
    textures.contactShadow.needsUpdate = true;

    return () => {
      textures.paperBump.dispose();
      textures.paperRoughness.dispose();
      textures.satinBump.dispose();
      textures.contactShadow.dispose();
    };
  }, [textures]);

  /* ------------------------------------------------------------------------ */
  /* 3. NON-PLASTIC PBR MATERIALS                                             */
  /* ------------------------------------------------------------------------ */

  const materials = useMemo(() => {
    const clampedBoxColor = clampPbrAlbedo(boxColor, 0.85);
    const clampedLinerColor = clampPbrAlbedo(linerColor, 0.85);
    const clampedRibbonColor = clampPbrAlbedo(ribbonColor, 0.85);

    const paperSheenColor = deriveSheenColor(clampedBoxColor, 0.12);
    const linerSheenColor = deriveSheenColor(clampedLinerColor, 0.15);
    const ribbonSheenColor = deriveSheenColor(clampedRibbonColor, 0.2);

    const sharedPaperProps: THREE.MeshPhysicalMaterialParameters = {
      color: clampedBoxColor,
      metalness: 0.0,
      roughness: 0.84,
      clearcoat: 0.0,
      sheen: 0.35,
      sheenRoughness: 0.75,
      sheenColor: paperSheenColor,
      bumpMap: pbr?.normalMap ? undefined : textures.paperBump,
      bumpScale: 0.004,
      roughnessMap: pbr?.roughnessMap ?? textures.paperRoughness,
      map: pbr?.map ?? null,
      normalMap: pbr?.normalMap ?? null,
      metalnessMap: pbr?.metalnessMap ?? null,
      aoMap: pbr?.aoMap ?? null,
      emissiveMap: pbr?.emissiveMap ?? null,
      emissive: pbr?.emissiveMap ? new THREE.Color("#ffffff") : new THREE.Color("#000000"),
    };

    const paperBack = new THREE.MeshPhysicalMaterial(sharedPaperProps);
    const paperFront = new THREE.MeshPhysicalMaterial({
      ...sharedPaperProps,
      transparent: isFrontTransparent,
      opacity: clampedFrontOpacity,
      depthWrite: !isFrontTransparent,
    });

    const linerBack = new THREE.MeshPhysicalMaterial({
      color: clampedLinerColor,
      metalness: 0.0,
      roughness: 0.92,
      clearcoat: 0.0,
      sheen: 0.55,
      sheenRoughness: 0.85,
      sheenColor: linerSheenColor,
      bumpMap: textures.paperBump,
      bumpScale: 0.003,
    });

    const linerFront = new THREE.MeshPhysicalMaterial({
      color: clampedLinerColor,
      metalness: 0.0,
      roughness: 0.92,
      clearcoat: 0.0,
      sheen: 0.55,
      sheenRoughness: 0.85,
      sheenColor: linerSheenColor,
      bumpMap: textures.paperBump,
      bumpScale: 0.003,
      transparent: isFrontTransparent,
      opacity: clampedFrontOpacity,
      depthWrite: !isFrontTransparent,
    });

    const sharedRibbonProps: THREE.MeshPhysicalMaterialParameters = {
      color: clampedRibbonColor,
      roughness: 0.36,
      metalness: 0.08,
      clearcoat: 0.0,
      sheen: 1.0,
      sheenRoughness: 0.32,
      sheenColor: ribbonSheenColor,
      bumpMap: textures.satinBump,
      bumpScale: 0.0014,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    };

    const ribbonBack = new THREE.MeshPhysicalMaterial(sharedRibbonProps);
    const ribbonFront = new THREE.MeshPhysicalMaterial({
      ...sharedRibbonProps,
      transparent: isFrontTransparent,
      opacity: clampedFrontOpacity,
      depthWrite: !isFrontTransparent,
    });

    return {
      paperBack,
      paperFront,
      linerBack,
      linerFront,
      ribbonBack,
      ribbonFront,
    };
  }, [boxColor, linerColor, ribbonColor, textures, pbr, isFrontTransparent, clampedFrontOpacity]);

  useEffect(() => {
    materials.paperBack.needsUpdate = true;
    materials.paperFront.needsUpdate = true;
    materials.linerBack.needsUpdate = true;
    materials.linerFront.needsUpdate = true;
    materials.ribbonBack.needsUpdate = true;
    materials.ribbonFront.needsUpdate = true;

    return () => {
      materials.paperBack.dispose();
      materials.paperFront.dispose();
      materials.linerBack.dispose();
      materials.linerFront.dispose();
      materials.ribbonBack.dispose();
      materials.ribbonFront.dispose();
    };
  }, [materials]);

  // Apply external materialOverride cleanly without ever disposing caller material
  const activePaperBack = materialOverride ?? materials.paperBack;
  const activePaperFront = materialOverride ?? materials.paperFront;
  const activeLinerBack = materialOverride ?? materials.linerBack;
  const activeLinerFront = materialOverride ?? materials.linerFront;
  const activeRibbonBack = materialOverride ?? materials.ribbonBack;
  const activeRibbonFront = materialOverride ?? materials.ribbonFront;

  /* ------------------------------------------------------------------------ */
  /* 4. PROCEDURAL GEOMETRIES (OWNED & DISPOSED INTERNALLY)                   */
  /* ------------------------------------------------------------------------ */

  const geometries = useMemo(() => {
    // Structural box body & cavity panels
    const bottomPlate = createBeveledBoxGeometry(safeW, FLOOR_THICKNESS, safeD, bevel, 2);
    const floorLiner = createBeveledBoxGeometry(innerLinerW, LINER_THICKNESS, innerLinerD, 0.004, 1);
    const backWall = createBeveledBoxGeometry(safeW, cavityWallH, safeT, bevel, 2);
    const sideWall = createBeveledBoxGeometry(safeT, cavityWallH, safeD - safeT * 2, bevel, 2);
    const frontWall = createBeveledBoxGeometry(safeW, cavityWallH, safeT, bevel, 2);

    // Subtle interior side/back/front velvet sheets
    const innerBackLiner = createBeveledBoxGeometry(
      innerLinerW,
      Math.max(0.08, cavityWallH - LINER_THICKNESS - 0.012),
      0.008,
      0.002,
      1
    );
    const innerSideLiner = createBeveledBoxGeometry(
      0.008,
      Math.max(0.08, cavityWallH - LINER_THICKNESS - 0.012),
      innerLinerD,
      0.002,
      1
    );

    // Hinged lid plates & skirts
    const lidTop = createBeveledBoxGeometry(lidW, LID_TOP_THICKNESS, lidD, bevel, 2);
    const lidInnerLiner = createBeveledBoxGeometry(
      Math.max(0.1, safeW - safeT * 2 - 0.03),
      0.008,
      Math.max(0.1, safeD - safeT * 2 - 0.03),
      0.002,
      1
    );
    const lidFrontSkirt = createBeveledBoxGeometry(lidW, safeSkirtH, safeT, bevel, 2);
    const lidSideSkirt = createBeveledBoxGeometry(safeT, safeSkirtH, lidD - safeT, bevel, 2);
    const lidHingeSpine = new THREE.CylinderGeometry(
      LID_TOP_THICKNESS * 0.44,
      LID_TOP_THICKNESS * 0.44,
      safeW,
      14
    );
    lidHingeSpine.rotateZ(Math.PI * 0.5);

    // Ribbon straps with true extruded thickness
    const ribbonBackVert = createBeveledBoxGeometry(
      safeRibbonW,
      safeH,
      RIBBON_THICKNESS,
      0.002,
      1
    );
    const ribbonSideVert = createBeveledBoxGeometry(
      RIBBON_THICKNESS,
      safeH,
      safeRibbonW,
      0.002,
      1
    );
    const ribbonFrontVert = createBeveledBoxGeometry(
      safeRibbonW,
      safeH - 0.004,
      RIBBON_THICKNESS,
      0.002,
      1
    );
    const ribbonLidZTop = createBeveledBoxGeometry(
      safeRibbonW,
      RIBBON_THICKNESS,
      lidD + RIBBON_THICKNESS * 0.8,
      0.002,
      1
    );
    const ribbonLidXTop = createBeveledBoxGeometry(
      lidW + RIBBON_THICKNESS * 0.8,
      RIBBON_THICKNESS,
      safeRibbonW,
      0.002,
      1
    );
    const ribbonLidFrontSkirt = createBeveledBoxGeometry(
      safeRibbonW,
      safeSkirtH + RIBBON_THICKNESS * 0.6,
      RIBBON_THICKNESS,
      0.002,
      1
    );
    const ribbonLidSideSkirt = createBeveledBoxGeometry(
      RIBBON_THICKNESS,
      safeSkirtH + RIBBON_THICKNESS * 0.6,
      safeRibbonW,
      0.002,
      1
    );

    // Clamp every lid bow geometry strictly above y = 0 so zero vertex ever penetrates lid top/inner logo
    const clampAboveZero = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
      g.computeBoundingBox();
      if (g.boundingBox && g.boundingBox.min.y < 0) {
        g.translate(0, -g.boundingBox.min.y, 0);
      }
      return g;
    };

    // Sculpted luxury lid bow (4 primary loops + 2 inner loops + knot + 2 curved tails)
    const bowScale = Math.min(safeW, safeD) / 1.9;
    const lidLoopPrimaryL = clampAboveZero(
      createSatinLoopGeometry(
        0.48 * bowScale,
        0.24 * bowScale,
        safeRibbonW * 0.92,
        0.009,
        Math.PI - 0.24,
        0.08
      )
    );
    const lidLoopPrimaryR = clampAboveZero(
      createSatinLoopGeometry(
        0.48 * bowScale,
        0.24 * bowScale,
        safeRibbonW * 0.92,
        0.009,
        0.24,
        -0.08
      )
    );
    const lidLoopBackL = clampAboveZero(
      createSatinLoopGeometry(
        0.41 * bowScale,
        0.21 * bowScale,
        safeRibbonW * 0.8,
        0.008,
        Math.PI + 0.56,
        0.14
      )
    );
    const lidLoopBackR = clampAboveZero(
      createSatinLoopGeometry(
        0.41 * bowScale,
        0.21 * bowScale,
        safeRibbonW * 0.8,
        0.008,
        -0.56,
        -0.14
      )
    );
    const lidLoopTopL = clampAboveZero(
      createSatinLoopGeometry(
        0.32 * bowScale,
        0.24 * bowScale,
        safeRibbonW * 0.72,
        0.008,
        Math.PI + 0.08,
        0.34
      )
    );
    const lidLoopTopR = clampAboveZero(
      createSatinLoopGeometry(
        0.32 * bowScale,
        0.24 * bowScale,
        safeRibbonW * 0.72,
        0.008,
        -0.08,
        -0.34
      )
    );
    const lidKnotRing = clampAboveZero(
      createSatinKnotGeometry(
        0.088 * bowScale,
        0.068 * bowScale,
        0.042 * bowScale
      )
    );
    const lidKnotCore = clampAboveZero(
      createKnotCoreGeometry(
        safeRibbonW * 0.52,
        0.092 * bowScale,
        safeRibbonW * 0.62
      )
    );
    const lidTailL = clampAboveZero(
      createSatinTailGeometry(
        [
          new THREE.Vector3(-0.02 * bowScale, 0.028 * bowScale, 0.03 * bowScale),
          new THREE.Vector3(-0.16 * bowScale, 0.026 * bowScale, 0.24 * bowScale),
          new THREE.Vector3(-0.34 * bowScale, 0.011 * bowScale, 0.48 * bowScale),
          new THREE.Vector3(-0.44 * bowScale, 0.006 * bowScale, 0.7 * bowScale),
        ],
        safeRibbonW * 0.86,
        0.008
      )
    );
    const lidTailR = clampAboveZero(
      createSatinTailGeometry(
        [
          new THREE.Vector3(0.02 * bowScale, 0.028 * bowScale, 0.03 * bowScale),
          new THREE.Vector3(0.18 * bowScale, 0.028 * bowScale, 0.26 * bowScale),
          new THREE.Vector3(0.32 * bowScale, 0.011 * bowScale, 0.52 * bowScale),
          new THREE.Vector3(0.46 * bowScale, 0.006 * bowScale, 0.74 * bowScale),
        ],
        safeRibbonW * 0.86,
        0.008
      )
    );

    // Sculpted front accent bow (mounted on FrontAssembly below lid skirt)
    const fBowScale = bowScale * 0.72;
    const frontLoopL = createSatinLoopGeometry(
      0.34 * fBowScale,
      0.16 * fBowScale,
      safeRibbonW * 0.74,
      0.008,
      Math.PI - 0.12,
      0.12
    );
    const frontLoopR = createSatinLoopGeometry(
      0.34 * fBowScale,
      0.16 * fBowScale,
      safeRibbonW * 0.74,
      0.008,
      0.12,
      -0.12
    );
    const frontKnotCore = createKnotCoreGeometry(
      safeRibbonW * 0.48,
      safeRibbonW * 0.48,
      0.068 * fBowScale
    );
    const frontTailL = createSatinTailGeometry(
      [
        new THREE.Vector3(-0.02 * fBowScale, -0.01 * fBowScale, 0.016),
        new THREE.Vector3(-0.12 * fBowScale, -0.18 * fBowScale, 0.026),
        new THREE.Vector3(-0.22 * fBowScale, -0.4 * fBowScale, 0.014),
        new THREE.Vector3(-0.26 * fBowScale, -0.58 * fBowScale, 0.008),
      ],
      safeRibbonW * 0.66,
      0.007
    );
    const frontTailR = createSatinTailGeometry(
      [
        new THREE.Vector3(0.02 * fBowScale, -0.01 * fBowScale, 0.016),
        new THREE.Vector3(0.11 * fBowScale, -0.19 * fBowScale, 0.028),
        new THREE.Vector3(0.21 * fBowScale, -0.42 * fBowScale, 0.015),
        new THREE.Vector3(0.27 * fBowScale, -0.6 * fBowScale, 0.008),
      ],
      safeRibbonW * 0.66,
      0.007
    );

    // Shared flat planes for product cutouts and grounded contact shadow discs
    const productPlane = new THREE.PlaneGeometry(1, 1);
    const shadowDisc = new THREE.PlaneGeometry(1, 1);
    shadowDisc.rotateX(-Math.PI * 0.5);

    return {
      bottomPlate,
      floorLiner,
      backWall,
      sideWall,
      frontWall,
      innerBackLiner,
      innerSideLiner,
      lidTop,
      lidInnerLiner,
      lidFrontSkirt,
      lidSideSkirt,
      lidHingeSpine,
      ribbonBackVert,
      ribbonSideVert,
      ribbonFrontVert,
      ribbonLidZTop,
      ribbonLidXTop,
      ribbonLidFrontSkirt,
      ribbonLidSideSkirt,
      lidLoopPrimaryL,
      lidLoopPrimaryR,
      lidLoopBackL,
      lidLoopBackR,
      lidLoopTopL,
      lidLoopTopR,
      lidKnotRing,
      lidKnotCore,
      lidTailL,
      lidTailR,
      frontLoopL,
      frontLoopR,
      frontKnotCore,
      frontTailL,
      frontTailR,
      productPlane,
      shadowDisc,
    };
  }, [
    safeW,
    safeH,
    safeD,
    safeT,
    bevel,
    safeRibbonW,
    lidW,
    lidD,
    safeSkirtH,
    cavityWallH,
    innerLinerW,
    innerLinerD,
  ]);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((geom) => geom.dispose());
    };
  }, [geometries]);

  /* ------------------------------------------------------------------------ */
  /* 5. PRODUCT CUTOUT IMAGE LOADER (SAFE ASYNC + AUTO DISPOSE)               */
  /* ------------------------------------------------------------------------ */

  const [loadedAssets, setLoadedAssets] = useState<Record<string, LoadedProductAsset>>({});
  const assetRegistryRef = useRef<Map<string, LoadedProductAsset>>(new Map());

  const urlKey = useMemo(
    () =>
      Array.from(new Set(productImages.map((item) => item.url).filter(Boolean)))
        .sort()
        .join("||"),
    [productImages]
  );

  useEffect(() => {
    let active = true;
    const requestedUrls = new Set(urlKey ? urlKey.split("||") : []);
    const registry = assetRegistryRef.current;

    // Dispose removed textures that are no longer referenced
    Array.from(registry.entries()).forEach(([url, entry]) => {
      if (!requestedUrls.has(url)) {
        entry.texture.dispose();
        registry.delete(url);
      }
    });

    if (requestedUrls.size === 0) {
      setLoadedAssets({});
      return () => {
        active = false;
      };
    }

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");

    const syncState = () => {
      if (!active) return;
      const next: Record<string, LoadedProductAsset> = {};
      registry.forEach((value, key) => {
        next[key] = value;
      });
      setLoadedAssets(next);
    };

    syncState();

    requestedUrls.forEach((url) => {
      if (registry.has(url)) return;

      loader.load(
        url,
        (texture) => {
          if (!active) {
            texture.dispose();
            return;
          }
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = 4;
          texture.needsUpdate = true;

          const img = texture.image as {
            width?: number;
            height?: number;
            naturalWidth?: number;
            naturalHeight?: number;
          };
          const w = img?.naturalWidth || img?.width || 1;
          const h = img?.naturalHeight || img?.height || 1;
          const aspect = h > 0 ? w / h : 1;

          registry.set(url, { texture, aspect });
          syncState();
        },
        undefined,
        () => {
          // Graceful no-op on failed URL fetch to keep 3D stage operational
        }
      );
    });

    return () => {
      active = false;
    };
  }, [urlKey]);

  // Final cleanup on component unmount
  useEffect(() => {
    const registry = assetRegistryRef.current;
    return () => {
      registry.forEach((entry) => entry.texture.dispose());
      registry.clear();
    };
  }, []);

  /* ------------------------------------------------------------------------ */
  /* 5b. OPTIONAL INNER LID LOGO LOADER (SRGB + AUTO DISPOSE)                 */
  /* ------------------------------------------------------------------------ */

  const [lidLogoAsset, setLidLogoAsset] = useState<LoadedProductAsset | null>(null);

  useEffect(() => {
    if (!lidInnerLogoUrl) {
      setLidLogoAsset(null);
      return;
    }
    let active = true;
    let ownedTexture: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");

    loader.load(
      lidInnerLogoUrl,
      (texture) => {
        if (!active) {
          texture.dispose();
          return;
        }
        ownedTexture = texture;
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        texture.needsUpdate = true;
        const img = texture.image as {
          width?: number;
          height?: number;
          naturalWidth?: number;
          naturalHeight?: number;
        };
        const w = img?.naturalWidth || img?.width || 1;
        const h = img?.naturalHeight || img?.height || 1;
        setLidLogoAsset({ texture, aspect: h > 0 ? w / h : 1 });
      },
      undefined,
      () => {
        if (active) setLidLogoAsset(null);
      }
    );

    return () => {
      active = false;
      if (ownedTexture) {
        ownedTexture.dispose();
      }
    };
  }, [lidInnerLogoUrl]);

  /* ------------------------------------------------------------------------ */
  /* 6. RENDER SANDWICH LAYERING HIERARCHY                                    */
  /* ------------------------------------------------------------------------ */

  const baseProductHeight = safeH * 0.92;
  const innerLinerCenterY = FLOOR_THICKNESS + LINER_THICKNESS + (cavityWallH - LINER_THICKNESS - 0.012) * 0.5;
  const bowMountY = LID_TOP_THICKNESS + RIBBON_THICKNESS + 0.008;
  const shadowOpacityBase = 0.45;
  const shadowLiftFade = clamp(1 - productRiseRatio * 0.35, 0.2, 1);

  return (
    <group name={name} position={position} rotation={rotation} scale={scale}>
      {/* ==================================================================== */}
      {/* LAYER 1: BACK ASSEMBLY (Floor, Left, Right, Back Walls + Hinged Lid) */}
      {/* ==================================================================== */}
      <group name="GiftBox_BackAssembly">
        {/* Structural bottom plate */}
        <mesh
          name="GiftBox_BottomPlate"
          geometry={geometries.bottomPlate}
          material={activePaperBack}
          position={[0, FLOOR_THICKNESS * 0.5, 0]}
          castShadow
          receiveShadow
        />

        {/* Velvet / Kraft inner floor cushion pad */}
        <mesh
          name="GiftBox_InnerFloorLiner"
          geometry={geometries.floorLiner}
          material={activeLinerBack}
          position={[0, FLOOR_THICKNESS + LINER_THICKNESS * 0.5, 0]}
          receiveShadow
        />

        {/* Back outer wall */}
        <mesh
          name="GiftBox_BackWall"
          geometry={geometries.backWall}
          material={activePaperBack}
          position={[0, cavityWallCenterY, -safeD * 0.5 + safeT * 0.5]}
          castShadow
          receiveShadow
        />
        {/* Back interior liner */}
        <mesh
          name="GiftBox_BackInnerLiner"
          geometry={geometries.innerBackLiner}
          material={activeLinerBack}
          position={[0, innerLinerCenterY, -safeD * 0.5 + safeT + 0.004]}
          receiveShadow
        />

        {/* Left outer wall */}
        <mesh
          name="GiftBox_LeftWall"
          geometry={geometries.sideWall}
          material={activePaperBack}
          position={[-safeW * 0.5 + safeT * 0.5, cavityWallCenterY, 0]}
          castShadow
          receiveShadow
        />
        {/* Left interior liner */}
        <mesh
          name="GiftBox_LeftInnerLiner"
          geometry={geometries.innerSideLiner}
          material={activeLinerBack}
          position={[-safeW * 0.5 + safeT + 0.004, innerLinerCenterY, 0]}
          receiveShadow
        />

        {/* Right outer wall */}
        <mesh
          name="GiftBox_RightWall"
          geometry={geometries.sideWall}
          material={activePaperBack}
          position={[safeW * 0.5 - safeT * 0.5, cavityWallCenterY, 0]}
          castShadow
          receiveShadow
        />
        {/* Right interior liner */}
        <mesh
          name="GiftBox_RightInnerLiner"
          geometry={geometries.innerSideLiner}
          material={activeLinerBack}
          position={[safeW * 0.5 - safeT - 0.004, innerLinerCenterY, 0]}
          receiveShadow
        />

        {/* Exterior back & side satin ribbon straps for 360° packaging realism */}
        <mesh
          name="GiftBox_RibbonBackVertical"
          geometry={geometries.ribbonBackVert}
          material={activeRibbonBack}
          position={[0, safeH * 0.5, -safeD * 0.5 - RIBBON_THICKNESS * 0.5 - 0.001]}
          castShadow
          receiveShadow
        />
        <mesh
          name="GiftBox_RibbonLeftVertical"
          geometry={geometries.ribbonSideVert}
          material={activeRibbonBack}
          position={[-safeW * 0.5 - RIBBON_THICKNESS * 0.5 - 0.001, safeH * 0.5, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          name="GiftBox_RibbonRightVertical"
          geometry={geometries.ribbonSideVert}
          material={activeRibbonBack}
          position={[safeW * 0.5 + RIBBON_THICKNESS * 0.5 + 0.001, safeH * 0.5, 0]}
          castShadow
          receiveShadow
        />

        {/* Rear-hinged lid group pivoted precisely at [0, boxHeight, -boxDepth / 2] */}
        <group
          name="GiftBox_LidGroup"
          position={[0, safeH, -safeD * 0.5]}
          rotation={[lidAngleRad, 0, 0]}
        >
          {/* Flexible rear bookcloth/paper hinge spine */}
          <mesh
            name="GiftBox_LidHingeSpine"
            geometry={geometries.lidHingeSpine}
            material={activePaperBack}
            position={[0, LID_TOP_THICKNESS * 0.25, 0]}
            castShadow
            receiveShadow
          />

          {/* Lid top slab */}
          <mesh
            name="GiftBox_LidTop"
            geometry={geometries.lidTop}
            material={activePaperBack}
            position={[0, LID_TOP_THICKNESS * 0.5, lidD * 0.5]}
            castShadow
            receiveShadow
          />

          {/* Finished interior lid lining (visible when lid opens to 105°) */}
          <mesh
            name="GiftBox_LidInnerLiner"
            geometry={geometries.lidInnerLiner}
            material={activeLinerBack}
            position={[0, -0.004, safeD * 0.5]}
            receiveShadow
          />

          {/* Optional inner lid logo locked to GiftBox_LidGroup (faces +Z upright when open) */}
          {lidLogoAsset
            ? (() => {
                const maxW = Math.max(0.1, safeW - safeT * 2 - 0.06) * clamp(lidInnerLogoWidthRatio, 0.15, 0.96);
                const maxH = Math.max(0.08, safeD - safeT * 2 - 0.08) * 0.82;
                let logoW = maxW;
                let logoH = logoW / Math.max(0.01, lidLogoAsset.aspect);
                if (logoH > maxH) {
                  logoH = maxH;
                  logoW = logoH * lidLogoAsset.aspect;
                }
                return (
                  <mesh
                    name="GiftBox_LidInnerLogo"
                    position={[0, -0.0105, safeD * 0.5]}
                    rotation={[Math.PI * 0.5, 0, 0]}
                  >
                    <planeGeometry args={[logoW, logoH]} />
                    <meshStandardMaterial
                      map={lidLogoAsset.texture}
                      transparent
                      roughness={0.88}
                      metalness={0.0}
                      side={THREE.FrontSide}
                    />
                  </mesh>
                );
              })()
            : null}

          {/* Lid overhanging front & side skirts (zero rear skirt eliminates hinge clipping) */}
          <mesh
            name="GiftBox_LidFrontSkirt"
            geometry={geometries.lidFrontSkirt}
            material={activePaperBack}
            position={[0, -safeSkirtH * 0.5, lidD - safeT * 0.5]}
            castShadow
            receiveShadow
          />
          <mesh
            name="GiftBox_LidLeftSkirt"
            geometry={geometries.lidSideSkirt}
            material={activePaperBack}
            position={[-lidW * 0.5 + safeT * 0.5, -safeSkirtH * 0.5, (lidD - safeT) * 0.5]}
            castShadow
            receiveShadow
          />
          <mesh
            name="GiftBox_LidRightSkirt"
            geometry={geometries.lidSideSkirt}
            material={activePaperBack}
            position={[lidW * 0.5 - safeT * 0.5, -safeSkirtH * 0.5, (lidD - safeT) * 0.5]}
            castShadow
            receiveShadow
          />

          {/* Lid cross satin ribbons */}
          <mesh
            name="GiftBox_LidRibbonZ"
            geometry={geometries.ribbonLidZTop}
            material={activeRibbonBack}
            position={[0, LID_TOP_THICKNESS + RIBBON_THICKNESS * 0.5 + 0.001, lidD * 0.5]}
            castShadow
            receiveShadow
          />
          <mesh
            name="GiftBox_LidRibbonX"
            geometry={geometries.ribbonLidXTop}
            material={activeRibbonBack}
            position={[0, LID_TOP_THICKNESS + RIBBON_THICKNESS * 0.5 + 0.002, lidD * 0.5]}
            castShadow
            receiveShadow
          />
          <mesh
            name="GiftBox_LidRibbonFrontSkirt"
            geometry={geometries.ribbonLidFrontSkirt}
            material={activeRibbonBack}
            position={[0, -safeSkirtH * 0.5, lidD + RIBBON_THICKNESS * 0.5 + 0.001]}
            castShadow
            receiveShadow
          />
          <mesh
            name="GiftBox_LidRibbonLeftSkirt"
            geometry={geometries.ribbonLidSideSkirt}
            material={activeRibbonBack}
            position={[-lidW * 0.5 - RIBBON_THICKNESS * 0.5 - 0.001, -safeSkirtH * 0.5, lidD * 0.5]}
            castShadow
            receiveShadow
          />
          <mesh
            name="GiftBox_LidRibbonRightSkirt"
            geometry={geometries.ribbonLidSideSkirt}
            material={activeRibbonBack}
            position={[lidW * 0.5 + RIBBON_THICKNESS * 0.5 + 0.001, -safeSkirtH * 0.5, lidD * 0.5]}
            castShadow
            receiveShadow
          />

          {/* Sculpted top satin bow */}
          <group name="GiftBox_LidBow" position={[0, bowMountY, lidD * 0.5]}>
            <mesh
              geometry={geometries.lidLoopPrimaryL}
              material={activeRibbonBack}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={geometries.lidLoopPrimaryR}
              material={activeRibbonBack}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={geometries.lidLoopBackL}
              material={activeRibbonBack}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={geometries.lidLoopBackR}
              material={activeRibbonBack}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={geometries.lidLoopTopL}
              material={activeRibbonBack}
              position={[0, 0.025, 0]}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={geometries.lidLoopTopR}
              material={activeRibbonBack}
              position={[0, 0.025, 0]}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={geometries.lidKnotRing}
              material={activeRibbonBack}
              position={[0, 0.036, 0]}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={geometries.lidKnotCore}
              material={activeRibbonBack}
              position={[0, 0.044, 0]}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={geometries.lidTailL}
              material={activeRibbonBack}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={geometries.lidTailR}
              material={activeRibbonBack}
              castShadow
              receiveShadow
            />
          </group>
        </group>
      </group>

      {/* ==================================================================== */}
      {/* LAYER 2: PRODUCT SLOT ANCHOR (Grounded cutouts + custom 3D children) */}
      {/* ==================================================================== */}
      <group name="GiftBox_ProductSlot" position={[0, floorY, 0]}>
        {/* Grounded contact shadows anchored to the inner box floor */}
        {productImages.map((item, idx) => {
          const asset = loadedAssets[item.url];
          if (!asset) return null;
          const itemScale = item.scale ?? 1;
          const [px = 0, py = 0, pz = 0] = item.position ?? [0, 0, 0];
          const planeW = baseProductHeight * asset.aspect * itemScale;
          const shadowW = Math.max(0.32, planeW * 0.92);
          const shadowD = Math.max(0.24, Math.min(innerLinerD * 0.65, shadowW * 0.42));
          const extraElevationFade = clamp(1 - Math.max(0, py) * 0.4, 0.3, 1);

          return (
            <mesh
              key={`shadow-${item.url}-${idx}`}
              name={`GiftBox_ProductContactShadow_${idx}`}
              geometry={geometries.shadowDisc}
              position={[px, 0.002 + idx * 0.0004, pz]}
              scale={[shadowW * (1 + productRiseRatio * 0.14), 1, shadowD * (1 + productRiseRatio * 0.14)]}
              renderOrder={1}
            >
              <meshBasicMaterial
                map={textures.contactShadow}
                transparent
                depthWrite={false}
                opacity={shadowOpacityBase * shadowLiftFade * extraElevationFade}
              />
            </mesh>
          );
        })}

        {/* Animated lift container for cutout images and custom 3D children */}
        <group name="GiftBox_ProductLiftGroup" position={[0, productLiftY, 0]}>
          {productImages.map((item, idx) => {
            const asset = loadedAssets[item.url];
            if (!asset) return null;
            const itemScale = item.scale ?? 1;
            const [px = 0, py = 0, pz = 0] = item.position ?? [0, 0, 0];
            const rotY = item.rotationY ?? 0;
            const planeH = baseProductHeight * itemScale;
            const planeW = planeH * asset.aspect;

            return (
              <mesh
                key={`product-${item.url}-${idx}`}
                name={`GiftBox_ProductImage_${idx}`}
                geometry={geometries.productPlane}
                position={[px, py + planeH * 0.5, pz]}
                rotation={[0, rotY, 0]}
                scale={[planeW, planeH, 1]}
                castShadow
                receiveShadow
              >
                <meshStandardMaterial
                  map={asset.texture}
                  transparent
                  alphaTest={0.06}
                  roughness={0.68}
                  metalness={0.02}
                  side={THREE.DoubleSide}
                />
              </mesh>
            );
          })}

          {children}
        </group>
      </group>

      {/* ==================================================================== */}
      {/* LAYER 3: FRONT ASSEMBLY (Occludes product base naturally from +Z)    */}
      {/* ==================================================================== */}
      <group name="GiftBox_FrontAssembly" position={[0, 0, explodeFrontZ]}>
        {/* Front outer wall */}
        <mesh
          name="GiftBox_FrontWall"
          geometry={geometries.frontWall}
          material={activePaperFront}
          position={[0, cavityWallCenterY, safeD * 0.5 - safeT * 0.5]}
          castShadow={clampedFrontOpacity > 0.25}
          receiveShadow
        />

        {/* Front interior velvet liner */}
        <mesh
          name="GiftBox_FrontInnerLiner"
          geometry={geometries.innerBackLiner}
          material={activeLinerFront}
          position={[0, innerLinerCenterY, safeD * 0.5 - safeT - 0.004]}
          receiveShadow
        />

        {/* Separate vertical front satin ribbon strip with polygonOffset */}
        <mesh
          name="GiftBox_FrontRibbonVertical"
          geometry={geometries.ribbonFrontVert}
          material={activeRibbonFront}
          position={[0, safeH * 0.5, safeD * 0.5 + RIBBON_THICKNESS * 0.5 + 0.001]}
          castShadow={clampedFrontOpacity > 0.25}
          receiveShadow
        />

        {/* Front accent bow positioned below the closed lid skirt */}
        <group
          name="GiftBox_FrontBow"
          position={[0, frontRibbonY, safeD * 0.5 + RIBBON_THICKNESS + 0.008]}
        >
          <mesh
            geometry={geometries.frontLoopL}
            material={activeRibbonFront}
            castShadow={clampedFrontOpacity > 0.25}
            receiveShadow
          />
          <mesh
            geometry={geometries.frontLoopR}
            material={activeRibbonFront}
            castShadow={clampedFrontOpacity > 0.25}
            receiveShadow
          />
          <mesh
            geometry={geometries.frontKnotCore}
            material={activeRibbonFront}
            position={[0, 0, 0.014]}
            castShadow={clampedFrontOpacity > 0.25}
            receiveShadow
          />
          <mesh
            geometry={geometries.frontTailL}
            material={activeRibbonFront}
            castShadow={clampedFrontOpacity > 0.25}
            receiveShadow
          />
          <mesh
            geometry={geometries.frontTailR}
            material={activeRibbonFront}
            castShadow={clampedFrontOpacity > 0.25}
            receiveShadow
          />
        </group>
      </group>
    </group>
  );
};

export default GiftBox3DStage;