'use client';

import { useEffect, useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { Photo } from '@/lib/api';
import { lockScroll, unlockScroll } from './scroll';

type Props = {
  photos: Photo[];
  index: number | null;
  onIndex: (i: number | null) => void;
  childName: string;
};

const SWIPE_PX = 50;

const iconBtn =
  'absolute grid h-12 w-12 place-items-center rounded-full bg-black/40 text-foreground backdrop-blur transition-colors hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

/** Radix Dialog da foco atrapado, Esc y aria-modal; sumamos flechas y swipe. */
export function Lightbox({ photos, index, onIndex, childName }: Props) {
  const open = index !== null;
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    lockScroll();
    return () => unlockScroll();
  }, [open]);

  const go = (delta: number) => {
    if (index === null) return;
    onIndex((index + delta + photos.length) % photos.length);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const photo = index !== null ? photos[index] : null;

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onIndex(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-[hsl(232_60%_5%/0.92)] backdrop-blur-md data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-[71] flex flex-col items-center justify-center p-4 focus:outline-none"
          onPointerDown={(e) => {
            touchX.current = e.pointerType === 'touch' ? e.clientX : null;
          }}
          onPointerUp={(e) => {
            if (touchX.current === null) return;
            const dx = e.clientX - touchX.current;
            touchX.current = null;
            if (Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
          }}
        >
          <Dialog.Title className="visually-hidden">
            Foto {index !== null ? index + 1 : ''} de {photos.length} de {childName}
          </Dialog.Title>
          {photo && (
            <figure className="flex max-h-full max-w-full flex-col items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={photo.id}
                src={photo.url}
                alt={photo.caption || `Foto de ${childName}`}
                decoding="async"
                className="max-h-[78svh] w-auto max-w-full rounded-lg object-contain shadow-[0_30px_80px_-20px_black]"
              />
              {photo.caption && (
                <figcaption className="font-display max-w-xl text-balance text-center text-xl italic text-foreground">
                  {photo.caption}
                </figcaption>
              )}
            </figure>
          )}

          <Dialog.Close aria-label="Cerrar" className={`${iconBtn} right-4 top-4`}>
            <X className="h-5 w-5" aria-hidden="true" />
          </Dialog.Close>
          {photos.length > 1 && (
            <>
              <button type="button" aria-label="Foto anterior" onClick={() => go(-1)} className={`${iconBtn} left-3 top-1/2 -translate-y-1/2`}>
                <ChevronLeft className="h-6 w-6" aria-hidden="true" />
              </button>
              <button type="button" aria-label="Foto siguiente" onClick={() => go(1)} className={`${iconBtn} right-3 top-1/2 -translate-y-1/2`}>
                <ChevronRight className="h-6 w-6" aria-hidden="true" />
              </button>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
