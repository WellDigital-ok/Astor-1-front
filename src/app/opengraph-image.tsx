import { ImageResponse } from 'next/og';
import { loadEvent } from '@/components/landing/data';
import { formatLongDate, formatTimeRange } from '@/components/landing/format';

// Lo que se edita en /admin aparece en ≤ 30 s, aunque el back haya estado caído durante el build
export const revalidate = 30;

export const alt = 'Invitación al cumpleaños';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

// Luna creciente: circulo grande menos un circulo desplazado (interseccion calculada a mano).
function crescentPath(cx: number, cy: number, R: number, cut: number, r2: number) {
  const d = cut;
  const x = (d * d + R * R - r2 * r2) / (2 * d);
  const y = Math.sqrt(Math.max(R * R - x * x, 0));
  const p1 = `${cx + x} ${cy - y}`;
  const p2 = `${cx + x} ${cy + y}`;
  return `M ${p1} A ${R} ${R} 0 1 0 ${p2} A ${r2} ${r2} 0 0 1 ${p1} Z`;
}

export default async function Image() {
  const { settings } = await loadEvent();
  const rand = seeded(7);
  const stars = Array.from({ length: 90 }, () => ({
    x: rand() * 1200,
    y: rand() * 630,
    r: 0.8 + rand() * rand() * 3.2,
    o: 0.35 + rand() * 0.65,
  }));
  // Todo centrado: WhatsApp a veces recorta la imagen al cuadrado del medio
  const moon = crescentPath(600, 118, 62, 44, 56);
  const years = `${settings.age} ${settings.age === 1 ? 'año' : 'años'}`;
  const when = [formatLongDate(settings.date), formatTimeRange(settings.startTime, settings.endTime)]
    .filter(Boolean)
    .join(' · ');

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: '#0b1030' }}>
        <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: 'absolute', left: 0, top: 0 }}>
          <defs>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#080c26" />
              <stop offset="0.55" stopColor="#161c52" />
              <stop offset="1" stopColor="#3a3f86" />
            </linearGradient>
            <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#ffe9b0" stopOpacity="0.45" />
              <stop offset="0.5" stopColor="#ffe9b0" stopOpacity="0.12" />
              <stop offset="1" stopColor="#ffe9b0" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1200" height="630" fill="url(#sky)" />
          <circle cx="600" cy="118" r="170" fill="url(#halo)" />
          {stars.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff6dc" opacity={s.o} />
          ))}
          <path d={moon} fill="#ffeab8" />
        </svg>
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 205,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            color: '#fdf3d8',
          }}
        >
          <div style={{ fontSize: 26, letterSpacing: 7, textTransform: 'uppercase', color: '#c9c3f5', display: 'flex' }}>
            Te invitamos al cumple de
          </div>
          <div style={{ fontSize: 168, fontWeight: 700, lineHeight: 1, marginTop: 8, display: 'flex' }}>
            {settings.childName}
          </div>
          <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1, color: '#f6cf7a', display: 'flex' }}>{years}</div>
          {when && (
            <div style={{ fontSize: 30, marginTop: 26, color: '#e6e1ff', display: 'flex' }}>{when}</div>
          )}
        </div>
      </div>
    ),
    size,
  );
}
