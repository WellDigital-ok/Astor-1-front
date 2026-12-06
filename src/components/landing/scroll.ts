import type Lenis from 'lenis';

let instance: Lenis | null = null;
export const setLenis = (l: Lenis | null) => {
  instance = l;
};
export const getLenis = () => instance;

export function lockScroll() {
  document.documentElement.classList.add('is-locked');
  instance?.stop();
}

export function unlockScroll() {
  document.documentElement.classList.remove('is-locked');
  instance?.start();
}
