'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { NOISE } from './glsl';
import { input, sceneStore } from './store';
import { shared } from './uniforms';

const MOON_Z = -6;
const CAM_Z = 10;
const HALF_EXTENT = 2.6; // el quad mide 2 * HALF_EXTENT radios de luna

const vertex = /* glsl */ `
varying vec2 vP;
void main(){
  vP = position.xy * ${(2 * HALF_EXTENT).toFixed(2)};
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Luna creciente: disco menos disco desplazado, terminador suave, craters de ruido y halo que respira.
const fragment = /* glsl */ `
precision highp float;
varying vec2 vP; // en radios de luna
uniform float uTime, uMotion, uFade, uReveal, uPulse;
uniform vec3 uCream, uWarm, uBlue;
${NOISE}
void main(){
  vec2 q = vP;
  float r = length(q);
  float breath = 1.0 + 0.07 * sin(uTime * 0.8) * uMotion;

  // disco completo y disco "recortado"
  float disc = 1.0 - smoothstep(0.985, 1.0, r);
  vec2 c2 = vec2(0.46, 0.2);
  float r2 = length(q - c2);
  float cutR = 0.93;
  float inCut = 1.0 - smoothstep(cutR - 0.12, cutR + 0.015, r2); // borde interno suave
  float lit = disc * (1.0 - inCut);

  // superficie: craters suaves + mares
  float n = fbm3(q * 3.2 + 4.0);
  float n2 = vnoise(q * 9.0 + 1.7);
  float crater = smoothstep(0.62, 0.78, n) * 0.22 + smoothstep(0.7, 0.9, n2) * 0.08;
  float maria = smoothstep(0.35, 0.6, fbm3(q * 1.7 - 2.0)) * 0.12;
  vec3 surf = mix(uCream, uWarm, clamp(0.35 + n * 0.5, 0.0, 1.0));
  surf *= 1.0 - crater - maria;

  // mas luz hacia el borde externo, se apaga hacia el terminador
  float edge = smoothstep(0.0, 0.5, -(r2 - cutR)) ; // distancia dentro de la zona iluminada
  float limb = smoothstep(0.2, 1.0, r);
  surf *= 0.78 + 0.5 * limb + 0.25 * (1.0 - edge);

  // luz cenicienta: el resto del disco, casi invisible
  float earth = disc * inCut * 0.05;
  vec3 earthCol = uBlue * (0.7 + 0.6 * n);

  // halo cálido que respira + halo ancho lavanda
  float h1 = exp(-max(r - 1.0, 0.0) * 2.2 / breath) * 0.5 * smoothstep(0.7, 1.05, r);
  float h2 = exp(-r * 0.62) * 0.14 * smoothstep(0.6, 1.2, r);
  vec3 halo = uWarm * h1 * (1.0 - disc * 0.0) + uBlue * h2;

  vec3 col = surf * 1.35 * lit + earthCol * earth + halo * (1.0 - lit);
  float alpha = clamp(lit + earth + (h1 + h2) * 0.9, 0.0, 1.0);
  col *= 1.0 + uPulse * 0.8;
  alpha *= uFade * uReveal;
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}
`;

type Props = { worldYOffset?: number };

export function Moon(_props: Props) {
  const mesh = useRef<THREE.Mesh>(null);
  const reveal = useRef(0);
  const viewport = useThree((s) => s.viewport);
  const size = useThree((s) => s.size);
  const geometry = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        uniforms: {
          uTime: shared.uTime,
          uMotion: shared.uMotion,
          uFade: { value: 1 },
          uReveal: { value: 0 },
          uPulse: { value: 0 },
          uCream: { value: new THREE.Color('#fff0c4') },
          uWarm: { value: new THREE.Color('#ffd98a') },
          uBlue: { value: new THREE.Color('#a9c4ff') },
        },
      }),
    [],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  // posicion y tamano segun el viewport: arriba a la derecha, mas chica en mobile
  const placement = useMemo(() => {
    const portrait = viewport.aspect < 1.05;
    const dist = CAM_Z - MOON_Z;
    const halfH = Math.tan(THREE.MathUtils.degToRad(25)) * dist;
    const halfW = halfH * (size.width / size.height);
    const nx = portrait ? 0.62 : 0.86;
    const ny = portrait ? 0.74 : 0.66;
    const radiusFrac = portrait ? 0.065 : 0.085; // del alto de pantalla
    const radius = radiusFrac * 2 * halfH;
    return { x: nx * halfW, y: ny * halfH, radius, nx, ny, dist };
  }, [viewport.aspect, size.width, size.height]);

  useFrame((state, delta) => {
    const m = mesh.current;
    if (!m) return;
    const s = sceneStore.getState();
    reveal.current = s.entered ? Math.min(1, reveal.current + delta * 0.6) : 0;
    material.uniforms.uReveal.value = s.reducedMotion && s.entered ? 1 : reveal.current;
    material.uniforms.uFade.value = 1 - 0.8 * THREE.MathUtils.smoothstep(s.progress, 0.08, 0.35);
    const scale = placement.radius * HALF_EXTENT * 2;
    m.scale.set(scale, scale, 1);
    m.position.set(placement.x, placement.y, MOON_Z);
    // pequeno destello cuando se la toca
    const since = (performance.now() - moonTapAt) / 1000;
    material.uniforms.uPulse.value = Math.max(0, 1 - since / 1.1) * (s.reducedMotion ? 0 : 1);

    // centro de la luna en px de pantalla, para detectar el tap sin raycast
    const cam = state.camera as THREE.PerspectiveCamera;
    const k = size.height / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
    const dx = placement.x - cam.position.x;
    const dy = placement.y - cam.position.y;
    const dz = CAM_Z - MOON_Z;
    input.moonX = size.width / 2 + (dx * k) / dz;
    input.moonY = size.height / 2 - (dy * k) / dz;
    input.moonR = (placement.radius * k) / dz;
  });

  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />;
}

let moonTapAt = -1e9;
export const pulseMoon = () => {
  moonTapAt = performance.now();
};
