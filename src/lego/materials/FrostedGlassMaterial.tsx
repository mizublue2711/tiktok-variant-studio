import React, { forwardRef, useEffect, useImperativeHandle, useMemo } from "react";
import "@react-three/fiber";
import * as THREE from "three";

export type FrostedGlassVariant = "frosted-glass" | "black-water";

export interface FrostedGlassMaterialOptions {
  /** Biến thể vật liệu: kính mờ ("frosted-glass") hoặc đại dương nước đen ("black-water"). Mặc định: "frosted-glass" */
  variant?: FrostedGlassVariant;
  /** Màu sắc ghi đè (mặc định "#F4F7FA" cho kính mờ, "#05070A" cho nước đen) */
  color?: THREE.ColorRepresentation;
  /** Độ truyền sáng quang học (frosted-glass mặc định: 0.88) */
  transmission?: number;
  /** Độ nhám bề mặt (frosted-glass: 0.28, black-water: 0.08) */
  roughness?: number;
  /** Độ kim loại (frosted-glass: 0.0, black-water: 0.15) */
  metalness?: number;
  /** Chiết suất quang học IOR (frosted-glass: 1.5, black-water: 1.333) */
  ior?: number;
  /** Độ dày khúc xạ (frosted-glass mặc định: 0.6) */
  thickness?: number;
  /** Độ phủ bóng bề mặt (frosted-glass: 0.8, black-water: 1.0) */
  clearcoat?: number;
  /** Độ đục vật liệu. Mặc định: 1.0 */
  opacity?: number;
  /** Tiến trình vết nứt kính procedural GLSL [0.0 -> 1.0] (dùng cho vách kính S06). Mặc định: 0.0 */
  crackProgress?: number;
  /** Tâm phát sinh vết nứt trong không gian cục bộ của mesh. Mặc định: [0, 0, 0] */
  crackOrigin?: [number, number, number];
  /** Mật độ lưới vết nứt Voronoi/Radial. Mặc định: 4.5 */
  crackScale?: number;
  /** Tần số gợn sóng micro-ripple cho black-water. Mặc định: 3.2 */
  rippleScale?: number;
  /** Biên độ gợn sóng pháp tuyến cho black-water. Mặc định: 0.18 */
  rippleStrength?: number;
  /** Số chu kỳ sóng hoàn chỉnh khi progress chạy từ 0.0 -> 1.0. Mặc định: 2.0 */
  rippleCycles?: number;
  /** Chế độ mặt mesh. Mặc định: THREE.FrontSide */
  side?: THREE.Side;
  /** Tiến trình tất định [0.0 -> 1.0] (điều khiển sóng black-water hoặc nội suy vết nứt) */
  progress?: number;
}

export interface FrostedGlassMaterialProps extends FrostedGlassMaterialOptions {
  attach?: string;
}

