/**
 * ShoppingCart3DStage.tsx
 * ----------------------------------------------------------------------------
 * Tier: tier-1-universal (CAPITAL-RESOURCES SSOT)
 * Laws:
 *  - Zero <Canvas>
 *  - Zero GSAP
 *  - Zero Brand IP
 *  - Zero THREE.Clock / Math.random() / Date.now()
 *  - Full deterministic animation driven solely by `progress`
 *  - Complete GPU resource disposal for all internally created resources
 *
 * Sandwich Layering Architecture:
 *  1. Cart_BackAssembly   -> U-chassis, casters + spinning wheels, rear uprights,
 *                            push handle grip, folding child seat, basket floor,
 *                            rear grille wall, and back half (s <= 0.5) of sides.
 *  2. Cart_ProductSlot    -> Positioned at [0, basketFloorY, 0.05]. Holds
 *                            transparent cutout `productImages` (with aspect
 *                            ratio preservation, SRGBColorSpace, alphaTest 0.06,
 *                            per-item ContactShadow disc) and/or `children`.
 *  3. Cart_FrontAssembly  -> Front half (s >= 0.5) of sides, bowed 3D front wire
 *                            grille (vertical rods + curved horizontal tubes +
 *                            intersection weld beads), and corner bumpers.
 */

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

// -----------------------------------------------------------------------------
// Public Types
// -----------------------------------------------------------------------------

export interface Pbr6Slot {
  map?: THREE.Texture | null;
  normalMap?: THREE.Texture | null;
  roughnessMap?: THREE.Texture | null;
  metalnessMap?: THREE.Texture | null;
  aoMap?: THREE.Texture | null;
  emissiveMap?: THREE.Texture | null;
}

export type CartFrameFinish = 'chrome' | 'matte-obsidian' | 'champagne-steel';

export interface CartProductImage {
  url: string;
  position?: [number, number, number];
  scale?: number;
  rotationY?: number;
}

export interface ShoppingCart3DStageProps {
  /** Deterministic timeline progress driving wheel rotation (`wheelSpin = progress * Math.PI * 4`). */
  progress?: number;
  /** Surface finish preset for the steel frame and wire mesh. */
  frameFinish?: CartFrameFinish;
  /** Optional cutout product images placed inside the basket sandwich slot. */
  productImages?: CartProductImage[];
  /** Optional 3D product children mounted inside Cart_ProductSlot. */
  children?: React.ReactNode;
  /** Optional 6-slot PBR texture override for the primary metallic frame. */
  pbr?: Pbr6Slot;
  /** Optional full material override for primary metallic frame and wires (externally owned). */
  materialOverride?: THREE.Material;
  /** Toggle grounded contact shadow beneath the cart wheelbase. */
  showFloorShadow?: boolean;
  /** Optional caster swivel angle in radians (default 0, strictly deterministic). */
  casterYaw?: number;
  /** Optional world position / rotation / uniform scale convenience props. */
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  name?: string;
}

// -----------------------------------------------------------------------------
// Parametric Dimensions (meters, Right-Handed Y-Up, +Z Front, -Z Rear)
// -----------------------------------------------------------------------------

const CART_DIMS = {
  // Wheels & lower chassis
  wheelRadius: 0.062,
  wheelWidth: 0.032,
  wheelRearZ: -0.34,
  wheelFrontZ: 0.34,
  casterTrailOffset: 0.028,
  chassisY: 0.165,
  chassisRearZ: -0.36,
  chassisFrontZ: 0.38,
  chassisFrontApexZ: 0.46,
  chassisRearHalfW: 0.255,
  chassisFrontHalfW: 0.215,
  mainTubeRadius: 0.0145,
  rimTubeRadius: 0.0105,

  // Basket 8-corner frustum
  floorRearY: 0.455,
  floorFrontY: 0.468,
  floorRearZ: -0.36,
  floorFrontZ: 0.44,
  floorRearHalfW: 0.265,
  floorFrontHalfW: 0.215,

  topRearY: 0.905,
  topFrontY: 0.865,
  topRearZ: -0.39,
  topFrontZ: 0.49,
  topRearHalfW: 0.285,
  topFrontHalfW: 0.232,

  // Front grille gentle industrial outward bow along +Z
  frontBow: 0.008,

  // Push handle
  handleY: 0.995,
  handleZ: -0.505,
  handleHalfW: 0.285,
  handleGripHalfLen: 0.252,
  handleGripRadius: 0.0185,

  // Wire rod radii
  structuralRibRadius: 0.0042,
  wireRadius: 0.0028,
  weldBeadRadius: 0.0043,

  // Product slot anchor (exact floor height at z = 0.05)
  slotPos: [0, 0.462, 0.05] as [number, number, number],
  defaultProductHeight: 0.31,
} as const;

const CORNERS = {
  blBot: new THREE.Vector3(-CART_DIMS.floorRearHalfW, CART_DIMS.floorRearY, CART_DIMS.floorRearZ),
  brBot: new THREE.Vector3(CART_DIMS.floorRearHalfW, CART_DIMS.floorRearY, CART_DIMS.floorRearZ),
  flBot: new THREE.Vector3(-CART_DIMS.floorFrontHalfW, CART_DIMS.floorFrontY, CART_DIMS.floorFrontZ),
  frBot: new THREE.Vector3(CART_DIMS.floorFrontHalfW, CART_DIMS.floorFrontY, CART_DIMS.floorFrontZ),
  blTop: new THREE.Vector3(-CART_DIMS.topRearHalfW, CART_DIMS.topRearY, CART_DIMS.topRearZ),
  brTop: new THREE.Vector3(CART_DIMS.topRearHalfW, CART_DIMS.topRearY, CART_DIMS.topRearZ),
  flTop: new THREE.Vector3(-CART_DIMS.topFrontHalfW, CART_DIMS.topFrontY, CART_DIMS.topFrontZ),
  frTop: new THREE.Vector3(CART_DIMS.topFrontHalfW, CART_DIMS.topFrontY, CART_DIMS.topFrontZ),
};

const FINISH_PRESETS: Record<
  CartFrameFinish,
  { color: string; metalness: number; roughness: number; envMapIntensity: number; clearcoat: number }
> = {
  chrome: {
    color: '#d4d8de',
    metalness: 0.94,
    roughness: 0.19,
    envMapIntensity: 1.25,
    clearcoat: 0.12,
  },
  'matte-obsidian': {
    color: '#20242b',
    metalness: 0.72,
    roughness: 0.36,
    envMapIntensity: 1.0,
    clearcoat: 0.06,
  },
  'champagne-steel': {
    color: '#c9bba4',
    metalness: 0.9,
    roughness: 0.24,
    envMapIntensity: 1.18,
    clearcoat: 0.1,
  },
};

// -----------------------------------------------------------------------------
// Deterministic Pure Helpers (Zero Math.random)
// -----------------------------------------------------------------------------

