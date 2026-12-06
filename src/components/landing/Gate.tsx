'use client';

import { useRef } from 'react';
import { cn } from '@/lib/utils';
import { MoonIcon } from './MoonIcon';

export type GatePhase = 'open' | 'closing' | 'closed';

type Props = {
  phase: GatePhase;
  childName: string;
  age: number;
  hasMusic: boolean;
  onEnter: (withSound: boolean) => void;
};

const SPARKS = [
  { x: '14%', y: '22%', s: 3, d: '0s' },
  { x: '82%', y: '18%', s: 2, d: '1.2s' },
  { x: '70%', y: '70%', s: 3, d: '2.1s' },
  { x: '22%', y: '74%', s: 2, d: '0.6s' },
  { x: '90%', y: '48%', s: 2, d: '2.8s' },
  { x: '8%', y: '50%', s: 2, d: '1.7s' },
];

export function Gate({ phase, childName, age, hasMusic, onEnter }: Props) {
  const done = useRef(false);
  if (phase === 'closed') return null;
  const closing = phase === 'closing';

  const enter = (withSound: boolean) => {
    if (done.current) return;
    done.current = true;
    onEnter(withSound);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Invitación al cumpleaños de ${childName}`}
      inert={closing}
      className={cn(
        'gate fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center transition-opacity duration-[1100ms] ease-out',
        closing ? 'pointer-events-none opacity-0' : 'opacity-100',
      )}
      style={{
        background:
          'radial-gradient(ellipse at 50% 42%, hsl(232 60% 22% / 0.8) 0%, hsl(232 62% 10% / 0.93) 62%, hsl(232 62% 7% / 0.97) 100%)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
      }}
    >
      <noscript>
        <style>{'.gate{display:none!important}'}</style>
      </noscript>
      {SPARKS.map((p, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="css-star absolute rounded-full bg-moon"
          style={{ left: p.x, top: p.y, width: p.s, height: p.s, animationDelay: p.d }}
        />
      ))}

      <h2 className="mb-10 font-display leading-[0.9] text-foreground">
        <span className="block text-[clamp(4rem,18vw,9rem)] font-light">{childName}</span>
        <span className="mt-2 block text-[clamp(1.75rem,7vw,3.25rem)] italic text-gold">cumple {age}</span>
      </h2>

      <button
        type="button"
        onClick={() => enter(true)}
        aria-label="Tocá la luna para entrar a la invitación"
        className={cn(
          'moon-button relative grid h-32 w-32 place-items-center rounded-full sm:h-40 sm:w-40',
          closing && 'scale-[2.2] opacity-0',
        )}
      >
        <span
          aria-hidden="true"
          className="absolute inset-[-40%] rounded-full"
          style={{ background: 'radial-gradient(circle, hsl(44 90% 80% / 0.26) 0%, transparent 62%)' }}
        />
        <MoonIcon className="relative h-full w-full" />
      </button>

      <p className="mt-8 text-sm uppercase tracking-[0.32em] text-lavender">Tocá la luna para entrar</p>

      {hasMusic && (
        <button
          type="button"
          onClick={() => enter(false)}
          className="gate-hint mt-6 min-h-11 rounded-full px-5 text-sm text-muted-foreground underline decoration-white/30 underline-offset-4 transition-colors hover:text-foreground"
        >
          entrar sin sonido
        </button>
      )}
    </div>
  );
}
