'use client';

import { useEffect, useRef, useState } from 'react';
import { Play, Square } from 'lucide-react';
import type { Music } from '@/lib/api';
import { formatTime, parseMusicUrl } from '@/lib/music';
import { Button } from '@/components/ui/button';
import { loadSpotifyApi, loadYouTubeApi, type SpotifyController, type YTPlayer } from './apis';

type Handle = { test: () => void; stop: () => void };

// Vista previa visible para el panel: reproductor + botón "Probar fragmento".
export function MusicPreview({ music }: { music: Music }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const handle = useRef<Handle | null>(null);
  const [position, setPosition] = useState(0);
  const [testing, setTesting] = useState(false);
  const [ready, setReady] = useState(false);
  const { url, startSeconds, endSeconds } = music;
  const parsed = parseMusicUrl(url);
  const key = parsed ? (parsed.provider === 'youtube' ? parsed.videoId : parsed.uri) : '';

  useEffect(() => {
    const host = hostRef.current;
    const p = parseMusicUrl(url);
    if (!host || !p) return;
    let cancelled = false;
    let yt: YTPlayer | null = null;
    let sp: SpotifyController | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    const mount = document.createElement('div');
    host.appendChild(mount);

    const finish = () => {
      if (timer) clearInterval(timer);
      setTesting(false);
    };

    if (p.provider === 'youtube') {
      loadYouTubeApi()
        .then((YT) => {
          if (cancelled) return;
          yt = new YT.Player(mount, {
            videoId: p.videoId,
            width: 320,
            height: 180,
            playerVars: { start: startSeconds, playsinline: 1, rel: 0 },
            events: {
              onReady: () => {
                if (cancelled || !yt) return;
                const player = yt;
                setReady(true);
                handle.current = {
                  test: () => {
                    player.seekTo(startSeconds, true);
                    player.playVideo();
                    setTesting(true);
                    if (timer) clearInterval(timer);
                    timer = setInterval(() => {
                      const t = player.getCurrentTime();
                      setPosition(t);
                      if (endSeconds != null && t >= endSeconds) {
                        player.pauseVideo();
                        finish();
                      }
                    }, 250);
                  },
                  stop: () => {
                    player.pauseVideo();
                    finish();
                  },
                };
              },
              onStateChange: (e) => {
                if (e.data === 0) finish();
              },
            },
          });
        })
        .catch(() => undefined);
    } else {
      loadSpotifyApi()
        .then((api) => {
          if (cancelled) return;
          api.createController(mount, { uri: p.uri, width: '100%', height: 80 }, (c) => {
            if (cancelled) {
              c.destroy();
              return;
            }
            sp = c;
            setReady(true);
            let active = false;
            c.addListener('playback_update', (e) => {
              const t = e.data.position / 1000;
              if (active) setPosition(t);
              if (active && endSeconds != null && t >= endSeconds) {
                c.pause();
                active = false;
                finish();
              }
            });
            handle.current = {
              test: () => {
                active = true;
                setTesting(true);
                c.seek(startSeconds);
                c.resume();
              },
              stop: () => {
                active = false;
                c.pause();
                finish();
              },
            };
          });
        })
        .catch(() => undefined);
    }

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      yt?.destroy();
      sp?.destroy();
      handle.current = null;
      host.replaceChildren();
      setReady(false);
      setTesting(false);
    };
  }, [key, url, startSeconds, endSeconds]);

  if (!parsed) return null;

  return (
    <div className="space-y-3">
      <div ref={hostRef} className="max-w-full overflow-hidden rounded-md border" />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={!ready}
          onClick={() => (testing ? handle.current?.stop() : handle.current?.test())}
        >
          {testing ? <Square className="mr-2 h-4 w-4" /> : <Play className="mr-2 h-4 w-4" />}
          {testing ? 'Detener' : 'Probar fragmento'}
        </Button>
        <span className="text-sm text-muted-foreground" aria-live="off">
          {formatTime(position)} / {endSeconds != null ? formatTime(endSeconds) : 'final'}
        </span>
      </div>
    </div>
  );
}