function hash2D(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function bilerpVec3(
  p00: THREE.Vector3,
  p10: THREE.Vector3,
  p01: THREE.Vector3,
  p11: THREE.Vector3,
  u: number,
  v: number,
  target: THREE.Vector3
): THREE.Vector3 {
  const a0 = (1 - u) * (1 - v);
  const a1 = u * (1 - v);
  const a2 = (1 - u) * v;
  const a3 = u * v;
  return target.set(
    p00.x * a0 + p10.x * a1 + p01.x * a2 + p11.x * a3,
    p00.y * a0 + p10.y * a1 + p01.y * a2 + p11.y * a3,
    p00.z * a0 + p10.z * a1 + p01.z * a2 + p11.z * a3
  );
}

function frontGrillePoint(u: number, v: number, target: THREE.Vector3): THREE.Vector3 {
  bilerpVec3(CORNERS.flBot, CORNERS.frBot, CORNERS.flTop, CORNERS.frTop, u, v, target);
  // Smooth parabolic bow outward along +Z (max at u = 0.5)
  target.z += 4 * u * (1 - u) * CART_DIMS.frontBow;
  return target;
}

function chassisRailHalfWAtZ(z: number): number {
  const t =
    (z - CART_DIMS.chassisRearZ) / (CART_DIMS.chassisFrontZ - CART_DIMS.chassisRearZ);
  return THREE.MathUtils.lerp(CART_DIMS.chassisRearHalfW, CART_DIMS.chassisFrontHalfW, t);
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);

function composeRodMatrix(p1: THREE.Vector3, p2: THREE.Vector3, radius: number): THREE.Matrix4 {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const length = dir.length();
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  const quat = new THREE.Quaternion();
  if (length > 1e-6) {
    dir.normalize();
    quat.setFromUnitVectors(UP_AXIS, dir);
  }
  const scale = new THREE.Vector3(radius, length, radius);
  return new THREE.Matrix4().compose(mid, quat, scale);
}

function composeBeadMatrix(p: THREE.Vector3, radius: number): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    p.clone(),
    new THREE.Quaternion(),
    new THREE.Vector3(radius, radius * 0.86, radius)
  );
}

// -----------------------------------------------------------------------------
// Procedural Deterministic CanvasTexture Builders
// -----------------------------------------------------------------------------

function createBrushedMetalBumpTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const rowBias = (hash2D(0.7, y * 1.13) - 0.5) * 44;
    for (let x = 0; x < size; x++) {
      const fine = (hash2D(x * 0.25, y * 2.17) - 0.5) * 16;
      const wave = Math.sin((x / size) * Math.PI * 6 + y * 0.14) * 6;
      const v = Math.max(0, Math.min(255, Math.round(128 + rowBias + fine + wave)));
      const idx = (y * size + x) * 4;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.needsUpdate = true;
  return tex;
}

function createPolymerStippleBumpTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n1 = hash2D(x * 1.37, y * 1.71);
      const n2 = hash2D(Math.floor(x / 2) * 3.1, Math.floor(y / 2) * 2.3);
      const v = Math.max(0, Math.min(255, Math.round(92 + n1 * 50 + n2 * 40)));
      const idx = (y * size + x) * 4;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.needsUpdate = true;
  return tex;
}

