import { CalendarPlus, Clock, MapPin, Navigation } from 'lucide-react';
import { mapsEmbedUrl, mapsLink, type EventSettings } from '@/lib/api';
import { calendarUrl, dateParts, formatTimeRange } from './format';
import { Reveal } from './Reveal';

const linkBase =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-base font-semibold transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background';

export function Fiesta({ settings }: { settings: EventSettings }) {
  const parts = dateParts(settings.date);
  const time = formatTimeRange(settings.startTime, settings.endTime);
  const cal = calendarUrl(settings);
  const { venue } = settings;
  const hasPlace = Boolean(venue.name || venue.address);
  // `message` guarda las indicaciones de qué llevar, una por línea
  const toBring = settings.message.split('\n').map((l) => l.trim()).filter(Boolean);

  return (
    <section
      data-section="fiesta"
      id="fiesta"
      aria-labelledby="fiesta-title"
      className="relative px-6 py-24 md:px-12 md:py-40"
    >
      <div className="mx-auto grid max-w-6xl gap-14 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <Reveal as="h2" className="text-sm uppercase tracking-[0.32em] text-lavender">
            <span id="fiesta-title">La fiesta</span>
          </Reveal>

          {parts && (
            <Reveal delay={120} className="mt-6">
              <time dateTime={settings.date} className="block">
                <span className="block text-lg capitalize text-powder md:text-xl">{parts.weekday}</span>
                <span className="font-display block text-[clamp(6rem,22vw,11rem)] font-light leading-[0.85] text-gold">
                  {parts.day}
                </span>
                <span className="font-display block text-3xl italic text-foreground md:text-4xl">de {parts.month}</span>
              </time>
            </Reveal>
          )}

          <Reveal delay={240} className="mt-10 space-y-5">
            {time && (
              <p className="flex items-center gap-3 text-xl text-foreground">
                <Clock className="h-5 w-5 shrink-0 text-gold" aria-hidden="true" />
                <span>{time}</span>
              </p>
            )}
            {hasPlace && (
              <p className="flex items-start gap-3 text-xl text-foreground">
                <MapPin className="mt-1 h-5 w-5 shrink-0 text-gold" aria-hidden="true" />
                <span>
                  <span className="block font-semibold">{venue.name}</span>
                  {venue.address && <span className="block text-base text-muted-foreground">{venue.address}</span>}
                </span>
              </p>
            )}
          </Reveal>

          <Reveal delay={360} className="mt-10 flex flex-wrap gap-3">
            {hasPlace && (
              <a
                href={mapsLink(venue)}
                target="_blank"
                rel="noopener noreferrer"
                className={`${linkBase} bg-primary text-primary-foreground shadow-[0_10px_40px_-10px_hsl(42_88%_74%/0.6)]`}
              >
                <Navigation className="h-4 w-4" aria-hidden="true" />
                Cómo llegar
              </a>
            )}
            {cal && (
              <a
                href={cal}
                target="_blank"
                rel="noopener noreferrer"
                className={`${linkBase} border border-white/20 bg-white/5 text-foreground hover:bg-white/10`}
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                Agendar
              </a>
            )}
          </Reveal>
        </div>

        <div className="space-y-10 lg:col-span-7 lg:pt-16">
          {toBring.length > 0 && (
            <Reveal delay={150}>
              <h3 className="text-sm uppercase tracking-[0.32em] text-lavender">Para llevar</h3>
              <ul className="mt-5 flex flex-wrap gap-3">
                {toBring.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 font-display text-xl text-foreground md:text-2xl"
                  >
                    <span aria-hidden="true" className="text-gold">✦</span>
                    {item}
                  </li>
                ))}
              </ul>
            </Reveal>
          )}

          {hasPlace && (
            <Reveal delay={300}>
              <div className="relative overflow-hidden rounded-[2rem] border border-white/15 shadow-[0_40px_90px_-40px_hsl(232_70%_3%/0.95),0_0_0_6px_hsl(232_45%_14%/0.6)]">
                <iframe
                  title={`Mapa: ${venue.name || venue.address}`}
                  src={mapsEmbedUrl(venue)}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                  className="block aspect-[4/3] w-full border-0 md:aspect-[16/10]"
                  style={{ filter: 'invert(0.9) hue-rotate(205deg) saturate(0.5) brightness(0.92) contrast(0.95)' }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[2rem]"
                  style={{ boxShadow: 'inset 0 0 60px 8px hsl(232 55% 9% / 0.55)' }}
                />
              </div>
            </Reveal>
          )}
        </div>
      </div>
    </section>
  );
}
