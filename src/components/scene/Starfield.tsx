'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { SPRITE } from './glsl';
import { sceneStore, TRAVEL_Y } from './store';
import { shared } from './uniforms';

const STARS_BY_TIER = { 1: 3200, 2: 6500, 3: 9000 } as const;
const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(25));

const vertex = /* glsl */ `
attribute vec4 aStar; // fase, tamano, tinte, velocidad de titileo
uniform float uTime, uPx, uMotion;
varying float vBright;
varying float vTint;
varying float vSpike;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float dist = -mv.z;
  float tw = 1.0;
  if (uMotion > 0.5) tw = 0.62 + 0.38 * sin(uTime * aStar.w + aStar.x * 6.2831);
  vBright = (0.38 + aStar.y * 0.3) * tw;
  vTint = aStar.z;
  vSpike = smoothstep(2.4, 3.6, aStar.y);
  gl_PointSize = max(1.5, aStar.y * clamp(30.0 / dist, 0.6, 1.5) * 1.5) * uPx;
  gl_Position = projectionMatrix * mv;
}
`;

const fragment = /* glsl */ `
precision highp float;
uniform vec3 uWarm, uCool;
varying float vBright, vTint, vSpike;
${SPRITE}
void main(){
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float s = starSprite(uv, vSpike * 0.9);
  vec3 col = mix(uWarm, uCool, vTint);
  gl_FragColor = vec4(col, s * vBright);
  #include <colorspace_fragment>
}
`;

function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Miles de estrellas en un solo Points. Todo el brillo y el titileo se calcula en el shader. */
export function Starfield() {
  const count = STARS_BY_TIER[sceneStore.getState().tier];
  const geometry = useMemo(() => {
    const rand = mulberry(1987);
    const pos = new Float32Array(count * 3);
    const star = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const depth = 3 + 52 * Math.pow(rand(), 0.55);
      const halfH = TAN_HALF_FOV * (10 + depth);
      pos[i * 3] = (rand() * 2 - 1) * halfH * 2.4;
      // cubre toda la pantalla para cualquier posicion de camara a lo largo del recorrido
      pos[i * 3 + 1] = -rand() * TRAVEL_Y + (rand() * 2 - 1) * halfH * 1.05;
      pos[i * 3 + 2] = -depth;
      star[i * 4] = rand();
      star[i * 4 + 1] = 1.1 + 2.8 * Math.pow(rand(), 3.2);
      star[i * 4 + 2] = rand();
      star[i * 4 + 3] = 0.6 + rand() * 2.4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aStar', new THREE.BufferAttribute(star, 4));
    return g;
  }, [count]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        uniforms: {
          uTime: shared.uTime,
          uPx: shared.uPx,
          uMotion: shared.uMotion,
          uWarm: { value: new THREE.Color('#fff0cf') },
          uCool: { value: new THREE.Color('#bcd4ff') },
        },
      }),
    [],
  );

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={-50} />;
}
