'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SPRITE } from './glsl';
import { ndcToWorld } from './SceneDriver';
import { input, sceneStore } from './store';
import { shared } from './uniforms';

const RING = 600;
const DEAD = -1000;

const vertex = /* glsl */ `
attribute vec4 aData; // vx, vy, nacimiento, semilla
uniform float uTime, uPx, uScale;
varying float vFade, vSeed;
void main(){
  float age = uTime - aData.z;
  float life = mix(1.3, 2.7, aData.w);
  if (age < 0.0 || age > life) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vFade = 0.0; vSeed = 0.0;
    return;
  }
  float k = age / life;
  // la polvora se frena sola y cae muy despacio, con un leve vaiven
  float drag = (1.0 - exp(-age * 2.4)) / 2.4;
  vec3 p = position;
  p.xy += aData.xy * drag;
  p.x += sin(aData.w * 40.0 + age * 2.2) * 0.07 * k;
  p.y -= 0.16 * age * age;
  float tw = 0.55 + 0.45 * sin(age * 16.0 + aData.w * 50.0);
  vFade = pow(1.0 - k, 1.6) * smoothstep(0.0, 0.06, age) * tw;
  vSeed = aData.w;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float world = mix(0.07, 0.19, fract(aData.w * 7.3)) * (1.0 - k * 0.5);
  gl_PointSize = max(2.0 * uPx, world * uScale / -mv.z);
  gl_Position = projectionMatrix * mv;
}
`;

const fragment = /* glsl */ `
precision highp float;
uniform vec3 uCream, uBlue, uLav, uRose;
varying float vFade, vSeed;
${SPRITE}
void main(){
  if (vFade <= 0.001) discard;
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float s = starSprite(uv, 0.95);
  float h = fract(vSeed * 13.7);
  vec3 col = h < 0.45 ? uCream : (h < 0.7 ? uBlue : (h < 0.9 ? uLav : uRose));
  gl_FragColor = vec4(col, clamp(s * vFade * 1.4, 0.0, 1.5));
  #include <colorspace_fragment>
}
`;

/** Polvo de estrellas: anillo de 600 particulas en un solo Points. Nacen en CPU, viven en el shader. */
export function StardustTrail() {
  const head = useRef(0);
  const last = useRef(new THREE.Vector2());
  const hasLast = useRef(false);
  const nextCelebrateBurst = useRef(0);
  const tmp = useMemo(() => new THREE.Vector2(), []);

  const { geometry, posAttr, dataAttr } = useMemo(() => {
    const posAttr = new THREE.BufferAttribute(new Float32Array(RING * 3), 3);
    const dataAttr = new THREE.BufferAttribute(new Float32Array(RING * 4), 4);
    for (let i = 0; i < RING; i++) dataAttr.setZ(i, DEAD);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    dataAttr.setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', posAttr);
    g.setAttribute('aData', dataAttr);
    return { geometry: g, posAttr, dataAttr };
  }, []);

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
          uScale: shared.uScale,
          uCream: { value: new THREE.Color('#fff0c4') },
          uBlue: { value: new THREE.Color('#b9d9ff') },
          uLav: { value: new THREE.Color('#d6c9ff') },
          uRose: { value: new THREE.Color('#ffd0e0') },
        },
      }),
    [],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  // Escribe n particulas y avisa a la GPU solo del rango tocado (dos tramos si da la vuelta al anillo).
  const spawn = (x: number, y: number, count: number, speed: number, time: number, radial: boolean) => {
    const start = head.current;
    for (let i = 0; i < count; i++) {
      const idx = (start + i) % RING;
      const a = Math.random() * Math.PI * 2;
      const sp = (radial ? 0.8 + Math.random() * 2.6 : 0.2 + Math.random() * 0.9) * speed;
      posAttr.setXYZ(idx, x + (Math.random() - 0.5) * 0.12, y + (Math.random() - 0.5) * 0.12, 0);
      dataAttr.setXYZW(idx, Math.cos(a) * sp, Math.sin(a) * sp + 0.12, time, Math.random());
    }
    const first = Math.min(count, RING - start);
    posAttr.addUpdateRange(start * 3, first * 3);
    dataAttr.addUpdateRange(start * 4, first * 4);
    if (count > first) {
      posAttr.addUpdateRange(0, (count - first) * 3);
      dataAttr.addUpdateRange(0, (count - first) * 4);
    }
    posAttr.needsUpdate = true;
    dataAttr.needsUpdate = true;
    head.current = (start + count) % RING;
  };

  useFrame((state) => {
    const s = sceneStore.getState();
    if (s.reducedMotion || !s.entered) {
      input.bursts.length = 0;
      return;
    }
    const cam = state.camera as THREE.PerspectiveCamera;
    const time = state.clock.elapsedTime;
    posAttr.clearUpdateRanges();
    dataAttr.clearUpdateRanges();
    let wrote = false;

    // rastro del puntero
    if (input.active) {
      ndcToWorld(cam, input.nx, input.ny, tmp);
      if (hasLast.current) {
        const dist = tmp.distanceTo(last.current);
        if (dist > 0.04) {
          const n = Math.min(6, Math.max(1, Math.round(dist * 5)));
          for (let i = 0; i < n; i++) {
            const f = (i + 1) / n;
            spawn(
              last.current.x + (tmp.x - last.current.x) * f,
              last.current.y + (tmp.y - last.current.y) * f,
              1, 1, time, false,
            );
          }
          last.current.copy(tmp);
          wrote = true;
        }
      } else {
        last.current.copy(tmp);
        hasLast.current = true;
      }
    }

    // explosiones (tap en la luna, click, festejo)
    if (performance.now() - input.celebrateAt < 3000 && time > nextCelebrateBurst.current) {
      nextCelebrateBurst.current = time + 0.16;
      input.bursts.push({ nx: (Math.random() * 2 - 1) * 0.9, ny: 0.1 + Math.random() * 0.8, count: 22, speed: 1.2 });
    }
    while (input.bursts.length) {
      const b = input.bursts.shift()!;
      ndcToWorld(cam, b.nx, b.ny, tmp);
      spawn(tmp.x, tmp.y, b.count, b.speed, time, true);
      wrote = true;
    }
    if (!wrote) {
      posAttr.clearUpdateRanges();
      dataAttr.clearUpdateRanges();
    }
  });

  // reanuda el rastro desde cero si el puntero sale y vuelve
  useEffect(() => {
    const reset = () => {
      hasLast.current = false;

    };
    document.addEventListener('pointerleave', reset);
    return () => document.removeEventListener('pointerleave', reset);
  }, []);

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={20} />;
}
