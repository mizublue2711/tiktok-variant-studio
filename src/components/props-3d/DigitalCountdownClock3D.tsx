import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';

export type CountdownFormat = 'HH:MM:SS' | 'MM:SS';
export type ChassisFinish = 'matte-obsidian' | 'brushed-aluminum' | 'industrial-amber';

export interface CountdownClockPBRMaps {
  map?: THREE.Texture;
  normalMap?: THREE.Texture;
  roughnessMap?: THREE.Texture;
  metalnessMap?: THREE.Texture;
  aoMap?: THREE.Texture;
  displacementMap?: THREE.Texture;
}

export interface DigitalCountdownClock3DProps {
  /** Normalized deterministic timeline progress in range [0, 1]. */
  progress?: number;
  /** Starting countdown duration in seconds (default: 3600 -> 01:00:00). */
  initialSeconds?: number;
  /** Total seconds elapsed as progress advances from 0 to 1 (default: 60). */
  countdownSpanSeconds?: number;
  /** Display layout format. */
  format?: CountdownFormat;
  /** Remaining seconds threshold where urgent pulsing activates (default: 10). */
  urgentThresholdSec?: number;
  /** Normal active LED emissive hex color (default: '#FF2E54'). */
  accentColor?: string;
  /** Urgent active LED emissive hex color (default: '#FF6B00'). */
  urgentColor?: string;
  /** Base emissive intensity of active LED segments (default: 2.2). */
  ledIntensity?: number;
  /** Industrial surface preset for outer chassis. */
  chassisFinish?: ChassisFinish;
  /** Render the recessed protective front acrylic cover (default: true). */
  showGlassCover?: boolean;
  /** Render the rear angled kickstand and desk feet (default: true). */
  showStand?: boolean;
  /** Closed-loop float/tilt amplitude; set 0 to disable (default: 0.04). */
  floatAmplitude?: number;
  /** Optional non-empty label trigger to reveal the sleek top hardware badge rail. */
  badgeText?: string;
  /** Optional external PBR texture overrides for the chassis body. */
  pbr?: CountdownClockPBRMaps;
  /** Optional external material override applied to the chassis body. */
  materialOverride?: THREE.Material;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  /** Optional 3D label / badge content mounted at the topTagAnchor socket. */
  children?: React.ReactNode;
}

/**
 * Segment bitmask order: [A, B, C, D, E, F, G]
 *   -- A --
 *  |       |
 *  F       B
 *  |       |
 *   -- G --
 *  |       |
 *  E       C
 *  |       |
 *   -- D --
 */
const DIGIT_SEGMENTS: Readonly<Record<number, readonly number[]>> = {
  0: [1, 1, 1, 1, 1, 1, 0],
  1: [0, 1, 1, 0, 0, 0, 0],
  2: [1, 1, 0, 1, 1, 0, 1],
  3: [1, 1, 1, 1, 0, 0, 1],
  4: [0, 1, 1, 0, 0, 1, 1],
  5: [1, 0, 1, 1, 0, 1, 1],
  6: [1, 0, 1, 1, 1, 1, 1],
  7: [1, 1, 1, 0, 0, 0, 0],
  8: [1, 1, 1, 1, 1, 1, 1],
  9: [1, 1, 1, 1, 0, 1, 1],
};

// Shared 7-segment geometry metrics (world units)
const SEG_HALF_LEN = 0.14;
const SEG_HALF_THICK = 0.028;
const SEG_STEP = 0.158;
const SEG_DEPTH = 0.022;
const SEG_BEVEL_THICK = 0.004;
const SEG_BEVEL_SIZE = 0.003;

// Shared segment local transforms: [x, y, rotZ]
const SEGMENT_TRANSFORMS: readonly [number, number, number][] = [
  [0, SEG_STEP * 2, 0], // A (top)
  [SEG_STEP, SEG_STEP, Math.PI / 2], // B (top-right)
  [SEG_STEP, -SEG_STEP, Math.PI / 2], // C (bottom-right)
  [0, -SEG_STEP * 2, 0], // D (bottom)
  [-SEG_STEP, -SEG_STEP, Math.PI / 2], // E (bottom-left)
  [-SEG_STEP, SEG_STEP, Math.PI / 2], // F (top-left)
  [0, 0, 0], // G (middle)
];

