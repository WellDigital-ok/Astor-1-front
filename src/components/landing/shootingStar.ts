/**
 * Estrella fugaz en DOM puro (Web Animations API): sólo transform y opacity.
 * Se crea en <body>, vuela hasta el punto de impacto, hace chispas y se borra.
 * No toca el canvas WebGL de fondo (pointer-events: none, uno solo en la página).
 */

const CREAM = 'hsl(44 90% 90%)';
const GOLD = 'hsl(40 92% 68%)';
const TAIL_LEN = 280;
const SPARKS = 14;

type Point = { x: number; y: number };

function layer(): HTMLDivElement {
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:60;will-change:transform,opacity;';
  return el;
}

/** Punto de partida: arriba y a la derecha del destino, fuera del viewport. */
function startPoint(to: Point): Point {
  const vw = window.innerWidth;
  const dx = 240 + Math.random() * Math.max(220, vw * 0.35);
  return { x: Math.min(vw + 60, to.x + dx), y: -90 - Math.random() * 40 };
}

function burst(at: Point): void {
  const root = layer();
  root.style.transform = `translate(${at.x}px, ${at.y}px)`;

  const glow = document.createElement('span');
  glow.style.cssText = `position:absolute;left:-40px;top:-40px;width:80px;height:80px;border-radius:50%;background:radial-gradient(circle, ${CREAM} 0%, hsl(40 92% 68% / 0.45) 38%, transparent 70%);`;
  root.appendChild(glow);
  const anims: Animation[] = [
    glow.animate(
      [
        { transform: 'scale(0.2)', opacity: 0.95 },
        { transform: 'scale(1.5)', opacity: 0 },
      ],
      { duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
    ),
  ];

  for (let i = 0; i < SPARKS; i += 1) {
    const a = (i / SPARKS) * Math.PI * 2 + Math.random() * 0.4;
    const r = 38 + Math.random() * 56;
    const size = 3 + Math.random() * 3;
    const s = document.createElement('span');
    s.style.cssText = `position:absolute;left:${-size / 2}px;top:${-size / 2}px;width:${size}px;height:${size}px;border-radius:50%;background:${i % 3 === 0 ? GOLD : CREAM};box-shadow:0 0 8px 1px hsl(44 90% 80% / 0.8);`;
    root.appendChild(s);
    anims.push(
      s.animate(
        [
          { transform: 'translate(0, 0) scale(1)', opacity: 1 },
          { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r + 10}px) scale(0.1)`, opacity: 0 },
        ],
        { duration: 600 + Math.random() * 350, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' },
      ),
    );
  }
  document.body.appendChild(root);
  void Promise.allSettled(anims.map((a) => a.finished)).then(() => root.remove());
}

/**
 * Lanza una estrella fugaz hasta `to` (coordenadas de viewport).
 * Resuelve en el instante del impacto; las chispas siguen solas.
 */
export function flyStar(to: Point): Promise<void> {
  const from = startPoint(to);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const duration = Math.round(Math.min(1500, 620 + dist * 0.45));

  const root = layer();
  root.style.opacity = '0';
  const tail = document.createElement('span');
  tail.style.cssText = `position:absolute;left:${-TAIL_LEN}px;top:-1.5px;width:${TAIL_LEN}px;height:3px;border-radius:3px;background:linear-gradient(90deg, transparent 0%, hsl(40 92% 68% / 0.25) 45%, ${CREAM} 100%);filter:blur(0.4px);`;
  const halo = document.createElement('span');
  halo.style.cssText = `position:absolute;left:-14px;top:-14px;width:28px;height:28px;border-radius:50%;background:radial-gradient(circle, ${CREAM} 0%, hsl(40 92% 68% / 0.5) 40%, transparent 72%);`;
  const head = document.createElement('span');
  head.style.cssText = `position:absolute;left:-4px;top:-4px;width:8px;height:8px;border-radius:50%;background:#fffaf0;box-shadow:0 0 12px 3px hsl(44 90% 82% / 0.9);`;
  root.append(tail, halo, head);
  document.body.appendChild(root);

  const rot = `rotate(${angle}rad)`;
  const anim = root.animate(
    [
      { transform: `translate(${from.x}px, ${from.y}px) ${rot}`, opacity: 0 },
      { transform: `translate(${from.x + dx * 0.1}px, ${from.y + dy * 0.1}px) ${rot}`, opacity: 1, offset: 0.1 },
      { transform: `translate(${to.x}px, ${to.y}px) ${rot}`, opacity: 1 },
    ],
    { duration, easing: 'cubic-bezier(0.35, 0.2, 0.7, 0.95)', fill: 'forwards' },
  );
  return anim.finished.then(
    () => {
      root.remove();
      burst(to);
    },
    () => root.remove(),
  );
}
