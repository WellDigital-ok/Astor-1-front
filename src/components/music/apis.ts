// Declaraciones mínimas y cargadores únicos de las APIs de iframe de YouTube y Spotify.

export type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  getCurrentTime(): number;
  destroy(): void;
};

export type YTEvent = { data: number; target: YTPlayer };

export type YTNamespace = {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      width?: number | string;
      height?: number | string;
      playerVars?: Record<string, number | string | undefined>;
      events?: {
        onReady?: (e: YTEvent) => void;
        onStateChange?: (e: YTEvent) => void;
      };
    },
  ) => YTPlayer;
  PlayerState: { ENDED: 0; PLAYING: 1; PAUSED: 2; BUFFERING: 3; CUED: 5 };
};

export type SpotifyPlaybackUpdate = {
  data: { isPaused: boolean; isBuffering: boolean; duration: number; position: number };
};

export type SpotifyController = {
  play(): void;
  pause(): void;
  resume(): void;
  seek(seconds: number): void;
  destroy(): void;
  addListener(event: 'ready' | 'playback_update', cb: (e: SpotifyPlaybackUpdate) => void): void;
};

export type SpotifyIFrameAPI = {
  createController(
    el: HTMLElement,
    opts: { uri: string; width?: number | string; height?: number | string },
    cb: (controller: SpotifyController) => void,
  ): void;
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
    onSpotifyIframeApiReady?: (api: SpotifyIFrameAPI) => void;
  }
}

let ytPromise: Promise<YTNamespace> | null = null;
let spotifyPromise: Promise<SpotifyIFrameAPI> | null = null;

function injectScript(src: string, onError: () => void) {
  const s = document.createElement('script');
  s.src = src;
  s.async = true;
  s.onerror = onError;
  document.head.appendChild(s);
}

export function loadYouTubeApi(): Promise<YTNamespace> {
  if (ytPromise) return ytPromise;
  ytPromise = new Promise<YTNamespace>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      if (window.YT) resolve(window.YT);
    };
    injectScript('https://www.youtube.com/iframe_api', () => {
      ytPromise = null;
      reject(new Error('No se pudo cargar YouTube'));
    });
  });
  return ytPromise;
}

export function loadSpotifyApi(): Promise<SpotifyIFrameAPI> {
  if (spotifyPromise) return spotifyPromise;
  spotifyPromise = new Promise<SpotifyIFrameAPI>((resolve, reject) => {
    window.onSpotifyIframeApiReady = (api) => resolve(api);
    injectScript('https://open.spotify.com/embed/iframe-api/v1', () => {
      spotifyPromise = null;
      reject(new Error('No se pudo cargar Spotify'));
    });
  });
  return spotifyPromise;
}