// Chassis vertical & depth metrics (shared across both formats)
const CHASSIS_H = 1.62;
const CAVITY_H = 1.14;
const CHASSIS_OUTER_R = 0.14;
const CAVITY_INNER_R = 0.06;
const BACK_BEVEL = 0.02;
const FRONT_BEVEL = 0.018;
const DIGIT_Z = 0.138;
const BAFFLE_Z = 0.118;
const GLASS_Z = 0.245;
const GLASS_THICKNESS = 0.016;
const FRONT_FACE_Z = 0.28;
const REAR_FACE_Z = -0.26;
const BASE_FLOOR_Y = -0.85;

// PBR Albedo safety clamp constants (avoid pure #000000 / #ffffff)
const FINISH_PRESETS: Readonly<
  Record<
    ChassisFinish,
    {
      color: string;
      metalness: number;
      roughness: number;
      clearcoat: number;
      clearcoatRoughness: number;
      bumpScale: number;
      brushed: boolean;
    }
  >
> = {
  'matte-obsidian': {
    color: '#181a20',
    metalness: 0.25,
    roughness: 0.52,
    clearcoat: 0.08,
    clearcoatRoughness: 0.45,
    bumpScale: 0.0025,
    brushed: false,
  },
  'brushed-aluminum': {
    color: '#c4c9d1',
    metalness: 0.88,
    roughness: 0.26,
    clearcoat: 0.1,
    clearcoatRoughness: 0.28,
    bumpScale: 0.0022,
    brushed: true,
  },
  'industrial-amber': {
    color: '#2a2018',
    metalness: 0.3,
    roughness: 0.48,
    clearcoat: 0.12,
    clearcoatRoughness: 0.38,
    bumpScale: 0.0025,
    brushed: false,
  },
};

function createSeededPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampColorHex(hex: string): string {
  const c = new THREE.Color(hex);
  // Keep luminance within realistic PBR range [0.008, 0.82]
  const minLin = 0.008;
  const maxLin = 0.82;
  c.r = Math.min(maxLin, Math.max(minLin, c.r));
  c.g = Math.min(maxLin, Math.max(minLin, c.g));
  c.b = Math.min(maxLin, Math.max(minLin, c.b));
  return `#${c.getHexString()}`;
}

