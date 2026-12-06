'use client';

import { useEffect, useRef } from 'react';
import type { Music } from '@/lib/api';
import { parseMusicUrl } from '@/lib/music';
import { registerMusicControls, setMusicPlaying } from '@/lib/music-store';
import {
  loadSpotifyApi,
  loadYouTubeApi,
  type SpotifyController,
  type YTPlayer,
} from './apis';

const TARGET_VOLUME = 70;
const FADE_MS = 2000;
const FADE_STEPS = 20;
const END_POLL_MS = 500;

type Engine = { play: () => void; pause: () => void; destroy: () => void };

function createYouTubeEngine(
  host: HTMLElement,
  videoId: string,
  music: Music,
  onReady: (e: Engine) => void,
  onPlaying: (p: boolean) => void,
): () => void {
  let cancelled = false;
  let player: YTPlayer | null = null;
  let fade: ReturnType<typeof setInterval> | undefined;
  let poll: ReturnType<typeof setInterval> | undefined;
  const start = music.startSeconds;
  const end = music.endSeconds;

  const loop = () => {
    player?.seekTo(start, true);
    player?.playVideo();
  };

  loadYouTubeApi()
    .then((YT) => {
      if (cancelled) return;
      const mount = document.createElement('div');
      host.appendChild(mount);
      player = new YT.Player(mount, {
        videoId,
        width: 1,
        height: 1,
        playerVars: {
          start,
          end: end ?? undefined,
          controls: 0,
          playsinline: 1,
          rel: 0,
        },
        events: {
          onReady: () => {
            if (cancelled || !player) return;
            const p = player;
            onReady({
              play: () => {
                if (fade) clearInterval(fade);
                p.setVolume(0);
                p.playVideo();
                let step = 0;
                fade = setInterval(() => {
                  step += 1;
                  p.setVolume(Math.round((TARGET_VOLUME * step) / FADE_STEPS));
                  if (step >= FADE_STEPS && fade) clearInterval(fade);
                }, FADE_MS / FADE_STEPS);
              },
              pause: () => {
                if (fade) clearInterval(fade);
                p.pauseVideo();
              },
              destroy: () => undefined,
            });
          },
          onStateChange: (e) => {
            if (e.data === 1) onPlaying(true);
            else if (e.data === 2) onPlaying(false);
            else if (e.data === 0) loop();
          },
        },
      });
      if (end != null) {
        poll = setInterval(() => {
          if (player && player.getCurrentTime() >= end) loop();
        }, END_POLL_MS);
      }
    })
    .catch(() => undefined);

  return () => {
    cancelled = true;
    if (fade) clearInterval(fade);
    if (poll) clearInterval(poll);
    player?.destroy();
    player = null;
  };
}

function createSpotifyEngine(
  host: HTMLElement,
  uri: string,
  music: Music,
  onReady: (e: Engine) => void,
  onPlaying: (p: boolean) => void,
): () => void {
  let cancelled = false;
  let controller: SpotifyController | null = null;
  const start = music.startSeconds;
  const end = music.endSeconds;

  loadSpotifyApi()
    .then((api) => {
      if (cancelled) return;
      const mount = document.createElement('div');
      host.appendChild(mount);
      api.createController(mount, { uri, width: 1, height: 80 }, (c) => {
        if (cancelled) {
          c.destroy();
          return;
        }
        controller = c;
        c.addListener('playback_update', (e) => {
          onPlaying(!e.data.isPaused);
          if (end != null && e.data.position / 1000 >= end) c.seek(start);
        });
        onReady({
          play: () => {
            c.seek(start);
            c.resume();
          },
          pause: () => c.pause(),
          destroy: () => undefined,
        });
      });
    })
    .catch(() => undefined);

  return () => {
    cancelled = true;
    controller?.destroy();
    controller = null;
  };
}

export function MusicPlayer({ music }: { music: Music }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const { url, startSeconds, endSeconds } = music;

  useEffect(() => {
    const host = hostRef.current;
    const parsed = parseMusicUrl(url);
    if (!host || !parsed) return;

    const cfg: Music = { url, startSeconds, endSeconds };
    const onReady = (e: Engine) => registerMusicControls({ play: e.play, pause: e.pause });
    const dispose =
      parsed.provider === 'youtube'
        ? createYouTubeEngine(host, parsed.videoId, cfg, onReady, setMusicPlaying)
        : createSpotifyEngine(host, parsed.uri, cfg, onReady, setMusicPlaying);

    return () => {
      dispose();
      registerMusicControls(null);
      setMusicPlaying(false);
      host.replaceChildren();
    };
  }, [url, startSeconds, endSeconds]);

  if (!parseMusicUrl(url)) return null;
  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="pointer-events-none fixed bottom-0 left-0 h-px w-px overflow-hidden opacity-0"
    />
  );
}

export { MusicPreview } from './MusicPreview';
