'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { input, sceneStore } from './store';

const SLOTS = 3;
const DEPTH = 12; // distancia a la camara

const vertex = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

// Estela con cola que se afina y cabeza brillante.
const fragment = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uAlpha;
uniform vec3 uColor;
void main(){
  float u = vUv.x;               // 0 cola -> 1 cabeza
  float v = abs(vUv.y - 0.5) * 2.0;
  float width = mix(0.05, 1.0, pow(u, 1.5));
  float body = exp(-pow(v / width, 2.0) * 2.5) * pow(u, 2.2);
  float head = exp(-(pow((1.0 - u) * 7.0, 2.0) + v * v * 3.0)) * 1.4;
  float a = (body + head) * uAlpha;
  gl_FragColor = vec4(uColor, clamp(a, 0.0, 1.5));
  #include <colorspace_fragment>
}
`;

type Slot = { active: boolean; t: number; dur: number; from: THREE.Vector2; dir: THREE.Vector2; len: number };

/** Estrellas fugaces: 1-3 quads reutilizados. El movimiento es solo posicion/rotacion del mesh. */
export function ShootingStars() {
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const nextAt = useRef(4);
  const slots = useRef<Slot[]>(
    Array.from({ length: SLOTS }, () => ({
      active: false, t: 0, dur: 1, from: new THREE.Vector2(), dir: new THREE.Vector2(), len: 2,
    })),
  );
  const lastToken = useRef(sceneStore.getState().celebrateToken);
  const showerUntil = useRef(0);

  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.translate(-0.5, 0, 0); // origen en la cabeza
    return g;
  }, []);
  const materials = useMemo(
    () =>
      Array.from(
        { length: SLOTS },
        () =>
          new THREE.ShaderMaterial({
            vertexShader: vertex,
            fragmentShader: fragment,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
            uniforms: { uAlpha: { value: 0 }, uColor: { value: new THREE.Color('#fff2cf') } },
          }),
      ),
    [],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials]);

  const launch = (cam: THREE.PerspectiveCamera, fast: boolean) => {
    const slot = slots.current.find((s) => !s.active);
    if (!slot) return;
    const halfH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * DEPTH;
    const halfW = halfH * cam.aspect;
    const goRight = Math.random() < 0.5;
    const ang = THREE.MathUtils.degToRad(18 + Math.random() * 22);
    slot.dir.set(goRight ? Math.cos(ang) : -Math.cos(ang), -Math.sin(ang));
    slot.from.set(
      cam.position.x + (goRight ? -1 : 1) * halfW * (0.2 + Math.random() * 0.8),
      cam.position.y + halfH * (0.35 + Math.random() * 0.6),
    );
    slot.len = halfH * (0.55 + Math.random() * 0.35);
    slot.dur = fast ? 0.7 + Math.random() * 0.3 : 1.0 + Math.random() * 0.6;
    slot.t = 0;
    slot.active = true;
  };

  useFrame((state, delta) => {
    const s = sceneStore.getState();
    const cam = state.camera as THREE.PerspectiveCamera;
    const now = state.clock.elapsedTime;
    if (s.reducedMotion || !s.entered) {
      meshes.current.forEach((m) => m && (m.visible = false));
      return;
    }
    if (s.celebrateToken !== lastToken.current) {
      lastToken.current = s.celebrateToken;
      showerUntil.current = now + 3.2;
    }
    const shower = now < showerUntil.current;
    if (now > nextAt.current) {
      launch(cam, shower);
      nextAt.current = now + (shower ? 0.22 : 7 + Math.random() * 9);
    }
    slots.current.forEach((slot, i) => {
      const m = meshes.current[i];
      if (!m) return;
      if (!slot.active) {
        m.visible = false;
        return;
      }
      slot.t += delta / slot.dur;
      if (slot.t >= 1) {
        slot.active = false;
        m.visible = false;
        return;
      }
      const e = slot.t * slot.t * (3 - 2 * slot.t) * 0.5 + slot.t * 0.5;
      const travel = slot.len * 2.2 * e;
      m.visible = true;
      m.position.set(slot.from.x + slot.dir.x * travel, slot.from.y + slot.dir.y * travel, cam.position.z - DEPTH);
      m.rotation.z = Math.atan2(slot.dir.y, slot.dir.x);
      m.scale.set(slot.len, slot.len * 0.045, 1);
      materials[i].uniforms.uAlpha.value = Math.sin(slot.t * Math.PI) * 1.1;
    });
    void input;
  });

  return (
    <>
      {materials.map((mat, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshes.current[i] = el;
          }}
          geometry={geometry}
          material={mat}
          visible={false}
          frustumCulled={false}
          renderOrder={15}
        />
      ))}
    </>
  );
}
