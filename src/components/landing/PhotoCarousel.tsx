'use client';

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import type { Photo } from '@/lib/api';
import { useScene } from '@/components/scene/store';
import { Lightbox } from './Lightbox';
import { flyStar } from './shootingStar';

const TILTS = [-3.2, 2.4, -1.4, 3.1, -2.2, 1.6];
const FIRST_ARRIVAL_MS = 900;
const CADENCE_MS = 2800;
const REDUCED_CADENCE_MS = 900;
const MIN_GAP_MS = 800;
const AUTOPLAY_MS = 4000;
const TOUCH_HOLD_MS = 6000;
const SWIPE_PX = 50;
const DOT_WINDOW = 7;
const MOUNT_RADIUS = 2; // slides montados alrededor de la activa

const tiltOf = (i: number) => TILTS[i % TILTS.length];

const preloaded = new Map<string, Promise<void>>();
/** Baja y decodifica la imagen para que la estrella nunca aterrice en blanco. */
function preload(url: string): Promise<void> {
  const cached = preloaded.get(url);
  if (cached) return cached;
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  const p = img.decode().catch(() => undefined);
  preloaded.set(url, p);
  return p;
}

const navBtn =
  'grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/15 bg-white/[0.06] text-foreground transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

type Props = {
  photos: Photo[];
  childName: string;
  /** Sube cada vez que se suma un familiar o se completa un invitado: trae la próxima foto ya. */
  nudge: number;
};

