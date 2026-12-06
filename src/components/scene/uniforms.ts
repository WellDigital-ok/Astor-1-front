import * as THREE from 'three';

// Uniforms compartidos: un solo lugar los actualiza por frame (SceneDriver).
export const shared = {
  uTime: { value: 0 },
  uPx: { value: 1 },
  uScale: { value: 900 }, // px de buffer por unidad de mundo a distancia 1
  uPointer: { value: new THREE.Vector2(999, 999) }, // puntero en el plano z=0
  uMotion: { value: 1 }, // 0 con reduced motion: sin twinkle ni idle
  uScroll: { value: 0 },
};

export const colors = {
  cream: new THREE.Color('#fff1c9'),
  gold: new THREE.Color('#ffd27a'),
  lavender: new THREE.Color('#cfc4ff'),
  powder: new THREE.Color('#b9d9ff'),
  rose: new THREE.Color('#ffd0e0'),
};
