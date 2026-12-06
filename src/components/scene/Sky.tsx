'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { NOISE } from './glsl';
import { sceneStore } from './store';
import { shared } from './uniforms';
import { useFrame, useThree } from '@react-three/fiber';

const vertex = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }
`;

const fragment = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime, uScroll, uAspect, uMotion, uOctaves;
uniform vec3 uTop, uMid, uHorizon, uGlow;
${NOISE}
void main(){
  float t = vUv.y;
  // el cielo se "abre" hacia el horizonte a medida que se baja por la pagina
  float lift = 0.22 + uScroll * 0.5;
  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.62, t + (1.0 - lift) * 0.12));
  col = mix(col, uTop, smoothstep(0.42, 1.0, t));
  // halo suave de la luna (arriba a la derecha) y calidez de horizonte
  float moonGlow = exp(-length((vUv - vec2(0.72, 0.8)) * vec2(uAspect, 1.0)) * 2.4) * (1.0 - uScroll);
  col += uGlow * (moonGlow * 0.07 + smoothstep(0.35, 0.0, t) * lift * 0.16);

  // nubes de bruma, solo en la franja baja
  float band = 1.0 - smoothstep(0.0, 0.46, t);
  if (band > 0.01) {
    vec2 p = vec2(vUv.x * uAspect * 1.6, t * 3.0);
    p.x += uTime * 0.012 * uMotion;
    float n = fbm3(p + vec2(0.0, uScroll * 1.5));
    if (uOctaves > 2.5) n = mix(n, fbm3(p * 1.9 - 3.7), 0.4);
    float cloud = smoothstep(0.38, 0.8, n) * band;
    col = mix(col, uGlow * 0.85 + vec3(0.04, 0.05, 0.12), cloud * 0.16);
  }
  // dither contra el banding del degradado
  col += (hash21(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export function Sky() {
  const tier = sceneStore.getState().tier;
  const aspect = useThree((s) => s.size.width / s.size.height);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        uniforms: {
          uTime: shared.uTime,
          uScroll: shared.uScroll,
          uMotion: shared.uMotion,
          uAspect: { value: 1 },
          uOctaves: { value: tier >= 2 ? 3 : 2 },
          uTop: { value: new THREE.Color('#080c27') },
          uMid: { value: new THREE.Color('#161c58') },
          uHorizon: { value: new THREE.Color('#3b4192') },
          uGlow: { value: new THREE.Color('#ffd9a0') },
        },
      }),
    [tier],
  );
  const geometry = useMemo(() => new THREE.PlaneGeometry(2, 2), []);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(() => {
    material.uniforms.uAspect.value = aspect;
  });
  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={-100} />;
}