function PhotoCarouselImpl({ photos, childName, nudge }: Props) {
  const reduced = useScene((s) => s.reducedMotion);
  const total = photos.length;

  const [arrived, setArrived] = useState(0);
  const [index, setIndex] = useState(0);
  const [inView, setInView] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [announce, setAnnounce] = useState('');

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const figRefs = useRef(new Map<string, HTMLElement>());
  const bloomRef = useRef<string | null>(null);
  const [bloomId, setBloomId] = useState<string | null>(null);

  const aliveRef = useRef(false);
  const arrivedRef = useRef(0);
  const flyingRef = useRef(false);
  const lastLaunchRef = useRef(-1e9);
  const lastLandRef = useRef(0);
  const hoverRef = useRef(false);
  const focusRef = useRef(false);
  const touchUntilRef = useRef(0);
  const touchX = useRef<number | null>(null);
  const swipedRef = useRef(false);
  const seenNudge = useRef(nudge);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  // En pantalla o no: pausa llegadas y autoplay fuera de vista.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const land = useCallback(
    (photo: Photo) => {
      arrivedRef.current += 1;
      lastLandRef.current = performance.now();
      flyingRef.current = false;
      setArrived(arrivedRef.current);
      setIndex(arrivedRef.current - 1);
      bloomRef.current = photo.id;
      setBloomId(photo.id);
      if (arrivedRef.current < total) void preload(photos[arrivedRef.current].url);
    },
    [photos, total],
  );

  const launch = useCallback(async () => {
    if (flyingRef.current || arrivedRef.current >= total) return;
    const now = performance.now();
    if (now - lastLaunchRef.current < MIN_GAP_MS) return;
    flyingRef.current = true;
    lastLaunchRef.current = now;
    const photo = photos[arrivedRef.current];
    await preload(photo.url);
    if (!aliveRef.current) return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!reduced && rect) {
      // si el cuadro quedó fuera de pantalla (mobile, mientras se llena el form) aterriza en el borde
      const y = Math.min(Math.max(rect.top + rect.height / 2, 36), window.innerHeight - 36);
      await flyStar({ x: rect.left + rect.width / 2, y });
      if (!aliveRef.current) return;
    }
    land(photo);
  }, [photos, total, reduced, land]);

  // Cadencia mientras la sección está a la vista.
  useEffect(() => {
    if (!inView || arrived >= total) return;
    const wait = arrived === 0 ? FIRST_ARRIVAL_MS : reduced ? REDUCED_CADENCE_MS : CADENCE_MS;
    const since = arrived === 0 ? 0 : performance.now() - lastLandRef.current;
    const id = window.setTimeout(() => void launch(), Math.max(0, wait - since));
    return () => window.clearTimeout(id);
  }, [inView, arrived, total, reduced, launch]);

  // El formulario empuja: agregar un familiar o completar un invitado trae la próxima foto.
  useEffect(() => {
    if (nudge <= seenNudge.current) return;
    seenNudge.current = nudge;
    void launch();
  }, [nudge, launch]);

  // Bloom de la foto que acaba de aterrizar.
  useEffect(() => {
    if (!bloomId || bloomRef.current !== bloomId) return;
    bloomRef.current = null;
    const el = figRefs.current.get(bloomId);
    if (!el) return;
    const tilt = tiltOf(photos.findIndex((p) => p.id === bloomId));
    if (reduced) {
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, easing: 'ease-out' });
      return;
    }
    el.animate(
      [
        { opacity: 0, transform: `scale(0.5) rotate(${tilt * 4}deg)`, filter: 'blur(14px) brightness(1.7)' },
        { opacity: 1, transform: `scale(1.05) rotate(${tilt}deg)`, filter: 'blur(2px) brightness(1.2)', offset: 0.6 },
        { opacity: 1, transform: `scale(1) rotate(${tilt}deg)`, filter: 'blur(0px) brightness(1)' },
      ],
      { duration: 950, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
  }, [bloomId, photos, reduced]);

  const go = useCallback(
    (to: number, manual: boolean) => {
      if (arrived < 1) return;
      const next = ((to % arrived) + arrived) % arrived;
      setIndex(next);
      if (manual) {
        touchUntilRef.current = performance.now() + TOUCH_HOLD_MS;
        setAnnounce(`Foto ${next + 1} de ${arrived}`);
      }
    },
    [arrived],
  );

  // Autoplay suave cuando ya llegaron todas.
  useEffect(() => {
    if (reduced || !inView || total < 2 || arrived < total || lightbox !== null) return;
    const id = window.setInterval(() => {
      if (hoverRef.current || focusRef.current || performance.now() < touchUntilRef.current) return;
      setIndex((i) => (i + 1) % total);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [reduced, inView, total, arrived, lightbox]);

  const multi = arrived > 1;
  const dotStart = Math.min(Math.max(index - Math.floor(DOT_WINDOW / 2), 0), Math.max(0, arrived - DOT_WINDOW));
  const dots = Array.from({ length: Math.min(DOT_WINDOW, arrived) }, (_, k) => dotStart + k);

  return (
    <div
      ref={rootRef}
      role="group"
      aria-roledescription="carrusel"
      aria-label={`Fotos de ${childName}`}
      onPointerEnter={(e) => {
        hoverRef.current = e.pointerType === 'mouse';
      }}
      onPointerLeave={() => {
        hoverRef.current = false;
      }}
      onFocus={() => {
        focusRef.current = true;
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) focusRef.current = false;
      }}
    >
      <div
        ref={stageRef}
        className="carousel-stage relative touch-pan-y select-none"
        onPointerDown={(e) => {
          swipedRef.current = false;
          if (e.pointerType === 'touch') {
            touchX.current = e.clientX;
            touchUntilRef.current = performance.now() + TOUCH_HOLD_MS;
          }
        }}
        onPointerUp={(e) => {
          if (touchX.current === null) return;
          const dx = e.clientX - touchX.current;
          touchX.current = null;
          if (multi && Math.abs(dx) > SWIPE_PX) {
            swipedRef.current = true;
            go(index + (dx < 0 ? 1 : -1), true);
          }
        }}
        onPointerCancel={() => {
          touchX.current = null;
        }}
      >
        {arrived === 0 && (
          <div className="absolute inset-0 grid place-items-center">
            <div className="flex aspect-[4/5] h-[88%] max-w-full flex-col items-center justify-center gap-3 rounded-[10px] border border-dashed border-white/20 bg-white/[0.03] px-6 text-center">
              <Sparkles className="h-6 w-6 text-gold/70" aria-hidden="true" />
              <p className="font-display text-xl italic text-muted-foreground">Mirá el cielo…</p>
              <p className="text-sm text-muted-foreground/80">Las fotos de {childName} llegan en estrellas fugaces.</p>
            </div>
          </div>
        )}

        {photos.slice(0, arrived).map((photo, i) => {
          if (Math.abs(i - index) > MOUNT_RADIUS) return null;
          const active = i === index;
          const side = i < index ? -1 : 1;
          return (
            <div
              key={photo.id}
              aria-hidden={!active}
              inert={!active}
              className="absolute inset-0 grid place-items-center px-2 transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none"
              style={{
                opacity: active ? 1 : 0,
                transform: active ? 'none' : `translateX(${side * 12}%) scale(0.92)`,
              }}
            >
              <button
                type="button"
                ref={(el) => {
                  if (el) figRefs.current.set(photo.id, el);
                  else figRefs.current.delete(photo.id);
                }}
                onClick={() => {
                  if (!swipedRef.current) setLightbox(i);
                }}
                aria-label={`Ampliar foto ${i + 1} de ${arrived}${photo.caption ? `: ${photo.caption}` : ''}`}
                className="polaroid flex max-w-full flex-col rounded-[6px] bg-[#f6efe0] p-2.5 pb-3 text-left shadow-[0_20px_40px_-18px_hsl(232_70%_3%/0.85)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                style={{ '--tilt': `${tiltOf(i)}deg` } as React.CSSProperties}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.caption || `Foto de ${childName}`}
                  width={photo.width}
                  height={photo.height}
                  decoding="async"
                  draggable={false}
                  className="carousel-img block h-auto w-auto max-w-full rounded-[3px] bg-[#e7dcc4]"
                />
                {photo.caption && (
                  <span className="font-display mt-2.5 block px-1 text-center text-base italic leading-snug text-[#2b2a52]">
                    {photo.caption}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {multi && (
        <div className="mt-3 flex items-center justify-center gap-3">
          <button type="button" aria-label="Foto anterior" onClick={() => go(index - 1, true)} className={navBtn}>
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="flex items-center" role="group" aria-label="Elegir foto">
            {dots.map((i) => (
              <button
                key={i}
                type="button"
                aria-label={`Ir a la foto ${i + 1}`}
                aria-current={i === index ? 'true' : undefined}
                onClick={() => go(i, true)}
                className="grid h-6 w-6 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span
                  className={`block rounded-full transition-all duration-300 ${
                    i === index ? 'h-2.5 w-2.5 bg-primary shadow-[0_0_10px_hsl(42_88%_74%/0.8)]' : 'h-1.5 w-1.5 bg-white/35'
                  }`}
                />
              </button>
            ))}
          </div>
          <button type="button" aria-label="Foto siguiente" onClick={() => go(index + 1, true)} className={navBtn}>
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}

      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announce}
      </p>

      <Lightbox photos={photos.slice(0, arrived)} index={lightbox} onIndex={setLightbox} childName={childName} />
    </div>
  );
}

export const PhotoCarousel = memo(PhotoCarouselImpl);
