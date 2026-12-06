import type { EventSettings } from '@/lib/api';
import { formatLongDate } from './format';
import { Reveal } from './Reveal';

export function Hero({ settings, entered }: { settings: EventSettings; entered: boolean }) {
  const when = formatLongDate(settings.date);
  return (
    <section
      data-section="hero"
      aria-labelledby="hero-title"
      className="relative flex min-h-[100svh] flex-col justify-between px-6 pb-8 pt-8 md:px-12"
    >
      <Reveal show={entered} delay={2200} className="flex items-center justify-between text-xs uppercase tracking-[0.28em] text-powder md:text-sm">
        <span className="hidden sm:inline">Invitación</span>
        {when && <span className="sm:text-right">{when}</span>}
      </Reveal>

      <div className="mx-auto flex w-full max-w-3xl flex-col items-center pb-6 text-center md:pb-10">
        <Reveal show={entered} delay={2600}>
          <h1 id="hero-title" className="text-sm uppercase tracking-[0.34em] text-lavender md:text-base">
            {settings.childName} cumple {settings.age}
          </h1>
        </Reveal>
        {settings.headline && (
          <Reveal show={entered} delay={3000}>
            <p className="font-display mt-4 text-balance text-3xl italic leading-tight text-foreground md:text-5xl">
              {settings.headline}
            </p>
          </Reveal>
        )}
        <Reveal show={entered} delay={3600} className="mt-10 flex flex-col items-center gap-3 text-xs uppercase tracking-[0.28em] text-muted-foreground">
          <span>Deslizá</span>
          <span aria-hidden="true" className="relative block h-12 w-px overflow-hidden bg-white/10">
            <span className="cue-line absolute inset-0 block bg-moon" />
          </span>
        </Reveal>
      </div>
    </section>
  );
}
