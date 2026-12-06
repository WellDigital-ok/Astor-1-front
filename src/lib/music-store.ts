import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';

// Puente entre la UI (intro, botón de sonido) y el reproductor.
// El reproductor registra sus controles; la UI llama play()/pause() dentro del gesto del usuario
// para que el navegador permita el audio.
type Controls = { play: () => void; pause: () => void };

type MusicState = {
  available: boolean; // hay música configurada y el reproductor está listo
  playing: boolean;
  controls: Controls | null;
};

export const musicStore = createStore<MusicState>(() => ({
  available: false,
  playing: false,
  controls: null,
}));

export const registerMusicControls = (controls: Controls | null) =>
  musicStore.setState({ controls, available: controls !== null });

export const setMusicPlaying = (playing: boolean) => musicStore.setState({ playing });

export const playMusic = () => musicStore.getState().controls?.play();
export const pauseMusic = () => musicStore.getState().controls?.pause();
export const toggleMusic = () => (musicStore.getState().playing ? pauseMusic() : playMusic());

export const useMusic = <T,>(selector: (s: MusicState) => T) => useStore(musicStore, selector);