function createRadialShadowTexture(softness = 0.72): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, `rgba(10, 14, 22, ${softness})`);
  grad.addColorStop(0.38, `rgba(10, 14, 22, ${softness * 0.58})`);
  grad.addColorStop(0.72, `rgba(10, 14, 22, ${softness * 0.16})`);
  grad.addColorStop(1.0, 'rgba(10, 14, 22, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createCartFloorShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = 256;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, w, h);

  // Broad ambient shadow under basket footprint
  ctx.save();
  ctx.translate(w * 0.5, h * 0.52);
  ctx.scale(1.0, 1.45);
  const bodyGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, w * 0.44);
  bodyGrad.addColorStop(0.0, 'rgba(12, 16, 24, 0.34)');
  bodyGrad.addColorStop(0.55, 'rgba(12, 16, 24, 0.16)');
  bodyGrad.addColorStop(1.0, 'rgba(12, 16, 24, 0.0)');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Four darker grounded tire contact spots
  const spots = [
    { u: 0.25, v: 0.22 }, // rear left
    { u: 0.75, v: 0.22 }, // rear right
    { u: 0.29, v: 0.78 }, // front left
    { u: 0.71, v: 0.78 }, // front right
  ];
  for (const s of spots) {
    const cx = s.u * w;
    const cy = s.v * h;
    const r = 24;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
    g.addColorStop(0.0, 'rgba(6, 9, 14, 0.62)');
    g.addColorStop(0.5, 'rgba(6, 9, 14, 0.26)');
    g.addColorStop(1.0, 'rgba(6, 9, 14, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// -----------------------------------------------------------------------------
// Instanced Static Helper Component
// -----------------------------------------------------------------------------

interface StaticInstancedProps {
  name: string;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  matrices: THREE.Matrix4[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}

const StaticInstanced: React.FC<StaticInstancedProps> = ({
  name,
  geometry,
  material,
  matrices,
  castShadow = true,
  receiveShadow = true,
}) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < matrices.length; i++) {
      mesh.setMatrixAt(i, matrices[i]);
    }
    mesh.count = matrices.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices]);

  if (matrices.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      name={name}
      args={[geometry, material, matrices.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      frustumCulled={false}
    />
  );
};

// -----------------------------------------------------------------------------
// Cutout Product Image Plane + Grounded ContactShadow
// -----------------------------------------------------------------------------

interface ProductImagePlaneProps {
  item: CartProductImage;
  index: number;
  shadowGeometry: THREE.BufferGeometry;
  shadowTexture: THREE.Texture | null;
}

const ProductImagePlane: React.FC<ProductImagePlaneProps> = ({
  item,
  index,
  shadowGeometry,
  shadowTexture,
}) => {
  const [loaded, setLoaded] = useState<{ texture: THREE.Texture; aspect: number } | null>(null);

  useEffect(() => {
    if (!item.url) {
      setLoaded(null);
      return;
    }

    let cancelled = false;
    let ownedTex: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    loader.load(
      item.url,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        tex.needsUpdate = true;
        ownedTex = tex;
        const img = tex.image as HTMLImageElement | ImageBitmap | undefined;
        const w =
          img && 'naturalWidth' in img
            ? img.naturalWidth
            : img && 'width' in img
              ? img.width
              : 1;
        const h =
          img && 'naturalHeight' in img
            ? img.naturalHeight
            : img && 'height' in img
              ? img.height
              : 1;
        const aspect = h > 0 ? w / h : 1;
        setLoaded({ texture: tex, aspect });
      },
      undefined,
      () => {
        if (!cancelled) setLoaded(null);
      }
    );

    return () => {
      cancelled = true;
      if (ownedTex) {
        ownedTex.dispose();
        ownedTex = null;
      }
    };
  }, [item.url]);

  const planeMat = useMemo(() => {
    if (!loaded) return null;
    return new THREE.MeshBasicMaterial({
      map: loaded.texture,
      transparent: true,
      alphaTest: 0.06,
      depthWrite: true,
      depthTest: true,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
  }, [loaded]);

  useEffect(() => {
    return () => {
      planeMat?.dispose();
    };
  }, [planeMat]);

  const shadowMat = useMemo(() => {
    if (!shadowTexture) return null;
    return new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
  }, [shadowTexture]);

  useEffect(() => {
    return () => {
      shadowMat?.dispose();
    };
  }, [shadowMat]);

  if (!loaded || !planeMat) return null;

  const scale = item.scale ?? 1;
  const height = CART_DIMS.defaultProductHeight * scale;
  const width = height * loaded.aspect;
  const pos = item.position ?? [0, 0, 0];
  const rotY = item.rotationY ?? 0;

  return (
    <group
      name={`Cart_ProductImage_${index}`}
      position={[pos[0], pos[1], pos[2]]}
      rotation={[0, rotY, 0]}
    >
      {/* ContactShadow disc beneath product */}
      {shadowMat && (
        <mesh
          name={`Cart_ProductContactShadow_${index}`}
          geometry={shadowGeometry}
          material={shadowMat}
          position={[0, 0.004, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[Math.max(width * 0.82, 0.12), Math.max(width * 0.56, 0.09), 1]}
          renderOrder={1}
        />
      )}

      {/* Alpha-cutout product billboard plane */}
      <mesh
        position={[0, height * 0.5, 0]}
        material={planeMat}
        renderOrder={2}
      >
        <planeGeometry args={[width, height]} />
      </mesh>
    </group>
  );
};

// -----------------------------------------------------------------------------
// Main Component
// -----------------------------------------------------------------------------

export const ShoppingCart3DStage: React.FC<ShoppingCart3DStageProps> = ({
  progress = 0,
  frameFinish = 'chrome',
  productImages,
  children,
  pbr,
  materialOverride,
  showFloorShadow = true,
  casterYaw = 0,
  position,
  rotation,
  scale,
  name = 'ShoppingCart3DStage',
}) => {
  // Deterministic wheel spin driven strictly by progress
  const wheelSpin = progress * Math.PI * 4;

  // ---------------------------------------------------------------------------
  // Procedural Textures (Internally Owned & Disposed)
  // ---------------------------------------------------------------------------
  const proceduralTextures = useMemo(() => {
    return {
      brushedBump: createBrushedMetalBumpTexture(),
      polymerBump: createPolymerStippleBumpTexture(),
      floorShadow: createCartFloorShadowTexture(),
      productShadow: createRadialShadowTexture(0.68),
    };
  }, []);

  useEffect(() => {
    return () => {
      proceduralTextures.brushedBump?.dispose();
      proceduralTextures.polymerBump?.dispose();
      proceduralTextures.floorShadow?.dispose();
      proceduralTextures.productShadow?.dispose();
    };
  }, [proceduralTextures]);

  // ---------------------------------------------------------------------------
  // Materials (Internally Owned & Disposed; never dispose external overrides)
  // ---------------------------------------------------------------------------
  const materials = useMemo(() => {
    const preset = FINISH_PRESETS[frameFinish] ?? FINISH_PRESETS.chrome;
    const safeRoughness = Math.max(0.08, preset.roughness);

    const frameSteel = new THREE.MeshPhysicalMaterial({
      color: preset.color,
      metalness: preset.metalness,
      roughness: safeRoughness,
      envMapIntensity: preset.envMapIntensity,
      clearcoat: preset.clearcoat,
      clearcoatRoughness: 0.28,
      map: pbr?.map ?? null,
      normalMap: pbr?.normalMap ?? null,
      roughnessMap: pbr?.roughnessMap ?? null,
      metalnessMap: pbr?.metalnessMap ?? null,
      aoMap: pbr?.aoMap ?? null,
      emissiveMap: pbr?.emissiveMap ?? null,
      bumpMap: pbr?.normalMap ? null : proceduralTextures.brushedBump,
      bumpScale: pbr?.normalMap ? 0 : 0.00055,
    });

    const polymer = new THREE.MeshPhysicalMaterial({
      color: '#252930',
      roughness: 0.54,
      metalness: 0.0,
      clearcoat: 0.08,
      clearcoatRoughness: 0.45,
      envMapIntensity: 0.72,
      bumpMap: proceduralTextures.polymerBump,
      bumpScale: 0.00085,
    });

    const polymerAccent = new THREE.MeshPhysicalMaterial({
      color: '#323944',
      roughness: 0.52,
      metalness: 0.0,
      clearcoat: 0.08,
      clearcoatRoughness: 0.42,
      envMapIntensity: 0.78,
      bumpMap: proceduralTextures.polymerBump,
      bumpScale: 0.00075,
    });

    const tireRubber = new THREE.MeshStandardMaterial({
      color: '#181a1f',
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.52,
      bumpMap: proceduralTextures.polymerBump,
      bumpScale: 0.0006,
    });

    const wheelRimSteel = new THREE.MeshStandardMaterial({
      color: '#b8bec7',
      metalness: 0.88,
      roughness: 0.25,
      envMapIntensity: 1.15,
    });

    const casterHardware = new THREE.MeshStandardMaterial({
      color: '#8d949e',
      metalness: 0.85,
      roughness: 0.3,
      envMapIntensity: 1.08,
    });

    const floorShadowMat = new THREE.MeshBasicMaterial({
      map: proceduralTextures.floorShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    });

    return {
      frameSteel,
      polymer,
      polymerAccent,
      tireRubber,
      wheelRimSteel,
      casterHardware,
      floorShadowMat,
    };
  }, [frameFinish, pbr, proceduralTextures]);

  useEffect(() => {
    return () => {
      materials.frameSteel.dispose();
      materials.polymer.dispose();
      materials.polymerAccent.dispose();
      materials.tireRubber.dispose();
      materials.wheelRimSteel.dispose();
      materials.casterHardware.dispose();
      materials.floorShadowMat.dispose();
    };
  }, [materials]);

  const activeFrameMaterial = materialOverride ?? materials.frameSteel;

  // ---------------------------------------------------------------------------
  // Geometries & Instanced Wire Matrices (Pure Memoized + Disposed)
  // ---------------------------------------------------------------------------
  const geo = useMemo(() => {
    const disposables: THREE.BufferGeometry[] = [];
    const track = <T extends THREE.BufferGeometry>(g: T): T => {
      disposables.push(g);
      return g;
    };

    const D = CART_DIMS;

    // Shared unit primitives for instancing
    const unitRod = track(new THREE.CylinderGeometry(1, 1, 1, 10, 1));
    const unitBead = track(new THREE.SphereGeometry(1, 8, 6));
    const unitShadowPlane = track(new THREE.PlaneGeometry(1, 1));

    // ---- 1. Lower U-Chassis & Continuous Handle Frame Tubes ----
    const chassisCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-D.chassisRearHalfW, D.chassisY, D.chassisRearZ),
        new THREE.Vector3(-D.chassisFrontHalfW, D.chassisY, D.chassisFrontZ),
        new THREE.Vector3(-D.chassisFrontHalfW * 0.72, D.chassisY, D.chassisFrontApexZ - 0.015),
        new THREE.Vector3(0, D.chassisY, D.chassisFrontApexZ),
        new THREE.Vector3(D.chassisFrontHalfW * 0.72, D.chassisY, D.chassisFrontApexZ - 0.015),
        new THREE.Vector3(D.chassisFrontHalfW, D.chassisY, D.chassisFrontZ),
        new THREE.Vector3(D.chassisRearHalfW, D.chassisY, D.chassisRearZ),
      ],
      false,
      'centripetal',
      0.25
    );
    const lowerUFrame = track(new THREE.TubeGeometry(chassisCurve, 64, D.mainTubeRadius, 14, false));

    // Continuous Left & Right Rear Uprights sweeping into Push Handle Bar
    const makeUprightTube = (side: -1 | 1) => {
      const curve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(side * D.chassisRearHalfW, D.chassisY, D.chassisRearZ),
          new THREE.Vector3(side * (D.chassisRearHalfW + 0.008), 0.36, -0.362),
          new THREE.Vector3(side * D.floorRearHalfW, D.floorRearY, D.floorRearZ),
          new THREE.Vector3(side * 0.278, 0.72, -0.378),
          new THREE.Vector3(side * D.topRearHalfW, D.topRearY, D.topRearZ),
          new THREE.Vector3(side * D.topRearHalfW, D.handleY - 0.015, D.handleZ + 0.03),
          new THREE.Vector3(side * D.handleHalfW, D.handleY, D.handleZ),
        ],
        false,
        'centripetal',
        0.25
      );
      return track(new THREE.TubeGeometry(curve, 48, D.mainTubeRadius, 14, false));
    };
    const leftUpright = makeUprightTube(-1);
    const rightUpright = makeUprightTube(1);

    // Handle inner chrome bar & outer polymer grip sleeve + end collars
    const handleBar = track(
      new THREE.CylinderGeometry(D.mainTubeRadius * 0.96, D.mainTubeRadius * 0.96, D.handleHalfW * 2, 16)
    );
    handleBar.rotateZ(Math.PI / 2);

    const handleGripSleeve = track(
      new THREE.CylinderGeometry(D.handleGripRadius, D.handleGripRadius, D.handleGripHalfLen * 2, 24)
    );
    handleGripSleeve.rotateZ(Math.PI / 2);

    const handleCollar = track(
      new THREE.CylinderGeometry(D.handleGripRadius * 1.12, D.handleGripRadius * 0.96, 0.018, 20)
    );
    handleCollar.rotateZ(Math.PI / 2);

    // Handle elbow corner plugs
    const handleElbowCap = track(new THREE.SphereGeometry(D.mainTubeRadius * 1.03, 14, 12));

    // Lower chassis rear & mid crossbars
    const rearChassisCrossbar = track(
      new THREE.CylinderGeometry(D.mainTubeRadius * 0.9, D.mainTubeRadius * 0.9, D.chassisRearHalfW * 2, 14)
    );
    rearChassisCrossbar.rotateZ(Math.PI / 2);

    const midChassisZ = -0.12;
    const midChassisHalfW = chassisRailHalfWAtZ(midChassisZ);
    const midChassisCrossbar = track(
      new THREE.CylinderGeometry(D.mainTubeRadius * 0.85, D.mainTubeRadius * 0.85, midChassisHalfW * 2, 14)
    );
    midChassisCrossbar.rotateZ(Math.PI / 2);

    // Angled side Z-struts connecting lower chassis to basket mid floor rail
    const makeSupportStrut = (side: -1 | 1) => {
      const pBot = new THREE.Vector3(side * midChassisHalfW, D.chassisY, midChassisZ);
      const pTop = new THREE.Vector3(
        side * THREE.MathUtils.lerp(D.floorRearHalfW, D.floorFrontHalfW, 0.5),
        THREE.MathUtils.lerp(D.floorRearY, D.floorFrontY, 0.5),
        THREE.MathUtils.lerp(D.floorRearZ, D.floorFrontZ, 0.5)
      );
      const curve = new THREE.LineCurve3(pBot, pTop);
      return track(new THREE.TubeGeometry(curve, 6, 0.011, 12, false));
    };
    const leftSupportStrut = makeSupportStrut(-1);
    const rightSupportStrut = makeSupportStrut(1);

    // Lower nose bumper polymer cap on U-chassis apex
    const noseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.105, D.chassisY, D.chassisFrontApexZ - 0.008),
      new THREE.Vector3(-0.05, D.chassisY, D.chassisFrontApexZ),
      new THREE.Vector3(0, D.chassisY, D.chassisFrontApexZ + 0.002),
      new THREE.Vector3(0.05, D.chassisY, D.chassisFrontApexZ),
      new THREE.Vector3(0.105, D.chassisY, D.chassisFrontApexZ - 0.008),
    ]);
    const lowerNoseBumper = track(new THREE.TubeGeometry(noseCurve, 24, D.mainTubeRadius * 1.38, 14, false));

    // ---- 2. Caster Fork & Industrial Wheel Geometries ----
    // Tire profile via LatheGeometry (beveled shoulders + subtle central groove)
    const R = D.wheelRadius;
    const hw = D.wheelWidth * 0.5;
    const tirePoints = [
      new THREE.Vector2(R * 0.62, -hw * 0.92),
      new THREE.Vector2(R * 0.88, -hw),
      new THREE.Vector2(R * 0.96, -hw * 0.72),
      new THREE.Vector2(R, -hw * 0.42),
      new THREE.Vector2(R, -hw * 0.14),
      new THREE.Vector2(R * 0.985, 0), // center tread groove
      new THREE.Vector2(R, hw * 0.14),
      new THREE.Vector2(R, hw * 0.42),
      new THREE.Vector2(R * 0.96, hw * 0.72),
      new THREE.Vector2(R * 0.88, hw),
      new THREE.Vector2(R * 0.62, hw * 0.92),
    ];
    const wheelTire = track(new THREE.LatheGeometry(tirePoints, 32));
    wheelTire.rotateZ(Math.PI / 2); // Axle along X

    const wheelHub = track(new THREE.CylinderGeometry(R * 0.64, R * 0.64, D.wheelWidth * 0.78, 24));
    wheelHub.rotateZ(Math.PI / 2);

    const wheelSpokeBar = track(new THREE.BoxGeometry(D.wheelWidth * 0.88, R * 1.06, 0.007));
    const wheelAxleCap = track(new THREE.CylinderGeometry(0.011, 0.011, D.wheelWidth * 1.65, 16));
    wheelAxleCap.rotateZ(Math.PI / 2);

    const wheelNut = track(new THREE.CylinderGeometry(0.007, 0.007, D.wheelWidth * 1.85, 6));
    wheelNut.rotateZ(Math.PI / 2);

    // Trailing stamped caster fork arm shape (in YZ plane, extruded along X)
    const forkShape = new THREE.Shape();
    // Local origin: swivel crown top center (0, 0) at [wx, 0.132, sz]; axle at (z=-0.028, y=-0.070)
    const trailZ = -D.casterTrailOffset;
    const dropY = -(0.132 - D.wheelRadius);
    forkShape.moveTo(0.018, 0.0);
    forkShape.lineTo(-0.016, 0.0);
    forkShape.lineTo(trailZ - 0.014, dropY + 0.006);
    forkShape.absarc(trailZ, dropY, 0.015, Math.PI * 0.82, Math.PI * 2.05, false);
    forkShape.lineTo(0.018, -0.016);
    forkShape.closePath();

    const forkArm = track(
      new THREE.ExtrudeGeometry(forkShape, {
        depth: 0.0045,
        bevelEnabled: true,
        bevelThickness: 0.0008,
        bevelSize: 0.0008,
        bevelSegments: 2,
      })
    );
    // Extrusion is along +Z from 2D XY -> rotate so 2D X maps to world Z, extrusion along world X
    forkArm.rotateY(-Math.PI / 2);

    const swivelPlate = track(new THREE.BoxGeometry(0.044, 0.01, 0.052));
    const swivelCollar = track(new THREE.CylinderGeometry(0.022, 0.024, 0.014, 20));
    const forkBridge = track(new THREE.BoxGeometry(0.052, 0.0055, 0.036));

    // ---- 3. Basket Perimeter Rim Tubes (Split cleanly at s = 0.5) ----
    const sideMidBotL = new THREE.Vector3().lerpVectors(CORNERS.blBot, CORNERS.flBot, 0.5);
    const sideMidBotR = new THREE.Vector3().lerpVectors(CORNERS.brBot, CORNERS.frBot, 0.5);
    const sideMidTopL = new THREE.Vector3().lerpVectors(CORNERS.blTop, CORNERS.flTop, 0.5);
    const sideMidTopR = new THREE.Vector3().lerpVectors(CORNERS.brTop, CORNERS.frTop, 0.5);

    // Floor & rear perimeter (BackAssembly)
    const floorBackRail = track(
      new THREE.TubeGeometry(new THREE.LineCurve3(CORNERS.blBot, CORNERS.brBot), 6, 0.006, 10, false)
    );
    const floorSideBackL = track(
      new THREE.TubeGeometry(new THREE.LineCurve3(CORNERS.blBot, sideMidBotL), 6, 0.006, 10, false)
    );
    const floorSideBackR = track(
      new THREE.TubeGeometry(new THREE.LineCurve3(CORNERS.brBot, sideMidBotR), 6, 0.006, 10, false)
    );
    const topSideBackL = track(
      new THREE.TubeGeometry(new THREE.LineCurve3(CORNERS.blTop, sideMidTopL), 6, D.rimTubeRadius, 12, false)
    );
    const topSideBackR = track(
      new THREE.TubeGeometry(new THREE.LineCurve3(CORNERS.brTop, sideMidTopR), 6, D.rimTubeRadius, 12, false)
    );
    const topRearRim = track(
      new THREE.TubeGeometry(new THREE.LineCurve3(CORNERS.blTop, CORNERS.brTop), 6, D.rimTubeRadius * 0.9, 12, false)
    );

    // Front half floor, side top rims, corner posts & bowed front top/bottom rims (FrontAssembly)
    const floorSideFrontL = track(
      new THREE.TubeGeometry(new THREE.LineCurve3(sideMidBotL, CORNERS.flBot), 6, 0.006, 10, false)
    );
    const floorSideFrontR = track(
      new THREE.TubeGeometry(new THREE.LineCurve3(sideMidBotR, CORNERS.frBot), 6, 0.006, 10, false)
    );
    const topSideFrontL = track(
      new THREE.TubeGeometry(new THREE.LineCurve3(sideMidTopL, CORNERS.flTop), 6, D.rimTubeRadius, 12, false)
    );
    const topSideFrontR = track(
      new THREE.TubeGeometry(new THREE.LineCurve3(sideMidTopR, CORNERS.frTop), 6, D.rimTubeRadius, 12, false)
    );

    const frontCornerPostL = track(
      new THREE.TubeGeometry(new THREE.LineCurve3(CORNERS.flBot, CORNERS.flTop), 6, 0.0062, 10, false)
    );
    const frontCornerPostR = track(
      new THREE.TubeGeometry(new THREE.LineCurve3(CORNERS.frBot, CORNERS.frTop), 6, 0.0062, 10, false)
    );

    const makeFrontHorizontalTube = (v: number, radius: number) => {
      const pts: THREE.Vector3[] = [];
      const steps = 12;
      for (let i = 0; i <= steps; i++) {
        pts.push(frontGrillePoint(i / steps, v, new THREE.Vector3()));
      }
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
      return track(new THREE.TubeGeometry(curve, 24, radius, 10, false));
    };

    const frontTopRim = makeFrontHorizontalTube(1.0, D.rimTubeRadius);
    const frontTopAccentWire = makeFrontHorizontalTube(0.955, 0.0036);
    const frontBottomRim = makeFrontHorizontalTube(0.0, 0.0062);

    // Horizontal bowed grille bars on FrontAssembly (smooth 3D tubes!)
    const frontHWireLevels = [1 / 7, 2 / 7, 3 / 7, 4 / 7, 5 / 7, 6 / 7];
    const frontHorizontalTubes = frontHWireLevels.map((v) =>
      makeFrontHorizontalTube(v, D.wireRadius * 1.05)
    );

    // ---- 4. Front Sculpted Polymer Corner Bumpers & Center Lip Guard ----
    const makeTopCornerBumper = (side: -1 | 1) => {
      const corner = side < 0 ? CORNERS.flTop : CORNERS.frTop;
      const sideBack = new THREE.Vector3().lerpVectors(
        corner,
        side < 0 ? sideMidTopL : sideMidTopR,
        0.18
      );
      const frontIn = frontGrillePoint(side < 0 ? 0.12 : 0.88, 1.0, new THREE.Vector3());
      const curve = new THREE.CatmullRomCurve3(
        [sideBack, corner.clone().add(new THREE.Vector3(side * 0.004, 0, 0.006)), frontIn],
        false,
        'centripetal',
        0.35
      );
      return track(new THREE.TubeGeometry(curve, 20, D.rimTubeRadius * 1.72, 14, false));
    };
    const bumperTopL = makeTopCornerBumper(-1);
    const bumperTopR = makeTopCornerBumper(1);

    const makeBotCornerBumper = (side: -1 | 1) => {
      const corner = side < 0 ? CORNERS.flBot : CORNERS.frBot;
      const sideBack = new THREE.Vector3().lerpVectors(
        corner,
        side < 0 ? sideMidBotL : sideMidBotR,
        0.16
      );
      const frontIn = frontGrillePoint(side < 0 ? 0.12 : 0.88, 0.0, new THREE.Vector3());
      const curve = new THREE.CatmullRomCurve3(
        [sideBack, corner.clone().add(new THREE.Vector3(side * 0.004, 0, 0.005)), frontIn],
        false,
        'centripetal',
        0.35
      );
      return track(new THREE.TubeGeometry(curve, 18, 0.0155, 12, false));
    };
    const bumperBotL = makeBotCornerBumper(-1);
    const bumperBotR = makeBotCornerBumper(1);

    const frontCenterGuardCurve = new THREE.CatmullRomCurve3([
      frontGrillePoint(0.28, 1.0, new THREE.Vector3()).add(new THREE.Vector3(0, 0.003, 0.008)),
      frontGrillePoint(0.5, 1.0, new THREE.Vector3()).add(new THREE.Vector3(0, 0.003, 0.009)),
      frontGrillePoint(0.72, 1.0, new THREE.Vector3()).add(new THREE.Vector3(0, 0.003, 0.008)),
    ]);
    const frontCenterGuard = track(new THREE.TubeGeometry(frontCenterGuardCurve, 18, 0.0135, 12, false));

    // ---- 5. Folding Child Seat (Inside rear of BackAssembly) ----
    const seatFlap = track(new THREE.BoxGeometry(0.42, 0.011, 0.155));
    const seatSideRail = track(new THREE.BoxGeometry(0.016, 0.022, 0.155));
    const seatHingeClip = track(new THREE.CylinderGeometry(0.009, 0.009, 0.032, 12));
    seatHingeClip.rotateZ(Math.PI / 2);

    // ---- 6. Instanced Wire & Weld Bead Matrices ----
    const backRods: THREE.Matrix4[] = [];
    const backBeads: THREE.Matrix4[] = [];
    const frontRods: THREE.Matrix4[] = [];
    const frontBeads: THREE.Matrix4[] = [];

    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    const sideVLevels = [1 / 7, 2 / 7, 3 / 7, 4 / 7, 5 / 7, 6 / 7];
    const sideUCount = 14; // split at index 7 (s = 0.5)
    const rearFrontVCount = 10; // 9 interior verticals
    const floorZCount = 12; // 11 interior cross wires

    // (a) Floor grid -> BackAssembly
    for (let i = 1; i < rearFrontVCount; i++) {
      const u = i / rearFrontVCount;
      bilerpVec3(CORNERS.blBot, CORNERS.brBot, CORNERS.flBot, CORNERS.frBot, u, 0, tmpA);
      bilerpVec3(CORNERS.blBot, CORNERS.brBot, CORNERS.flBot, CORNERS.frBot, u, 1, tmpB);
      // Slight curve at front edge to match bowed front bottom rim
      tmpB.z += 4 * u * (1 - u) * D.frontBow;
      backRods.push(composeRodMatrix(tmpA, tmpB, D.wireRadius * 1.08));
    }
    for (let j = 1; j < floorZCount; j++) {
      const s = j / floorZCount;
      bilerpVec3(CORNERS.blBot, CORNERS.brBot, CORNERS.flBot, CORNERS.frBot, 0, s, tmpA);
      bilerpVec3(CORNERS.blBot, CORNERS.brBot, CORNERS.flBot, CORNERS.frBot, 1, s, tmpB);
      backRods.push(composeRodMatrix(tmpA, tmpB, D.wireRadius * 1.02));
      for (let i = 1; i < rearFrontVCount; i++) {
        const u = i / rearFrontVCount;
        bilerpVec3(CORNERS.blBot, CORNERS.brBot, CORNERS.flBot, CORNERS.frBot, u, s, tmpA);
        backBeads.push(composeBeadMatrix(tmpA, D.weldBeadRadius * 0.92));
      }
    }

    // (b) Rear wall grid -> BackAssembly
    for (let i = 1; i < rearFrontVCount; i++) {
      const u = i / rearFrontVCount;
      bilerpVec3(CORNERS.blBot, CORNERS.brBot, CORNERS.blTop, CORNERS.brTop, u, 0, tmpA);
      bilerpVec3(CORNERS.blBot, CORNERS.brBot, CORNERS.blTop, CORNERS.brTop, u, 1, tmpB);
      backRods.push(composeRodMatrix(tmpA, tmpB, D.wireRadius));
    }
    for (const v of sideVLevels) {
      bilerpVec3(CORNERS.blBot, CORNERS.brBot, CORNERS.blTop, CORNERS.brTop, 0, v, tmpA);
      bilerpVec3(CORNERS.blBot, CORNERS.brBot, CORNERS.blTop, CORNERS.brTop, 1, v, tmpB);
      backRods.push(composeRodMatrix(tmpA, tmpB, D.wireRadius * 1.02));
      for (let i = 1; i < rearFrontVCount; i++) {
        const u = i / rearFrontVCount;
        bilerpVec3(CORNERS.blBot, CORNERS.brBot, CORNERS.blTop, CORNERS.brTop, u, v, tmpA);
        backBeads.push(composeBeadMatrix(tmpA, D.weldBeadRadius * 0.92));
      }
    }

    // (c) Lower utility rack on U-chassis (BackAssembly)
    const rackZ0 = -0.32;
    const rackZ1 = 0.34;
    for (const u of [-0.62, -0.31, 0, 0.31, 0.62]) {
      tmpA.set(u * D.chassisRearHalfW, D.chassisY + 0.012, rackZ0);
      tmpB.set(u * D.chassisFrontHalfW, D.chassisY + 0.012, rackZ1);
      backRods.push(composeRodMatrix(tmpA, tmpB, D.structuralRibRadius * 0.95));
    }
    for (const z of [-0.22, -0.02, 0.18]) {
      const hwZ = chassisRailHalfWAtZ(z);
      tmpA.set(-hwZ, D.chassisY + 0.012, z);
      tmpB.set(hwZ, D.chassisY + 0.012, z);
      backRods.push(composeRodMatrix(tmpA, tmpB, D.structuralRibRadius * 0.9));
    }

    // (d) Folding child seat backrest bars & leg divider (BackAssembly)
    const seatBackZ = -0.225;
    const seatBackTopY = 0.855;
    const seatBackBotY = 0.648;
    for (let i = 0; i <= 6; i++) {
      const x = -0.205 + (i / 6) * 0.41;
      const r = i === 0 || i === 6 ? D.structuralRibRadius : D.wireRadius;
      tmpA.set(x, seatBackBotY, seatBackZ - 0.022);
      tmpB.set(x, seatBackTopY, seatBackZ);
      backRods.push(composeRodMatrix(tmpA, tmpB, r));
    }
    for (const y of [seatBackBotY, 0.755, seatBackTopY]) {
      const z = THREE.MathUtils.lerp(seatBackZ - 0.022, seatBackZ, (y - seatBackBotY) / (seatBackTopY - seatBackBotY));
      tmpA.set(-0.21, y, z);
      tmpB.set(0.21, y, z);
      backRods.push(composeRodMatrix(tmpA, tmpB, y === seatBackTopY ? D.structuralRibRadius : D.wireRadius));
    }

    // (e) Left & Right Side Walls split cleanly at s = 0.5
    const sides: Array<{
      p00: THREE.Vector3;
      p10: THREE.Vector3;
      p01: THREE.Vector3;
      p11: THREE.Vector3;
    }> = [
      { p00: CORNERS.blBot, p10: CORNERS.flBot, p01: CORNERS.blTop, p11: CORNERS.flTop }, // Left
      { p00: CORNERS.brBot, p10: CORNERS.frBot, p01: CORNERS.brTop, p11: CORNERS.frTop }, // Right
    ];

    for (const side of sides) {
      // Vertical ribs
      for (let i = 1; i < sideUCount; i++) {
        const s = i / sideUCount;
        bilerpVec3(side.p00, side.p10, side.p01, side.p11, s, 0, tmpA);
        bilerpVec3(side.p00, side.p10, side.p01, side.p11, s, 1, tmpB);
        const radius = i === 7 ? D.structuralRibRadius * 1.1 : D.wireRadius;
        if (s <= 0.501) {
          backRods.push(composeRodMatrix(tmpA, tmpB, radius));
        } else {
          frontRods.push(composeRodMatrix(tmpA, tmpB, radius));
        }
      }
      // Horizontal wires (split into back half s in [0, 0.5] and front half s in [0.5, 1.0])
      for (const v of sideVLevels) {
        bilerpVec3(side.p00, side.p10, side.p01, side.p11, 0, v, tmpA);
        bilerpVec3(side.p00, side.p10, side.p01, side.p11, 0.5, v, tmpB);
        backRods.push(composeRodMatrix(tmpA, tmpB, D.wireRadius * 1.02));

        bilerpVec3(side.p00, side.p10, side.p01, side.p11, 0.5, v, tmpA);
        bilerpVec3(side.p00, side.p10, side.p01, side.p11, 1.0, v, tmpB);
        frontRods.push(composeRodMatrix(tmpA, tmpB, D.wireRadius * 1.02));

        // Intersection weld beads
        for (let i = 1; i < sideUCount; i++) {
          const s = i / sideUCount;
          bilerpVec3(side.p00, side.p10, side.p01, side.p11, s, v, tmpA);
          if (s <= 0.501) {
            backBeads.push(composeBeadMatrix(tmpA, D.weldBeadRadius));
          } else {
            frontBeads.push(composeBeadMatrix(tmpA, D.weldBeadRadius));
          }
        }
      }
    }

    // (f) Front Grille Wall Vertical Rods & Intersection Weld Beads -> FrontAssembly
    for (let i = 1; i < rearFrontVCount; i++) {
      const u = i / rearFrontVCount;
      frontGrillePoint(u, 0, tmpA);
      frontGrillePoint(u, 1, tmpB);
      const isDoubleStile = i === 3 || i === 7;
      frontRods.push(
        composeRodMatrix(tmpA, tmpB, isDoubleStile ? D.structuralRibRadius : D.wireRadius)
      );
      // Weld beads along each smooth horizontal curved tube intersection
      for (const v of frontHWireLevels) {
        frontGrillePoint(u, v, tmpA);
        frontBeads.push(
          composeBeadMatrix(tmpA, isDoubleStile ? D.weldBeadRadius * 1.15 : D.weldBeadRadius * 1.02)
        );
      }
      // Top & bottom rim weld beads
      frontGrillePoint(u, 0.955, tmpA);
      frontBeads.push(composeBeadMatrix(tmpA, D.weldBeadRadius * 0.9));
    }

    return {
      disposables,
      unitRod,
      unitBead,
      unitShadowPlane,
      lowerUFrame,
      leftUpright,
      rightUpright,
      handleBar,
      handleGripSleeve,
      handleCollar,
      handleElbowCap,
      rearChassisCrossbar,
      midChassisCrossbar,
      leftSupportStrut,
      rightSupportStrut,
      lowerNoseBumper,
      wheelTire,
      wheelHub,
      wheelSpokeBar,
      wheelAxleCap,
      wheelNut,
      forkArm,
      swivelPlate,
      swivelCollar,
      forkBridge,
      floorBackRail,
      floorSideBackL,
      floorSideBackR,
      topSideBackL,
      topSideBackR,
      topRearRim,
      floorSideFrontL,
      floorSideFrontR,
      topSideFrontL,
      topSideFrontR,
      frontCornerPostL,
      frontCornerPostR,
      frontTopRim,
      frontTopAccentWire,
      frontBottomRim,
      frontHorizontalTubes,
      bumperTopL,
      bumperTopR,
      bumperBotL,
      bumperBotR,
      frontCenterGuard,
      seatFlap,
      seatSideRail,
      seatHingeClip,
      backRods,
      backBeads,
      frontRods,
      frontBeads,
    };
  }, []);

  useEffect(() => {
    return () => {
      for (const g of geo.disposables) {
        g.dispose();
      }
    };
  }, [geo]);

  // Exact swivel-plate mount coordinates centered directly under tapered chassis rails
  const casters = useMemo(() => {
    const D = CART_DIMS;
    const rearSwivelZ = D.wheelRearZ + D.casterTrailOffset;
    const frontSwivelZ = D.wheelFrontZ + D.casterTrailOffset;
    const rearX = chassisRailHalfWAtZ(rearSwivelZ);
    const frontX = chassisRailHalfWAtZ(frontSwivelZ);
    return [
      { id: 'RL', x: -rearX, swivelZ: rearSwivelZ },
      { id: 'RR', x: rearX, swivelZ: rearSwivelZ },
      { id: 'FL', x: -frontX, swivelZ: frontSwivelZ },
      { id: 'FR', x: frontX, swivelZ: frontSwivelZ },
    ];
  }, []);

  const D = CART_DIMS;
  const seatPivotY = 0.655;

  return (
    <group name={name} position={position} rotation={rotation} scale={scale}>
      {/* =================================================================== */}
      {/* LAYER 1: Cart_BackAssembly                                          */}
      {/* =================================================================== */}
      <group name="Cart_BackAssembly">
        {/* Grounded ambient + 4-tire contact shadow */}
        {showFloorShadow && (
          <mesh
            name="Cart_FloorShadow"
            geometry={geo.unitShadowPlane}
            material={materials.floorShadowMat}
            position={[0, 0.0015, 0.015]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={[0.84, 1.16, 1]}
            renderOrder={0}
          />
        )}

        {/* Lower U-Chassis & Continuous Tubular Uprights */}
        <mesh geometry={geo.lowerUFrame} material={activeFrameMaterial} castShadow receiveShadow />
        <mesh geometry={geo.leftUpright} material={activeFrameMaterial} castShadow receiveShadow />
        <mesh geometry={geo.rightUpright} material={activeFrameMaterial} castShadow receiveShadow />
        <mesh
          geometry={geo.rearChassisCrossbar}
          material={activeFrameMaterial}
          position={[0, D.chassisY, D.chassisRearZ]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={geo.midChassisCrossbar}
          material={activeFrameMaterial}
          position={[0, D.chassisY, -0.12]}
          castShadow
          receiveShadow
        />
        <mesh geometry={geo.leftSupportStrut} material={activeFrameMaterial} castShadow receiveShadow />
        <mesh geometry={geo.rightSupportStrut} material={activeFrameMaterial} castShadow receiveShadow />

        {/* Lower Chassis Nose Bumper */}
        <mesh geometry={geo.lowerNoseBumper} material={materials.polymer} castShadow receiveShadow />

        {/* Horizontal Push Handle Bar & Textured Grip Sleeve */}
        <group name="Cart_PushHandle" position={[0, D.handleY, D.handleZ]}>
          <mesh geometry={geo.handleBar} material={activeFrameMaterial} castShadow receiveShadow />
          <mesh geometry={geo.handleGripSleeve} material={materials.polymer} castShadow receiveShadow />
          <mesh
            geometry={geo.handleCollar}
            material={materials.polymerAccent}
            position={[-D.handleGripHalfLen - 0.006, 0, 0]}
            rotation={[0, Math.PI, 0]}
            castShadow
          />
          <mesh
            geometry={geo.handleCollar}
            material={materials.polymerAccent}
            position={[D.handleGripHalfLen + 0.006, 0, 0]}
            castShadow
          />
          <mesh
            geometry={geo.handleElbowCap}
            material={activeFrameMaterial}
            position={[-D.handleHalfW, 0, 0]}
          />
          <mesh
            geometry={geo.handleElbowCap}
            material={activeFrameMaterial}
            position={[D.handleHalfW, 0, 0]}
          />
        </group>

        {/* 4 Independent Trailing Caster Assemblies + Deterministic Spinning Wheels */}
        <group name="Cart_Casters">
          {casters.map((c) => (
            <group
              key={c.id}
              name={`Cart_Caster_${c.id}`}
              position={[c.x, 0, c.swivelZ]}
              rotation={[0, casterYaw, 0]}
            >
              {/* Fixed swivel mounting plate directly underneath lower U-chassis tube */}
              <mesh
                geometry={geo.swivelPlate}
                material={materials.casterHardware}
                position={[0, 0.146, 0]}
                castShadow
              />
              {/* Swivel ball-bearing race collar */}
              <mesh
                geometry={geo.swivelCollar}
                material={materials.casterHardware}
                position={[0, 0.136, 0]}
                castShadow
              />
              {/* Fork top bridge */}
              <mesh
                geometry={geo.forkBridge}
                material={materials.casterHardware}
                position={[0, 0.13, -0.004]}
                castShadow
              />
              {/* Left & Right angled stamped fork arms */}
              <mesh
                geometry={geo.forkArm}
                material={materials.casterHardware}
                position={[0.0255, 0.132, 0]}
                castShadow
              />
              <mesh
                geometry={geo.forkArm}
                material={materials.casterHardware}
                position={[-0.021, 0.132, 0]}
                castShadow
              />

              {/* Spinning Wheel Sub-Assembly (axled cleanly at wheelRadius = 0.062) */}
              <group
                name={`Cart_Wheel_${c.id}`}
                position={[0, D.wheelRadius, -D.casterTrailOffset]}
                rotation={[wheelSpin, 0, 0]}
              >
                <mesh geometry={geo.wheelTire} material={materials.tireRubber} castShadow receiveShadow />
                <mesh geometry={geo.wheelHub} material={materials.wheelRimSteel} castShadow receiveShadow />
                {/* 3 crossed spoke bars (6 visual spokes) so wheel spin is unmistakably visible */}
                <mesh geometry={geo.wheelSpokeBar} material={materials.casterHardware} />
                <mesh
                  geometry={geo.wheelSpokeBar}
                  material={materials.casterHardware}
                  rotation={[Math.PI / 3, 0, 0]}
                />
                <mesh
                  geometry={geo.wheelSpokeBar}
                  material={materials.casterHardware}
                  rotation={[(2 * Math.PI) / 3, 0, 0]}
                />
                <mesh geometry={geo.wheelAxleCap} material={materials.wheelRimSteel} />
                <mesh geometry={geo.wheelNut} material={materials.casterHardware} />
              </group>
            </group>
          ))}
        </group>

        {/* Basket Rear & Back-Half Side Perimeter Tubes */}
        <mesh geometry={geo.floorBackRail} material={activeFrameMaterial} castShadow receiveShadow />
        <mesh geometry={geo.floorSideBackL} material={activeFrameMaterial} castShadow receiveShadow />
        <mesh geometry={geo.floorSideBackR} material={activeFrameMaterial} castShadow receiveShadow />
        <mesh geometry={geo.topSideBackL} material={activeFrameMaterial} castShadow receiveShadow />
        <mesh geometry={geo.topSideBackR} material={activeFrameMaterial} castShadow receiveShadow />
        <mesh geometry={geo.topRearRim} material={activeFrameMaterial} castShadow receiveShadow />

        {/* Folding Child Seat Flap & Hinges */}
        <group name="Cart_ChildSeat">
          <mesh
            geometry={geo.seatFlap}
            material={materials.polymerAccent}
            position={[0, seatPivotY, -0.295]}
            rotation={[0.04, 0, 0]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={geo.seatSideRail}
            material={materials.polymer}
            position={[-0.212, seatPivotY + 0.004, -0.295]}
            rotation={[0.04, 0, 0]}
            castShadow
          />
          <mesh
            geometry={geo.seatSideRail}
            material={materials.polymer}
            position={[0.212, seatPivotY + 0.004, -0.295]}
            rotation={[0.04, 0, 0]}
            castShadow
          />
          <mesh
            geometry={geo.seatHingeClip}
            material={materials.polymer}
            position={[-0.14, seatPivotY, -0.37]}
          />
          <mesh
            geometry={geo.seatHingeClip}
            material={materials.polymer}
            position={[0.14, seatPivotY, -0.37]}
          />
        </group>

        {/* Instanced Wires & Weld Beads: Floor, Rear Grille, Back Half of Sides, Rack, Seat Back */}
        <StaticInstanced
          name="Cart_BackWires"
          geometry={geo.unitRod}
          material={activeFrameMaterial}
          matrices={geo.backRods}
        />
        <StaticInstanced
          name="Cart_BackWeldBeads"
          geometry={geo.unitBead}
          material={activeFrameMaterial}
          matrices={geo.backBeads}
          castShadow={false}
        />
      </group>

      {/* =================================================================== */}
      {/* LAYER 2: Cart_ProductSlot (Sandwich Interior)                       */}
      {/* =================================================================== */}
      <group name="Cart_ProductSlot" position={D.slotPos}>
        {productImages?.map((item, idx) => (
          <ProductImagePlane
            key={`${item.url}-${idx}`}
            item={item}
            index={idx}
            shadowGeometry={geo.unitShadowPlane}
            shadowTexture={proceduralTextures.productShadow}
          />
        ))}
        {children}
      </group>

      {/* =================================================================== */}
      {/* LAYER 3: Cart_FrontAssembly (+Z Foreground Wire Occlusion Layer)    */}
      {/* =================================================================== */}
      <group name="Cart_FrontAssembly">
        {/* Front Half of Left & Right Perimeter Rails */}
        <mesh geometry={geo.floorSideFrontL} material={activeFrameMaterial} castShadow receiveShadow />
        <mesh geometry={geo.floorSideFrontR} material={activeFrameMaterial} castShadow receiveShadow />
        <mesh geometry={geo.topSideFrontL} material={activeFrameMaterial} castShadow receiveShadow />
        <mesh geometry={geo.topSideFrontR} material={activeFrameMaterial} castShadow receiveShadow />

        {/* Front Corner Vertical Posts */}
        <mesh geometry={geo.frontCornerPostL} material={activeFrameMaterial} castShadow receiveShadow />
        <mesh geometry={geo.frontCornerPostR} material={activeFrameMaterial} castShadow receiveShadow />

        {/* Front Bowed Top Rim, Reinforcing Accent Wire & Bottom Rim */}
        <mesh geometry={geo.frontTopRim} material={activeFrameMaterial} castShadow receiveShadow />
        <mesh geometry={geo.frontTopAccentWire} material={activeFrameMaterial} castShadow receiveShadow />
        <mesh geometry={geo.frontBottomRim} material={activeFrameMaterial} castShadow receiveShadow />

        {/* True 3D Curved Horizontal Steel Bars across Front Grille (+Z) */}
        {geo.frontHorizontalTubes.map((tubeGeo, idx) => (
          <mesh
            key={`front-h-${idx}`}
            name={`Cart_FrontHorizontalBar_${idx}`}
            geometry={tubeGeo}
            material={activeFrameMaterial}
            castShadow
            receiveShadow
          />
        ))}

        {/* Instanced Front Vertical Steel Rods, Front Half Side Wires & Intersection Weld Beads */}
        <StaticInstanced
          name="Cart_FrontWires"
          geometry={geo.unitRod}
          material={activeFrameMaterial}
          matrices={geo.frontRods}
        />
        <StaticInstanced
          name="Cart_FrontWeldBeads"
          geometry={geo.unitBead}
          material={activeFrameMaterial}
          matrices={geo.frontBeads}
          castShadow={false}
        />

        {/* Sculpted Polymer Corner Bumpers & Front Center Lip Guard */}
        <mesh geometry={geo.bumperTopL} material={materials.polymer} castShadow receiveShadow />
        <mesh geometry={geo.bumperTopR} material={materials.polymer} castShadow receiveShadow />
        <mesh geometry={geo.bumperBotL} material={materials.polymer} castShadow receiveShadow />
        <mesh geometry={geo.bumperBotR} material={materials.polymer} castShadow receiveShadow />
        <mesh geometry={geo.frontCenterGuard} material={materials.polymerAccent} castShadow receiveShadow />
      </group>
    </group>
  );
};

export default ShoppingCart3DStage;