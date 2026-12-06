import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';

export type Tier = 1 | 2 | 3;
export type WebglState = 'unknown' | 'ok' | 'none';

export type SceneState = {
  progress: number; // 0..1 del documento (Lenis o scroll nativo)
  velocity: number;
  scrollY: number;
  reducedMotion: boolean;
  tier: Tier;
  webgl: WebglState;
  entered: boolean; // paso la puerta de entrada
  celebrateToken: number; // sube cada vez que hay que festejar (RSVP enviado)
};

// Se escribe sin renderizar React; la escena lee getState() dentro de useFrame.
export const sceneStore = createStore<SceneState>(() => ({
  progress: 0,
  velocity: 0,
  scrollY: 0,
  reducedMotion: false,
  tier: 2,
  webgl: 'unknown',
  entered: false,
  celebrateToken: 0,
}));

export const useScene = <T,>(selector: (s: SceneState) => T) => useStore(sceneStore, selector);

export const enterScene = () => sceneStore.setState({ entered: true });
export const celebrate = () => {
  input.celebrateAt = performance.now();
  sceneStore.setState((s) => ({ celebrateToken: s.celebrateToken + 1 }));
};

type Burst = { nx: number; ny: number; count: number; speed: number };

// Datos por frame que no justifican un store reactivo.
export const input = {
  nx: 0, // puntero en NDC
  ny: 0,
  active: false, // el puntero se movio alguna vez
  moonX: -1000, // centro de la luna en px (para el tap)
  moonY: -1000,
  moonR: 0,
  celebrateAt: -1e9,
  bursts: [] as Burst[],
};

export const queueBurst = (nx: number, ny: number, count = 36, speed = 1) => {
  if (input.bursts.length < 24) input.bursts.push({ nx, ny, count, speed });
};

export const TRAVEL_Y = 22; // cuanto baja la camara a lo largo de todo el scroll
