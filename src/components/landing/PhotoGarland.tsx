'use client';

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import type { Photo } from '@/lib/api';
import { useScene } from '@/components/scene/store';
import { Lightbox } from './Lightbox';
import { flyStar } from './shootingStar';

const FIRST_ARRIVAL_MS = 450;
const CADENCE_MS = 2200;
const MIN_GAP_MS = 800;
const SETTLE_MS = 1600; // deja terminar el rebote de la última foto antes de arrancar el loop
const MARQUEE_PX_PER_S = 32;
const ROPE_Y = 26; // y de la soga dentro de la banda
const FRAME_TOP = ROPE_Y + 2;
const SWAY_ROOM = 30;

const TILTS = [-3.6, 2.8, -1.8, 3.9, -2.6, 1.9, -4.2];
const AMPS = [1.4, 1.8, 1.2, 2.1, 1.6, 1.3, 1.9];
const DURS = [5.6, 6.8, 6.1, 7.4, 5.9, 6.5, 7.1];

const dimsFor = (vw: number) => (vw < 768 ? { size: 120, gap: 20 } : { size: 164, gap: 30 });

/** Desplazamiento del carril con `count` lugares: centrado mientras entra, pegado a la derecha cuando desborda. */
function offsetFor(count: number, vw: number, pitch: number, gap: number): number {
  const width = count * pitch;
  return width <= vw - gap ? (vw - width) / 2 : vw - width - gap / 2;
}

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

const nextFrames = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

/** Soga: arcos colgantes entre pinzas consecutivas; colas rectas al borde o arcos continuos si ya desborda. */
function ropePath(pins: number, pitch: number, off: number, width: number, arcTails: boolean): string {
  const sag = pitch * 0.2;
  const x = (k: number) => off + (k + 0.5) * pitch;
  const arc = (k: number) => ` Q ${x(k) + pitch / 2} ${ROPE_Y + sag * 2} ${x(k + 1)} ${ROPE_Y}`;
  if (arcTails) {
    const pad = Math.ceil(off / pitch) + 1;
    let d = `M ${x(-pad)} ${ROPE_Y}`;
    for (let k = -pad; k < pins + pad; k += 1) d += arc(k);
    return d;
  }
  if (pins === 0) return `M 0 ${ROPE_Y - 4} L ${width} ${ROPE_Y - 4}`;
  let d = `M 0 ${ROPE_Y - 5} L ${x(0)} ${ROPE_Y}`;
  for (let k = 0; k < pins - 1; k += 1) d += arc(k);
  return `${d} L ${width} ${ROPE_Y - 5}`;
}

function Rope({ pins, pitch, off, width, arcTails, drawn }: { pins: number; pitch: number; off: number; width: number; arcTails: boolean; drawn: boolean }) {
  const d = ropePath(pins, pitch, off, width, arcTails);
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute top-0"
      style={{
        left: -off,
        width,
        height: ROPE_Y + pitch * 0.2 + 8,
        clipPath: drawn ? 'inset(0 0 0 0)' : 'inset(0 100% 0 0)',
        transition: 'clip-path 1.3s cubic-bezier(0.45, 0.05, 0.25, 1)',
      }}
      viewBox={`0 0 ${width} ${ROPE_Y + pitch * 0.2 + 8}`}
    >
      <path d={d} transform="translate(0 3)" fill="none" stroke="rgba(6,8,24,0.45)" strokeWidth="2.6" strokeLinecap="round" />
      <path d={d} fill="none" stroke="#d6c39a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#f4e8c8" strokeOpacity="0.7" strokeWidth="1.2" strokeDasharray="1.6 3.4" strokeLinecap="round" />
    </svg>
  );
}

function Clothespin() {
  return (
    <svg
      aria-hidden="true"
      width="12"
      height="30"
      viewBox="0 0 12 30"
      className="absolute left-1/2 -translate-x-1/2"
      style={{ top: -11, filter: 'drop-shadow(0 1.5px 1.5px rgba(4,6,20,0.55))' }}
    >
      <rect x="0.5" y="0" width="11" height="28" rx="3" fill="#c99a5a" />
      <rect x="1.6" y="1" width="2.2" height="25" rx="1" fill="#e7c48c" opacity="0.75" />
      <rect x="5.4" y="6" width="1.2" height="22" fill="#7d5324" />
      <rect x="0" y="10" width="12" height="3.2" rx="1.2" fill="#a9afb6" />
      <rect x="0" y="10" width="12" height="1.1" rx="0.5" fill="#d9dde2" />
    </svg>
  );
}

type ItemProps = {
  photo: Photo;
  n: number; // índice real de la foto
  left: number;
  size: number;
  mode: 'new' | 'loop' | 'reduced';
  hidden: boolean; // copia duplicada del loop
  total: number;
  onOpen: (n: number) => void;
};

