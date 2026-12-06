'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';
import { sceneStore, type Tier } from '@/components/scene/store';
import { lockScroll, setLenis } from './scroll';

function detectWebgl(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function detectTier(): Tier {
  const q = new URLSearchParams(window.location.search).get('tier');
  if (q === '1' || q === '2' || q === '3') return Number(q) as Tier;
  const coarse = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
  if (coarse) return 1;
  const cores = navigator.hardwareConcurrency ?? 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (mem <= 2) return 1;
  return cores <= 4 || mem <= 4 ? 2 : 3;
}

/** Arranque unico en el cliente: capacidades del dispositivo, WebGL, scroll suave y store de scroll. */
export function useBootstrap() {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const forced = new URLSearchParams(window.location.search).get('motion') === 'reduced';
    const reduced = mq.matches || forced;

    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    lockScroll();

    sceneStore.setState({
      reducedMotion: reduced,
      tier: detectTier(),
      webgl: detectWebgl() ? 'ok' : 'none',
    });

    const write = (scrollY: number, velocity: number, progress: number) =>
      sceneStore.setState({ scrollY, velocity, progress: Math.min(1, Math.max(0, progress)) });

    let raf = 0;
    let lenis: Lenis | null = null;
    let onNative: (() => void) | null = null;

    if (reduced) {
      onNative = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        write(window.scrollY, 0, max > 0 ? window.scrollY / max : 0);
      };
      window.addEventListener('scroll', onNative, { passive: true });
      window.addEventListener('resize', onNative, { passive: true });
    } else {
      // Lenis suaviza el scroll nativo (no lo secuestra) y lo manejamos con un unico rAF.
      lenis = new Lenis({ autoRaf: false, lerp: 0.1, smoothWheel: true, syncTouch: false });
      setLenis(lenis);
      lenis.on('scroll', (l: Lenis) => write(l.scroll, l.velocity, l.progress));
      const loop = (t: number) => {
        lenis?.raf(t);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      lenis.stop(); // la puerta de entrada mantiene el scroll quieto
    }

    return () => {
      cancelAnimationFrame(raf);
      if (onNative) {
        window.removeEventListener('scroll', onNative);
        window.removeEventListener('resize', onNative);
      }
      lenis?.destroy();
      setLenis(null);
    };
  }, []);
}