interface ProceduralUniformBag {
  uProgress: THREE.IUniform<number>;
  uCrackProgress: THREE.IUniform<number>;
  uCrackOrigin: THREE.IUniform<THREE.Vector3>;
  uCrackScale: THREE.IUniform<number>;
  uRippleScale: THREE.IUniform<number>;
  uRippleStrength: THREE.IUniform<number>;
  uRippleCycles: THREE.IUniform<number>;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

const PROCEDURAL_COMMON_GLSL = /* glsl */ `
  varying vec3 vProceduralLocalPos;
  varying vec3 vProceduralWorldPos;
  uniform float uProgress;
  uniform float uCrackProgress;
  uniform vec3 uCrackOrigin;
  uniform float uCrackScale;
  uniform float uRippleScale;
  uniform float uRippleStrength;
  uniform float uRippleCycles;

  // Hash tất định hoàn toàn trong GLSL (Zero Math.random, Zero external texture)
  vec2 hash22Deterministic(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  // Khoảng cách biên Voronoi phục vụ vết nứt kính S06
  float voronoiCrackEdge(vec2 x) {
    vec2 n = floor(x);
    vec2 f = fract(x);
    vec2 mg = vec2(0.0);
    vec2 mr = vec2(0.0);
    float md = 8.0;

    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = hash22Deterministic(n + g);
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < md) {
          md = d;
          mr = r;
          mg = g;
        }
      }
    }

    md = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = mg + vec2(float(i), float(j));
        vec2 o = hash22Deterministic(n + g);
        vec2 r = g + o - f;
        if (dot(mr - r, mr - r) > 0.00001) {
          md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
        }
      }
    }
    return md;
  }

  float computeProceduralCrackMask(vec3 localPos) {
    if (uCrackProgress <= 0.0001) return 0.0;

    // Chiếu đa mặt phẳng (tri-planar) để vết nứt hoạt động trên cả tấm phẳng S06 lẫn khối cầu S07
    vec3 delta = localPos - uCrackOrigin;
    float radialDist = length(delta);
    float maxRadius = uCrackProgress * 3.2;
    float reachMask = 1.0 - smoothstep(maxRadius * 0.72, maxRadius, radialDist);
    if (reachMask <= 0.001) return 0.0;

    vec2 projXY = delta.xy * uCrackScale;
    vec2 projZY = delta.zy * uCrackScale;
    float cellA = voronoiCrackEdge(projXY);
    float cellB = voronoiCrackEdge(projZY * 1.13 + 4.7);
    float edgeDist = min(cellA, cellB + 0.035);

    // Phát tia hướng tâm spiderweb
    float angle = atan(delta.y, delta.x + 0.0001);
    float spokeWave = abs(sin(angle * 9.0 + sin(radialDist * 5.0) * 0.45));
    float spokeLine = 1.0 - smoothstep(0.0, 0.065 * uCrackProgress + 0.01, spokeWave * radialDist);

    float lineWidth = mix(0.006, 0.038, uCrackProgress);
    float cellCrack = 1.0 - smoothstep(lineWidth * 0.35, lineWidth, edgeDist);

    return clamp(max(cellCrack, spokeLine * 0.85) * reachMask, 0.0, 1.0);
  }

  float computeBlackWaterHeight(vec3 worldPos) {
    float phase = uProgress * 6.28318530718 * uRippleCycles;
    vec2 p = worldPos.xz * uRippleScale;

    float w1 = sin(dot(p, vec2(1.25, 0.85)) + phase);
    float w2 = cos(dot(p, vec2(-0.95, 1.40)) - phase * 1.5);
    float w3 = sin(dot(p, vec2(2.15, -1.75)) + phase * 2.0);
    float w4 = cos(length(p * 1.35 + vec2(0.5, -0.3)) * 2.4 - phase * 2.0);

    return (w1 * 0.38 + w2 * 0.30 + w3 * 0.18 + w4 * 0.14);
  }
`;

function createUniformBag(options: FrostedGlassMaterialOptions): ProceduralUniformBag {
  const origin = options.crackOrigin ?? [0, 0, 0];
  return {
    uProgress: { value: clamp01(options.progress ?? 0) },
    uCrackProgress: { value: clamp01(options.crackProgress ?? 0) },
    uCrackOrigin: { value: new THREE.Vector3(origin[0], origin[1], origin[2]) },
    uCrackScale: { value: options.crackScale ?? 4.5 },
    uRippleScale: { value: options.rippleScale ?? 3.2 },
    uRippleStrength: { value: options.rippleStrength ?? 0.18 },
    uRippleCycles: { value: options.rippleCycles ?? 2.0 },
  };
}

export function createFrostedGlassMaterial(
  options: FrostedGlassMaterialOptions = {}
): THREE.MeshPhysicalMaterial {
  const variant = options.variant ?? "frosted-glass";
  const isWater = variant === "black-water";
  const uniformBag = createUniformBag(options);

  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(
      options.color ?? (isWater ? "#05070A" : "#F4F7FA")
    ),
    transmission: options.transmission ?? (isWater ? 0.0 : 0.88),
    roughness: options.roughness ?? (isWater ? 0.08 : 0.28),
    metalness: options.metalness ?? (isWater ? 0.15 : 0.0),
    ior: options.ior ?? (isWater ? 1.333 : 1.5),
    thickness: options.thickness ?? (isWater ? 0.0 : 0.6),
    clearcoat: options.clearcoat ?? (isWater ? 1.0 : 0.8),
    clearcoatRoughness: isWater ? 0.04 : 0.16,
    opacity: options.opacity ?? 1.0,
    transparent: !isWater || (options.opacity ?? 1.0) < 1.0,
    side: options.side ?? THREE.FrontSide,
  });

  material.userData.proceduralUniforms = uniformBag;

  material.customProgramCacheKey = () => `capital-ssot-frosted-water-${variant}-v1`;

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniformBag);

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vProceduralLocalPos;
        varying vec3 vProceduralWorldPos;
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vProceduralLocalPos = position;
        vProceduralWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        `
      );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      /* glsl */ `
      #include <common>
      ${PROCEDURAL_COMMON_GLSL}
      `
    );

    if (isWater) {
      // Biến thiên pháp tuyến bề mặt nước đen (Surface-gradient bump mapping, không cần UV hay tangent)
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `
        #include <normal_fragment_maps>
        {
          float hWater = computeBlackWaterHeight(vProceduralWorldPos);
          vec3 dPosX = dFdx(vViewPosition);
          vec3 dPosY = dFdy(vViewPosition);
          float dHx = dFdx(hWater);
          float dHy = dFdy(hWater);
          vec3 r1 = cross(dPosY, normal);
          vec3 r2 = cross(normal, dPosX);
          float fDet = dot(dPosX, r1);
          vec3 surfGrad = sign(fDet) * (dHx * r1 + dHy * r2);
          normal = normalize(abs(fDet) * normal - uRippleStrength * surfGrad);
        }
        `
      );
    } else {
      // Vẽ vết nứt kính mờ tất định (tăng độ đục trắng + độ nhám + gờ khúc xạ tại khe nứt)
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          /* glsl */ `
          #include <color_fragment>
          float proceduralCrack = computeProceduralCrackMask(vProceduralLocalPos);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.98, 0.99, 1.0), proceduralCrack * 0.9);
          `
        )
        .replace(
          "#include <roughnessmap_fragment>",
          /* glsl */ `
          #include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.96, proceduralCrack);
          `
        )
        .replace(
          "#include <normal_fragment_maps>",
          /* glsl */ `
          #include <normal_fragment_maps>
          if (proceduralCrack > 0.001) {
            vec3 dPosX = dFdx(vViewPosition);
            vec3 dPosY = dFdy(vViewPosition);
            float dCx = dFdx(proceduralCrack);
            float dCy = dFdy(proceduralCrack);
            vec3 r1 = cross(dPosY, normal);
            vec3 r2 = cross(normal, dPosX);
            float fDet = dot(dPosX, r1);
            vec3 crackGrad = sign(fDet) * (dCx * r1 + dCy * r2);
            normal = normalize(abs(fDet) * normal - 0.25 * crackGrad);
          }
          `
        );
    }
  };

  return material;
}

export const FrostedGlassMaterial = forwardRef<
  THREE.MeshPhysicalMaterial,
  FrostedGlassMaterialProps
>(function FrostedGlassMaterial(
  {
    attach = "material",
    variant = "frosted-glass",
    color,
    transmission,
    roughness,
    metalness,
    ior,
    thickness,
    clearcoat,
    opacity = 1.0,
    crackProgress = 0.0,
    crackOrigin = [0, 0, 0],
    crackScale = 4.5,
    rippleScale = 3.2,
    rippleStrength = 0.18,
    rippleCycles = 2.0,
    side = THREE.FrontSide,
    progress = 0.0,
  },
  ref
) {
  const isWater = variant === "black-water";
  const material = useMemo(
    () => createFrostedGlassMaterial({ variant }),
    [variant]
  );

  useImperativeHandle(ref, () => material, [material]);

  material.color.set(color ?? (isWater ? "#05070A" : "#F4F7FA"));
  material.transmission = transmission ?? (isWater ? 0.0 : 0.88);
  material.roughness = roughness ?? (isWater ? 0.08 : 0.28);
  material.metalness = metalness ?? (isWater ? 0.15 : 0.0);
  material.ior = ior ?? (isWater ? 1.333 : 1.5);
  material.thickness = thickness ?? (isWater ? 0.0 : 0.6);
  material.clearcoat = clearcoat ?? (isWater ? 1.0 : 0.8);
  material.opacity = clamp01(opacity);
  material.transparent = !isWater || opacity < 1.0;
  material.side = side;

  const uniforms = material.userData.proceduralUniforms as
    | ProceduralUniformBag
    | undefined;
  if (uniforms) {
    uniforms.uProgress.value = clamp01(progress);
    uniforms.uCrackProgress.value = clamp01(crackProgress);
    uniforms.uCrackOrigin.value.set(
      crackOrigin[0],
      crackOrigin[1],
      crackOrigin[2]
    );
    uniforms.uCrackScale.value = crackScale;
    uniforms.uRippleScale.value = rippleScale;
    uniforms.uRippleStrength.value = rippleStrength;
    uniforms.uRippleCycles.value = rippleCycles;
  }

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  return <primitive object={material} attach={attach} />;
});

export default FrostedGlassMaterial;
