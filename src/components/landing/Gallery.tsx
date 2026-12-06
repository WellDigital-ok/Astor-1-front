'use client';

import { useState } from 'react';
import type { Photo } from '@/lib/api';
import { Lightbox } from './Lightbox';
import { Reveal } from './Reveal';

const TILTS = [-3.2, 2.4, -1.4, 3.1, -2.2, 1.6];
const DROPS = [0, 18, 6, 26, 2, 14];

export function Gallery({ photos, childName }: { photos: Photo[]; childName: string }) {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section
      data-section="galeria"
      id="galeria"
      aria-labelledby="galeria-title"
      className="relative px-6 py-24 md:px-12 md:py-36"
    >
      <div className="mx-auto max-w-6xl">
        <Reveal as="h2" className="text-sm uppercase tracking-[0.32em] text-lavender">
          <span id="galeria-title">Mirá a {childName}</span>
        </Reveal>

        <ul className="mt-12 columns-2 gap-5 md:columns-3 md:gap-8">
          {photos.map((photo, i) => (
            <Reveal as="li" key={photo.id} delay={(i % 3) * 140} className="mb-5 break-inside-avoid md:mb-8">
              <button
                type="button"
                onClick={() => setOpen(i)}
                aria-label={`Ver foto${photo.caption ? `: ${photo.caption}` : ` ${i + 1}`}`}
                className="polaroid block w-full rounded-[6px] bg-[#f6efe0] p-2.5 pb-3 text-left shadow-[0_20px_40px_-18px_hsl(232_70%_3%/0.85)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                style={
                  {
                    '--tilt': `${TILTS[i % TILTS.length]}deg`,
                    '--drop': `${DROPS[i % DROPS.length]}px`,
                  } as React.CSSProperties
                }
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.caption || `Foto de ${childName}`}
                  width={photo.width}
                  height={photo.height}
                  loading="lazy"
                  decoding="async"
                  className="block h-auto w-full rounded-[3px] bg-[#e7dcc4]"
                  style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
                />
                {photo.caption && (
                  <span className="font-display mt-2.5 block px-1 text-center text-base italic leading-snug text-[#2b2a52]">
                    {photo.caption}
                  </span>
                )}
              </button>
            </Reveal>
          ))}
        </ul>
      </div>

      <Lightbox photos={photos} index={open} onIndex={setOpen} childName={childName} />
    </section>
  );
}
