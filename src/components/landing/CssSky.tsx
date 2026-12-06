// Respaldo estatico: degradado + estrellas CSS. Queda debajo del canvas y es el cielo si no hay WebGL.
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const STARS = (() => {
  const r = rng(11);
  return Array.from({ length: 70 }, () => {
    const x = (r() * 100).toFixed(2);
    const y = (r() * 100).toFixed(2);
    const size = 1 + Math.floor(r() * r() * 3);
    const op = (0.35 + r() * 0.6).toFixed(2);
    return { x, y, size, op, twinkle: r() < 0.25, delay: (r() * 4).toFixed(1) };
  });
})();

export function CssSky() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-0 overflow-hidden" style={{ height: '100lvh' }}>
      {STARS.map((s, i) => (
        <span
          key={i}
          className={s.twinkle ? 'css-star absolute rounded-full bg-[#fff3d6]' : 'absolute rounded-full bg-[#fff3d6]'}
          style={{
            left: `${s.x}%`,
            top: `${s.y}%`,
            width: s.size,
            height: s.size,
            opacity: Number(s.op),
            animationDelay: `${s.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