function createMicroNoiseTexture(brushed: boolean): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const rand = createSeededPrng(brushed ? 0x9b4d71c3 : 0x51a7c3d9);

  if (brushed) {
    // Deterministic horizontal brushed-metal micro-streaks
    const rowBase = new Float32Array(size);
    for (let y = 0; y < size; y++) {
      rowBase[y] = rand();
    }
    for (let y = 0; y < size; y++) {
      let streak = rowBase[y];
      for (let x = 0; x < size; x++) {
        streak = streak * 0.88 + rand() * 0.12;
        const fine = rand() * 0.16;
        // High baseline (208..255) so material.roughness retains true target value
        const val = Math.max(0, Math.min(255, Math.round(208 + (streak * 0.84 + fine) * 47)));
        const idx = (y * size + x) * 4;
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
  } else {
    // Deterministic powder-coat / bead-blasted matte grain
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const coarse = rand();
        const fine = rand();
        const val = Math.max(0, Math.min(255, Math.round(212 + (coarse * 0.6 + fine * 0.4) * 43)));
        const idx = (y * size + x) * 4;
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(brushed ? 3 : 4, 2);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = width * 0.5;
  const hh = height * 0.5;
  const r = Math.min(radius, hw, hh);

  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

function createRoundedRectPath(width: number, height: number, radius: number): THREE.Path {
  const path = new THREE.Path();
  const hw = width * 0.5;
  const hh = height * 0.5;
  const r = Math.min(radius, hw, hh);

  path.moveTo(-hw + r, -hh);
  path.lineTo(hw - r, -hh);
  path.quadraticCurveTo(hw, -hh, hw, -hh + r);
  path.lineTo(hw, hh - r);
  path.quadraticCurveTo(hw, hh, hw - r, hh);
  path.lineTo(-hw + r, hh);
  path.quadraticCurveTo(-hw, hh, -hw, hh - r);
  path.lineTo(-hw, -hh + r);
  path.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return path;
}

function createSingleSegmentGeometry(): THREE.ExtrudeGeometry {
  const hl = SEG_HALF_LEN;
  const ht = SEG_HALF_THICK;
  const sl = hl - ht;

  const shape = new THREE.Shape();
  shape.moveTo(-hl, 0);
  shape.lineTo(-sl, ht);
  shape.lineTo(sl, ht);
  shape.lineTo(hl, 0);
  shape.lineTo(sl, -ht);
  shape.lineTo(-sl, -ht);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: SEG_DEPTH,
    bevelEnabled: true,
    bevelThickness: SEG_BEVEL_THICK,
    bevelSize: SEG_BEVEL_SIZE,
    bevelSegments: 2,
    curveSegments: 2,
  });
  // Center exact Z bounds around 0: [-0.015, +0.015]
  geo.translate(0, 0, -SEG_DEPTH * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function createColonDotGeometry(): THREE.ExtrudeGeometry {
  const shape = createRoundedRectShape(0.068, 0.068, 0.016);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: SEG_DEPTH,
    bevelEnabled: true,
    bevelThickness: SEG_BEVEL_THICK,
    bevelSize: SEG_BEVEL_SIZE,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -SEG_DEPTH * 0.5);
  geo.computeVertexNormals();
  return geo;
}

interface ClockLayout {
  chassisW: number;
  cavityW: number;
  digitXs: readonly number[];
  colonXs: readonly number[];
}

function getClockLayout(format: CountdownFormat): ClockLayout {
  if (format === 'MM:SS') {
    return {
      chassisW: 3.24,
      cavityW: 2.68,
      digitXs: [-0.887, -0.359, 0.359, 0.887],
      colonXs: [0.0],
    };
  }
  return {
    chassisW: 4.48,
    cavityW: 3.92,
    digitXs: [-1.51, -0.982, -0.264, 0.264, 0.982, 1.51],
    colonXs: [-0.623, 0.623],
  };
}

export const DigitalCountdownClock3D: React.FC<DigitalCountdownClock3DProps> = ({
  progress = 0,
  initialSeconds = 3600,
  countdownSpanSeconds = 60,
  format = 'HH:MM:SS',
  urgentThresholdSec = 10,
  accentColor = '#FF2E54',
  urgentColor = '#FF6B00',
  ledIntensity = 2.2,
  chassisFinish = 'matte-obsidian',
  showGlassCover = true,
  showStand = true,
  floatAmplitude = 0.04,
  badgeText,
  pbr,
  materialOverride,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  children,
}) => {
  const layout = useMemo(() => getClockLayout(format), [format]);
  const preset = FINISH_PRESETS[chassisFinish] ?? FINISH_PRESETS['matte-obsidian'];

  // Deterministic timeline evaluation strictly from `progress`
  const clampedProgress = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  const safeSpan = Math.max(0, countdownSpanSeconds);
  const elapsedSec = clampedProgress * safeSpan;
  const remainingSec = Math.max(0, Math.ceil(initialSeconds - elapsedSec));

  const digits = useMemo(() => {
    if (format === 'MM:SS') {
      const totalMinutes = Math.min(99, Math.floor(remainingSec / 60));
      const seconds = remainingSec % 60;
      return [
        Math.floor(totalMinutes / 10),
        totalMinutes % 10,
        Math.floor(seconds / 10),
        seconds % 10,
      ];
    }
    const hours = Math.min(99, Math.floor(remainingSec / 3600));
    const minutes = Math.floor((remainingSec % 3600) / 60);
    const seconds = remainingSec % 60;
    return [
      Math.floor(hours / 10),
      hours % 10,
      Math.floor(minutes / 10),
      minutes % 10,
      Math.floor(seconds / 10),
      seconds % 10,
    ];
  }, [format, remainingSec]);

  // Colon blink pulse (steady ON once countdown reaches 0)
  const colonIsOn = remainingSec === 0 ? true : Math.floor(elapsedSec * 2) % 2 === 0;

  // Urgent state & subtle emphasis pulse
  const isUrgent = remainingSec <= urgentThresholdSec;
  const urgentPulse = isUrgent ? 0.5 + 0.5 * Math.sin(elapsedSec * Math.PI * 4) : 0;
  const activeHex = isUrgent ? urgentColor : accentColor;
  const activeLedIntensity = Math.max(0, ledIntensity) * (isUrgent ? 1.0 + 0.42 * urgentPulse : 1.0);
  const urgentShakeX =
    isUrgent && remainingSec > 0 ? Math.cos(elapsedSec * Math.PI * 12) * 0.006 : 0;
  const urgentShakeY =
    isUrgent && remainingSec > 0 ? Math.sin(elapsedSec * Math.PI * 16) * 0.008 : 0;

  // Closed-loop idle presentation float/tilt (zero at progress = 0 and progress = 1)
  const phase = clampedProgress * Math.PI * 2;
  const safeFloat = Math.max(0, floatAmplitude);
  const floatY = safeFloat > 0 ? Math.sin(phase) * safeFloat : 0;
  const tiltX = safeFloat > 0 ? Math.sin(phase * 2) * (safeFloat * 0.45) : 0;
  const tiltY = safeFloat > 0 ? Math.sin(phase) * (safeFloat * 0.65) : 0;
  const tiltZ = safeFloat > 0 ? Math.sin(phase * 2) * (safeFloat * 0.2) : 0;

  // Procedural deterministic DataTexture for micro-roughness and bump
  const microNoiseTexture = useMemo(
    () => createMicroNoiseTexture(preset.brushed),
    [preset.brushed]
  );

  useEffect(() => {
    return () => {
      microNoiseTexture.dispose();
    };
  }, [microNoiseTexture]);

  // Build shared reusable 3D geometries
  const geometries = useMemo(() => {
    const { chassisW, cavityW } = layout;

    const segment = createSingleSegmentGeometry();
    const colonDot = createColonDotGeometry();

    // Main rear chassis body (core z: -0.24..+0.095, bevel: 0.02 -> outer z: -0.26..+0.115)
    const backShape = createRoundedRectShape(
      chassisW - BACK_BEVEL * 2,
      CHASSIS_H - BACK_BEVEL * 2,
      Math.max(0.02, CHASSIS_OUTER_R - BACK_BEVEL)
    );
    const backBody = new THREE.ExtrudeGeometry(backShape, {
      depth: 0.335,
      bevelEnabled: true,
      bevelThickness: BACK_BEVEL,
      bevelSize: BACK_BEVEL,
      bevelSegments: 3,
      curveSegments: 16,
    });
    backBody.translate(0, 0, -0.24);
    backBody.computeVertexNormals();

    // Front recessed bezel frame with true pierced opening (z: +0.087..+0.280)
    const frontShape = createRoundedRectShape(
      chassisW - FRONT_BEVEL * 2,
      CHASSIS_H - FRONT_BEVEL * 2,
      Math.max(0.02, CHASSIS_OUTER_R - FRONT_BEVEL)
    );
    // Inflate hole by FRONT_BEVEL because ExtrudeGeometry bevel grows inward into holes
    const frontHole = createRoundedRectPath(
      cavityW + FRONT_BEVEL * 2,
      CAVITY_H + FRONT_BEVEL * 2,
      CAVITY_INNER_R + FRONT_BEVEL
    );
    frontShape.holes.push(frontHole);

    const frontBezel = new THREE.ExtrudeGeometry(frontShape, {
      depth: 0.157,
      bevelEnabled: true,
      bevelThickness: FRONT_BEVEL,
      bevelSize: FRONT_BEVEL,
      bevelSegments: 3,
      curveSegments: 16,
    });
    frontBezel.translate(0, 0, 0.105);
    frontBezel.computeVertexNormals();

    // Crisp recessed inner trim ring framing the cavity inside front bezel
    const linerShape = createRoundedRectShape(
      cavityW + 0.032,
      CAVITY_H + 0.032,
      CAVITY_INNER_R + 0.016
    );
    linerShape.holes.push(createRoundedRectPath(cavityW + 0.002, CAVITY_H + 0.002, CAVITY_INNER_R));
    const cavityLiner = new THREE.ExtrudeGeometry(linerShape, {
      depth: 0.135,
      bevelEnabled: false,
      curveSegments: 12,
    });
    cavityLiner.translate(0, 0, 0.115);
    cavityLiner.computeVertexNormals();

    // Dark matte optical backing plate inside the cavity
    const baffleShape = createRoundedRectShape(cavityW + 0.06, CAVITY_H + 0.06, CAVITY_INNER_R);
    const baffle = new THREE.ExtrudeGeometry(baffleShape, {
      depth: 0.016,
      bevelEnabled: false,
      curveSegments: 10,
    });
    baffle.translate(0, 0, BAFFLE_Z - 0.016);
    baffle.computeVertexNormals();

    // Protective flat acrylic glass cover sitting slightly recessed behind bezel lip
    const glassShape = createRoundedRectShape(
      cavityW - 0.008,
      CAVITY_H - 0.008,
      Math.max(0.01, CAVITY_INNER_R - 0.004)
    );
    const glass = new THREE.ExtrudeGeometry(glassShape, {
      depth: GLASS_THICKNESS,
      bevelEnabled: false,
      curveSegments: 12,
    });
    glass.translate(0, 0, GLASS_Z - GLASS_THICKNESS * 0.5);
    glass.computeVertexNormals();

    // Micro-mechanical corner hex screws
    const screwWasher = new THREE.CylinderGeometry(0.044, 0.044, 0.008, 24);
    screwWasher.rotateX(Math.PI / 2);

    const screwHead = new THREE.CylinderGeometry(0.034, 0.036, 0.014, 6);
    screwHead.rotateX(Math.PI / 2);

    const screwSocket = new THREE.CylinderGeometry(0.015, 0.015, 0.009, 6);
    screwSocket.rotateX(Math.PI / 2);

    // Side cooling vent louvers
    const ventSlot = new THREE.BoxGeometry(0.014, 0.022, 0.2);

    // Rubberized base pads resting precisely on BASE_FLOOR_Y (-0.85)
    const rubberFoot = new THREE.CylinderGeometry(0.085, 0.095, 0.04, 24);

    // Rear wall-mount backplate & bosses
    const mountPlate = new THREE.BoxGeometry(chassisW * 0.42, CHASSIS_H * 0.46, 0.018);
    const mountBoss = new THREE.CylinderGeometry(0.055, 0.06, 0.024, 20);
    mountBoss.rotateX(Math.PI / 2);

    // Rear angled kickstand elements (connecting hinge at z=-0.28, y=-0.22 to floor z=-0.64, y=-0.815)
    const dx = 0;
    const dy = -0.815 - -0.22; // -0.595
    const dz = -0.64 - -0.28; // -0.36
    const standArmLen = Math.hypot(dx, dy, dz);
    const standArm = new THREE.BoxGeometry(0.08, standArmLen, 0.042);

    const standHinge = new THREE.CylinderGeometry(0.048, 0.048, 0.13, 20);
    standHinge.rotateZ(Math.PI / 2);

    const standBarLen = chassisW * 0.56 + 0.16;
    const standCrossbar = new THREE.CylinderGeometry(0.032, 0.032, standBarLen, 20);
    standCrossbar.rotateZ(Math.PI / 2);

    const standRearFoot = new THREE.CylinderGeometry(0.045, 0.045, 0.12, 20);
    standRearFoot.rotateZ(Math.PI / 2);

    // Top optional hardware badge rail (carrier pill)
    const badgeW = Math.min(chassisW * 0.42, 1.56);
    const badgeShape = createRoundedRectShape(badgeW, 0.12, 0.045);
    const badgeCarrier = new THREE.ExtrudeGeometry(badgeShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: 10,
    });
    badgeCarrier.translate(0, 0, -0.045);
    badgeCarrier.computeVertexNormals();

    const badgePip = new THREE.SphereGeometry(0.018, 12, 12);

    return {
      segment,
      colonDot,
      backBody,
      frontBezel,
      cavityLiner,
      baffle,
      glass,
      screwWasher,
      screwHead,
      screwSocket,
      ventSlot,
      rubberFoot,
      mountPlate,
      mountBoss,
      standArm,
      standHinge,
      standCrossbar,
      standRearFoot,
      badgeCarrier,
      badgePip,
    };
  }, [layout]);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((geo) => geo.dispose());
    };
  }, [geometries]);

  // Build internal PBR materials
  const chassisMaterial = useMemo(() => {
    return new THREE.MeshPhysicalMaterial({
      color: clampColorHex(preset.color),
      metalness: preset.metalness,
      roughness: preset.roughness,
      clearcoat: preset.clearcoat,
      clearcoatRoughness: preset.clearcoatRoughness,
      map: pbr?.map ?? null,
      normalMap: pbr?.normalMap ?? null,
      roughnessMap: pbr?.roughnessMap ?? microNoiseTexture,
      metalnessMap: pbr?.metalnessMap ?? null,
      aoMap: pbr?.aoMap ?? null,
      displacementMap: pbr?.displacementMap ?? null,
      bumpMap: pbr?.normalMap ? null : microNoiseTexture,
      bumpScale: preset.bumpScale,
    });
  }, [preset, pbr, microNoiseTexture]);

  useEffect(() => {
    return () => {
      chassisMaterial.dispose();
    };
  }, [chassisMaterial]);

  const staticMaterials = useMemo(() => {
    const baffle = new THREE.MeshStandardMaterial({
      color: '#16181d',
      roughness: 0.92,
      metalness: 0.08,
    });

    const cavityLiner = new THREE.MeshStandardMaterial({
      color: '#1d2028',
      roughness: 0.42,
      metalness: 0.65,
    });

    const hardwareMetal = new THREE.MeshStandardMaterial({
      color: '#b8bec7',
      metalness: 0.9,
      roughness: 0.24,
    });

    const rubber = new THREE.MeshStandardMaterial({
      color: '#1b1d22',
      metalness: 0.04,
      roughness: 0.88,
    });

    const darkRecess = new THREE.MeshStandardMaterial({
      color: '#16181d',
      metalness: 0.18,
      roughness: 0.82,
    });

    const ledOff = new THREE.MeshStandardMaterial({
      color: '#1f232b',
      roughness: 0.7,
      metalness: 0.1,
    });

    const glass = new THREE.MeshPhysicalMaterial({
      color: '#dce6ef',
      transmission: 0.9,
      ior: 1.49,
      roughness: 0.06,
      thickness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.96,
      reflectivity: 0.65,
    });

    const ledOn = new THREE.MeshStandardMaterial({
      color: '#ff2e54',
      emissive: '#ff2e54',
      emissiveIntensity: 2.2,
      roughness: 0.18,
      metalness: 0.05,
      toneMapped: false,
    });

    const badgePip = new THREE.MeshStandardMaterial({
      color: '#ff2e54',
      emissive: '#ff2e54',
      emissiveIntensity: 1.6,
      roughness: 0.2,
      metalness: 0.05,
      toneMapped: false,
    });

    return {
      baffle,
      cavityLiner,
      hardwareMetal,
      rubber,
      darkRecess,
      ledOff,
      glass,
      ledOn,
      badgePip,
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(staticMaterials).forEach((mat) => mat.dispose());
    };
  }, [staticMaterials]);

  // Synchronize emissive LED color & intensity deterministically before render pass
  staticMaterials.ledOn.color.set(activeHex);
  staticMaterials.ledOn.emissive.set(activeHex);
  staticMaterials.ledOn.emissiveIntensity = activeLedIntensity;

  staticMaterials.badgePip.color.set(activeHex);
  staticMaterials.badgePip.emissive.set(activeHex);
  staticMaterials.badgePip.emissiveIntensity = Math.max(0.8, activeLedIntensity * 0.65);

  // Never dispose external materialOverride
  const activeChassisMat = materialOverride ?? chassisMaterial;

  // Derived fixture coordinates
  const screwX = layout.chassisW * 0.5 - 0.14;
  const screwY = CHASSIS_H * 0.5 - 0.12;
  const screwCoords: readonly [number, number][] = [
    [-screwX, screwY],
    [screwX, screwY],
    [-screwX, -screwY],
    [screwX, -screwY],
  ];

  const ventYs = [-0.36, -0.22, -0.08, 0.06, 0.2, 0.34];
  const standArmX = layout.chassisW * 0.28;
  const standMidY = (-0.22 + -0.815) * 0.5;
  const standMidZ = (-0.28 + -0.64) * 0.5;
  const standTiltAngle = Math.atan2(-0.64 - -0.28, -0.815 - -0.22);

  const showTopBadgeSlot = Boolean(
    (typeof badgeText === 'string' && badgeText.trim().length > 0) || children
  );

  return (
    <group
      name="DigitalCountdownClock3D"
      position={position}
      rotation={rotation}
      scale={scale}
    >
      {/* Closed-loop float/tilt + urgent micro-emphasis wrapper */}
      <group
        position={[urgentShakeX, floatY + urgentShakeY, 0]}
        rotation={[tiltX, tiltY, tiltZ]}
      >
        {/* 1. Chassis & Micro-Mechanical Details */}
        <group name="ChassisGroup">
          {/* Main rear machined body */}
          <mesh
            name="ChassisBackBody"
            geometry={geometries.backBody}
            material={activeChassisMat}
            castShadow
            receiveShadow
          />

          {/* Front recessed bezel frame with pierced cavity */}
          <mesh
            name="ChassisFrontBezel"
            geometry={geometries.frontBezel}
            material={activeChassisMat}
            castShadow
            receiveShadow
          />

          {/* Inner chamfered liner lining the cavity walls */}
          <mesh
            name="CavityInnerLiner"
            geometry={geometries.cavityLiner}
            material={staticMaterials.cavityLiner}
            receiveShadow
          />

          {/* Matte light-absorbing optical backing plate */}
          <mesh
            name="OpticalBackingPlate"
            geometry={geometries.baffle}
            material={staticMaterials.baffle}
            receiveShadow
          />

          {/* 4 corner micro hex socket screws */}
          {screwCoords.map(([sx, sy], i) => (
            <group key={`screw-${i}`} position={[sx, sy, FRONT_FACE_Z]}>
              <mesh
                geometry={geometries.screwWasher}
                material={staticMaterials.darkRecess}
                position={[0, 0, -0.001]}
              />
              <mesh
                geometry={geometries.screwHead}
                material={staticMaterials.hardwareMetal}
                position={[0, 0, 0.005]}
                castShadow
              />
              <mesh
                geometry={geometries.screwSocket}
                material={staticMaterials.darkRecess}
                position={[0, 0, 0.009]}
              />
            </group>
          ))}

          {/* Left & right cooling vent louvers */}
          {([-1, 1] as const).map((side) =>
            ventYs.map((vy, idx) => (
              <mesh
                key={`vent-${side}-${idx}`}
                geometry={geometries.ventSlot}
                material={staticMaterials.darkRecess}
                position={[side * (layout.chassisW * 0.5 - 0.004), vy, -0.06]}
              />
            ))
          )}

          {/* Rear wall-mount backplate & corner bosses */}
          <group name="MountBackplateGroup" position={[0, 0, REAR_FACE_Z - 0.009]}>
            <mesh
              geometry={geometries.mountPlate}
              material={staticMaterials.cavityLiner}
              castShadow
              receiveShadow
            />
            {(
              [
                [-0.45, 0.24],
                [0.45, 0.24],
                [-0.45, -0.24],
                [0.45, -0.24],
              ] as const
            ).map(([bx, by], i) => (
              <mesh
                key={`boss-${i}`}
                geometry={geometries.mountBoss}
                material={staticMaterials.hardwareMetal}
                position={[bx, by, -0.008]}
              />
            ))}
          </group>

          {/* Bottom chassis rubber pads */}
          {([-1, 1] as const).map((side) => (
            <mesh
              key={`foot-${side}`}
              name={`FrontRubberFoot_${side > 0 ? 'R' : 'L'}`}
              geometry={geometries.rubberFoot}
              material={staticMaterials.rubber}
              position={[side * (layout.chassisW * 0.5 - 0.45), BASE_FLOOR_Y + 0.02, 0.02]}
              castShadow
              receiveShadow
            />
          ))}

          {/* Optional rear angled kickstand */}
          {showStand && (
            <group name="RearStandGroup">
              {([-1, 1] as const).map((side) => (
                <React.Fragment key={`stand-leg-${side}`}>
                  <mesh
                    geometry={geometries.standHinge}
                    material={staticMaterials.hardwareMetal}
                    position={[side * standArmX, -0.22, -0.28]}
                    castShadow
                  />
                  <mesh
                    geometry={geometries.standArm}
                    material={staticMaterials.hardwareMetal}
                    position={[side * standArmX, standMidY, standMidZ]}
                    rotation={[-standTiltAngle, 0, 0]}
                    castShadow
                    receiveShadow
                  />
                  <mesh
                    geometry={geometries.standRearFoot}
                    material={staticMaterials.rubber}
                    position={[side * standArmX, BASE_FLOOR_Y + 0.045, -0.64]}
                    castShadow
                    receiveShadow
                  />
                </React.Fragment>
              ))}
              <mesh
                geometry={geometries.standCrossbar}
                material={staticMaterials.hardwareMetal}
                position={[0, BASE_FLOOR_Y + 0.045, -0.64]}
                castShadow
                receiveShadow
              />
            </group>
          )}
        </group>

        {/* 2. True 3D 7-Segment LED Array & Colons */}
        <group name="SevenSegmentArray" position={[0, 0, DIGIT_Z]}>
          {digits.map((digitVal, dIdx) => {
            const mask = DIGIT_SEGMENTS[digitVal] ?? DIGIT_SEGMENTS[0];
            const dx = layout.digitXs[dIdx];
            return (
              <group key={`digit-${dIdx}`} name={`Digit_${dIdx}`} position={[dx, 0, 0]}>
                {SEGMENT_TRANSFORMS.map(([sx, sy, rotZ], sIdx) => {
                  const isOn = mask[sIdx] === 1;
                  return (
                    <mesh
                      key={`seg-${dIdx}-${sIdx}`}
                      geometry={geometries.segment}
                      material={isOn ? staticMaterials.ledOn : staticMaterials.ledOff}
                      position={[sx, sy, 0]}
                      rotation={[0, 0, rotZ]}
                      castShadow={!isOn}
                      receiveShadow
                    />
                  );
                })}
              </group>
            );
          })}

          {layout.colonXs.map((cx, cIdx) => (
            <group key={`colon-${cIdx}`} name={`Colon_${cIdx}`} position={[cx, 0, 0]}>
              <mesh
                geometry={geometries.colonDot}
                material={colonIsOn ? staticMaterials.ledOn : staticMaterials.ledOff}
                position={[0, 0.135, 0]}
                castShadow={!colonIsOn}
                receiveShadow
              />
              <mesh
                geometry={geometries.colonDot}
                material={colonIsOn ? staticMaterials.ledOn : staticMaterials.ledOff}
                position={[0, -0.135, 0]}
                castShadow={!colonIsOn}
                receiveShadow
              />
            </group>
          ))}
        </group>

        {/* 3. Protective Recessed Front Acrylic / Glass Cover */}
        {showGlassCover && (
          <mesh
            name="FrontGlassCover"
            geometry={geometries.glass}
            material={staticMaterials.glass}
            receiveShadow
          />
        )}

        {/* 4. Optional Top Badge Rail / Socket (`topTagAnchor`) */}
        <group name="TopBadgeSlot" position={[0, CHASSIS_H * 0.5, 0.04]}>
          {showTopBadgeSlot && (
            <group position={[0, 0.06, 0]}>
              <mesh
                name="TopBadgeCarrier"
                geometry={geometries.badgeCarrier}
                material={staticMaterials.cavityLiner}
                castShadow
                receiveShadow
              />
              <mesh
                name="TopBadgeStatusPip"
                geometry={geometries.badgePip}
                material={staticMaterials.badgePip}
                position={[-Math.min(layout.chassisW * 0.42, 1.56) * 0.5 + 0.09, 0, 0.052]}
              />
            </group>
          )}
          {children && (
            <group name="TopTagAnchorChildren" position={[0, 0.06, 0.06]}>
              {children}
            </group>
          )}
        </group>
      </group>
    </group>
  );
};

export default DigitalCountdownClock3D;