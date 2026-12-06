// Luna creciente en SVG (misma geometria que la imagen para compartir).
export function MoonIcon({ className }: { className?: string }) {
  const R = 60;
  const cut = 44;
  const r2 = 56;
  const x = (cut * cut + R * R - r2 * r2) / (2 * cut);
  const y = Math.sqrt(R * R - x * x);
  const c = 80;
  const p1 = `${c + x} ${c - y}`;
  const p2 = `${c + x} ${c + y}`;
  const d = `M ${p1} A ${R} ${R} 0 1 0 ${p2} A ${r2} ${r2} 0 0 1 ${p1} Z`;
  return (
    <svg viewBox="0 0 160 160" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="moon-fill" cx="0.3" cy="0.4" r="0.85">
          <stop offset="0" stopColor="#fffbe8" />
          <stop offset="0.6" stopColor="#ffe9b0" />
          <stop offset="1" stopColor="#f3cd7c" />
        </radialGradient>
      </defs>
      <path d={d} fill="url(#moon-fill)" transform="translate(-6 0)" />
      <circle cx="52" cy="104" r="5" fill="#e8c46c" opacity="0.35" />
      <circle cx="40" cy="78" r="3.2" fill="#e8c46c" opacity="0.3" />
      <circle cx="64" cy="124" r="2.6" fill="#e8c46c" opacity="0.3" />
    </svg>
  );
}