const GarlandItem = memo(function GarlandItem({ photo, n, left, size, mode, hidden, total, onOpen }: ItemProps) {
  const pad = size < 140 ? 5 : 6;
  const k = n % TILTS.length;
  return (
    <li
      aria-hidden={hidden || undefined}
      className={`absolute list-none ${mode === 'new' ? 'garland-drop' : mode === 'reduced' ? 'garland-fade snap-center' : ''}`}
      style={{ left, top: FRAME_TOP, width: size, height: size }}
    >
      <button
        type="button"
        tabIndex={hidden ? -1 : undefined}
        onClick={() => onOpen(n)}
        aria-label={`Ver foto ${n + 1} de ${total}`}
        className={`garland-photo block rounded-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
          mode === 'new' ? 'garland-photo--new' : mode === 'loop' ? 'garland-photo--loop' : 'garland-photo--still'
        }`}
        style={
          {
            '--tilt': `${TILTS[k]}deg`,
            '--amp': `${AMPS[k]}deg`,
            '--dur': `${DURS[k]}s`,
            '--delay': `${-((n * 1.37) % 5).toFixed(2)}s`,
            width: size,
            height: size,
          } as React.CSSProperties
        }
      >
        <Clothespin />
        <span
          className="block bg-[#f7f1e1]"
          style={{ padding: pad, borderRadius: 3, boxShadow: '0 10px 16px -8px rgba(4,6,20,0.7), 0 1px 0 rgba(255,255,255,0.5) inset' }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo.url}
            alt=""
            width={size - pad * 2}
            height={size - pad * 2}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="block bg-[#e7dcc4] object-cover"
            style={{ width: size - pad * 2, height: size - pad * 2, aspectRatio: '1 / 1' }}
          />
        </span>
      </button>
    </li>
  );
});

type Props = {
  photos: Photo[];
  childName: string;
  /** Pasa a true la primera vez que la persona empieza a completar el formulario. */
  started: boolean;
  /** Sube cada vez que se suma un familiar o se completa un invitado: trae la próxima foto ya. */
  nudge: number;
};

