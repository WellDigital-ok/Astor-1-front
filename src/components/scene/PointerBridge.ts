import { useEffect } from 'react';
import { input, queueBurst, sceneStore } from './store';
import { pulseMoon } from './Moon';

const INTERACTIVE = 'a,button,input,textarea,select,label,iframe,summary,[role="button"],[role="dialog"]';

/** Escucha en window: el canvas tiene pointer-events none, asi que nada lo tapa ni lo bloquea. */
export function usePointerBridge() {
  useEffect(() => {
    const move = (e: PointerEvent) => {
      input.nx = (e.clientX / window.innerWidth) * 2 - 1;
      input.ny = -((e.clientY / window.innerHeight) * 2 - 1);
      input.active = true;
      if (e.pointerType === 'mouse') {
        const dx = e.clientX - input.moonX;
        const dy = e.clientY - input.moonY;
        const over = Math.hypot(dx, dy) < Math.max(input.moonR * 1.5, 40);
        const overUi = (e.target as Element | null)?.closest?.(INTERACTIVE);
        document.documentElement.style.cursor = over && !overUi && sceneStore.getState().entered ? 'pointer' : '';
      }
    };
    const down = (e: PointerEvent) => {
      if (!sceneStore.getState().entered) return;
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -((e.clientY / window.innerHeight) * 2 - 1);
      const overUi = (e.target as Element | null)?.closest?.(INTERACTIVE);
      const dx = e.clientX - input.moonX;
      const dy = e.clientY - input.moonY;
      const onMoon = Math.hypot(dx, dy) < Math.max(input.moonR * 1.5, 40);
      if (onMoon && !overUi) {
        queueBurst(nx, ny, 70, 1.3);
        pulseMoon();
      } else if (!overUi) {
        queueBurst(nx, ny, 12, 0.6); // un toque deja un puñado de polvo (en tactil no hay rastro)
      }
    };
    const leave = () => {
      input.active = false;
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', down, { passive: true });
    document.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      document.removeEventListener('pointerleave', leave);
      document.documentElement.style.cursor = '';
    };
  }, []);
}
