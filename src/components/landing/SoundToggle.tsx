'use client';

import { Volume2, VolumeX } from 'lucide-react';
import { toggleMusic, useMusic } from '@/lib/music-store';

export function SoundToggle() {
  const available = useMusic((s) => s.available);
  const playing = useMusic((s) => s.playing);
  if (!available) return null;
  return (
    <button
      type="button"
      onClick={toggleMusic}
      aria-pressed={playing}
      aria-label="Música"
      title={playing ? 'Pausar la música' : 'Escuchar la música'}
      className="fixed bottom-4 right-4 z-40 grid h-12 w-12 place-items-center rounded-full border border-white/20 bg-[hsl(232_50%_12%/0.8)] text-foreground shadow-[0_10px_30px_-8px_black] backdrop-blur transition-transform hover:scale-105 active:scale-95 md:bottom-6 md:right-6"
    >
      {playing ? <Volume2 className="h-5 w-5" aria-hidden="true" /> : <VolumeX className="h-5 w-5" aria-hidden="true" />}
    </button>
  );
}