function PhotoGarlandImpl({ photos, childName, started, nudge }: Props) {
  const reduced = useScene((s) => s.reducedMotion);
  const total = photos.length;

  const [vw, setVw] = useState(0);
  const [shown, setShown] = useState(false);
  const [ropeDrawn, setRopeDrawn] = useState(false);
  const [arrived, setArrived] = useState(0);
  const [reserved, setReserved] = useState(0);
  const [settled, setSettled] = useState(false);
  const [inView, setInView] = useState(true);
  const [touching, setTouching] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const aliveRef = useRef(false);
  const arrivedRef = useRef(0);
  const flyingRef = useRef(false);
  const lastLaunchRef = useRef(-1e9);
  const lastLandRef = useRef(0);
  const seenNudge = useRef(nudge);
  const dimsRef = useRef({ vw: 0, ...dimsFor(0) });

  const { size, gap } = dimsFor(vw);
  const pitch = size + gap;
  dimsRef.current = { vw, size, gap };

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    const read = () => setVw(document.documentElement.clientWidth);
    read();
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, []);

  // La soga se dibuja de izquierda a derecha en cuanto se monta.
  useEffect(() => {
    if (!shown) return;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setRopeDrawn(true)));
    return () => cancelAnimationFrame(id);
  }, [shown]);

  // Fuera de pantalla se frena el loop y las llegadas automáticas.
  useEffect(() => {
    const el = rootRef.current;
    if (!shown || !el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);

  const land = useCallback(
    (photo: Photo) => {
      arrivedRef.current += 1;
      lastLandRef.current = performance.now();
      flyingRef.current = false;
      setArrived(arrivedRef.current);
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
    const slot = arrivedRef.current + 1;
    await preload(photo.url);
    if (!aliveRef.current) return;
    setShown(true);
    await nextFrames();
    if (!aliveRef.current) return;
    setReserved(slot);
    const root = rootRef.current;
    if (root) {
      const { vw: w, size: s, gap: g } = dimsRef.current;
      const rect = root.getBoundingClientRect();
      const p = s + g;
      const x = Math.min(Math.max(rect.left + offsetFor(slot, w, p, g) + (slot - 1) * p + p / 2, 24), w - 24);
      // si la soga quedó fuera de pantalla, la estrella aterriza en el borde
      const y = Math.min(Math.max(rect.top + ROPE_Y, 36), window.innerHeight - 36);
      await flyStar({ x, y });
      if (!aliveRef.current) return;
    }
    land(photo);
  }, [photos, total, land]);

  // Sin movimiento: al empezar aparecen todas con un fundido.
  useEffect(() => {
    if (!reduced || !started || total === 0 || arrivedRef.current >= total) return;
    arrivedRef.current = total;
    setShown(true);
    setReserved(total);
    setArrived(total);
  }, [reduced, started, total]);

  // Cadencia: la primera enseguida, el resto mientras la soga está a la vista.
  useEffect(() => {
    if (!started || reduced || arrived >= total) return;
    const first = arrived === 0;
    if (!first && !inView) return;
    const wait = first ? FIRST_ARRIVAL_MS : CADENCE_MS;
    const since = first ? 0 : performance.now() - lastLandRef.current;
    const id = window.setTimeout(() => void launch(), Math.max(0, wait - since));
    return () => window.clearTimeout(id);
  }, [started, reduced, arrived, total, inView, launch]);

  // El formulario empuja: agregar un familiar o completar un invitado trae la próxima foto.
  useEffect(() => {
    if (nudge <= seenNudge.current) return;
    seenNudge.current = nudge;
    if (started && !reduced) void launch();
  }, [nudge, started, reduced, launch]);

  useEffect(() => {
    if (reduced || total === 0 || arrived < total) return;
    const id = window.setTimeout(() => setSettled(true), SETTLE_MS);
    return () => window.clearTimeout(id);
  }, [reduced, arrived, total]);

  const openAt = useCallback((n: number) => setLightbox(n), []);

  if (total === 0 || !shown || vw === 0) return null;

  const overflowing = total * pitch > vw - gap;
  const marquee = !reduced && settled && arrived >= total && overflowing;
  const loopPx = total * pitch;
  const pins = marquee ? total * 2 : reserved;
  const trackW = pins * pitch;
  const tx = offsetFor(reserved, vw, pitch, gap);
  const phase = loopPx - vw + gap / 2; // donde quedó el carril al terminar de llegar
  const paused = touching || lightbox !== null || !inView;
  const bandH = FRAME_TOP + size + SWAY_ROOM;

  const items = photos.slice(0, arrived);
  const track = (
    <div
      className={`garland-track absolute left-0 top-0 ${marquee ? 'garland-track--loop' : ''}`}
      data-paused={paused ? '1' : undefined}
      style={
        reduced
          ? { position: 'relative', width: trackW, height: bandH, margin: '0 auto' }
          : marquee
            ? ({
                width: trackW,
                height: bandH,
                '--loop': `${loopPx}px`,
                '--loop-dur': `${loopPx / MARQUEE_PX_PER_S}s`,
                '--loop-delay': `-${phase / MARQUEE_PX_PER_S}s`,
              } as React.CSSProperties)
            : {
                width: trackW,
                height: bandH,
                transform: `translate3d(${tx}px,0,0)`,
                transition: 'transform 0.9s cubic-bezier(0.22, 1, 0.36, 1)',
                willChange: 'transform',
              }
      }
    >
      <Rope
        pins={pins}
        pitch={pitch}
        off={reduced || marquee ? 0 : vw}
        width={trackW + (reduced || marquee ? 0 : vw * 2)}
        arcTails={reduced || marquee || reserved * pitch > vw - gap}
        drawn={ropeDrawn || reduced}
      />
      <ul className="m-0 p-0">
        {items.map((photo, i) => (
          <GarlandItem
            key={photo.id}
            photo={photo}
            n={i}
            left={i * pitch + gap / 2}
            size={size}
            mode={reduced ? 'reduced' : 'new'}
            hidden={false}
            total={total}
            onOpen={openAt}
          />
        ))}
        {marquee &&
          items.map((photo, i) => (
            <GarlandItem
              key={`${photo.id}-loop`}
              photo={photo}
              n={i}
              left={(i + total) * pitch + gap / 2}
              size={size}
              mode="loop"
              hidden
              total={total}
              onOpen={openAt}
            />
          ))}
      </ul>
    </div>
  );

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={`Fotos de ${childName}`}
      className="relative mt-14 w-full select-none md:mt-20"
      style={{ height: bandH }}
      onPointerDown={(e) => {
        if (e.pointerType === 'touch') setTouching(true);
      }}
      onPointerUp={() => setTouching(false)}
      onPointerCancel={() => setTouching(false)}
    >
      <div
        className={`garland-clip relative h-full w-full ${reduced ? 'overflow-x-auto snap-x snap-proximity' : 'overflow-hidden'}`}
        // el foco sobre una foto fuera de cuadro no debe mover el carril
        onScroll={(e) => {
          if (!reduced) e.currentTarget.scrollLeft = 0;
        }}
      >
        {track}
      </div>
      <Lightbox photos={items} index={lightbox} onIndex={setLightbox} childName={childName} />
    </div>
  );
}

export const PhotoGarland = memo(PhotoGarlandImpl);
