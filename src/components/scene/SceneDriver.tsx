'use client';

import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { input, sceneStore, TRAVEL_Y } from './store';
import { shared } from './uniforms';

const CAM_Z = 10;

/** Convierte el puntero (NDC) al plano z=0 del mundo, relativo a la camara actual. */
export function ndcToWorld(camera: THREE.PerspectiveCamera, nx: number, ny: number, out: THREE.Vector2) {
  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * CAM_Z;
  return out.set(camera.position.x + nx * halfH * camera.aspect, camera.position.y + ny * halfH);
}

/** Un solo lugar mueve la camara y actualiza los uniforms compartidos. */
export function SceneDriver() {
  useFrame((state, delta) => {
    const { progress, reducedMotion } = sceneStore.getState();
    const cam = state.camera as THREE.PerspectiveCamera;
    const dt = Math.min(delta, 0.05);

    const goalY = -progress * TRAVEL_Y + (reducedMotion ? 0 : input.ny * 0.22);
    const goalX = reducedMotion ? 0 : input.nx * 0.35;
    if (reducedMotion) {
      cam.position.set(0, goalY, CAM_Z);
    } else {
      cam.position.x = THREE.MathUtils.damp(cam.position.x, goalX, 2.2, dt);
      cam.position.y = THREE.MathUtils.damp(cam.position.y, goalY, 3.5, dt);
    }

    shared.uTime.value = state.clock.elapsedTime;
    shared.uPx.value = state.gl.getPixelRatio();
    shared.uScale.value = state.gl.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
    shared.uMotion.value = reducedMotion ? 0 : 1;
    shared.uScroll.value = progress;
    if (input.active && !reducedMotion) ndcToWorld(cam, input.nx, input.ny, shared.uPointer.value);
    else shared.uPointer.value.set(999, 999);
  }, -10);
  return null;
}
