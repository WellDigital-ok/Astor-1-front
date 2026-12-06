// Alfabeto de constelaciones: cada glifo son polilineas sobre una grilla de 4 x 6.
// Los vertices son estrellas; las aristas, las lineas luminosas de la carta celeste.

type Pt = readonly [number, number];

export const GLYPH_W = 4;
export const GLYPH_H = 6;
const LETTER_GAP = 1.5;
const SPACE_W = 2.5;

const OCT: Pt[] = [[1, 0], [3, 0], [4, 1.5], [4, 4.5], [3, 6], [1, 6], [0, 4.5], [0, 1.5], [1, 0]];
const P_BODY: Pt[] = [[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [2, 3], [0, 3]];

const GLYPHS: Record<string, Pt[][]> = {
  A: [[[0, 0], [1, 3], [2, 6], [3, 3], [4, 0]], [[1, 3], [3, 3]]],
  B: [[[0, 0], [0, 6], [2.5, 6], [3.5, 5], [3.5, 4], [2.5, 3], [0, 3]], [[2.5, 3], [3.5, 2], [3.5, 1], [2.5, 0], [0, 0]]],
  C: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1]]],
  D: [[[0, 0], [0, 6], [2, 6], [4, 4], [4, 2], [2, 0], [0, 0]]],
  E: [[[4, 6], [0, 6], [0, 3], [0, 0], [4, 0]], [[0, 3], [3, 3]]],
  F: [[[4, 6], [0, 6], [0, 3], [0, 0]], [[0, 3], [3, 3]]],
  G: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 3], [2, 3]]],
  H: [[[0, 0], [0, 3], [0, 6]], [[4, 0], [4, 3], [4, 6]], [[0, 3], [4, 3]]],
  I: [[[1, 6], [2, 6], [3, 6]], [[2, 6], [2, 0]], [[1, 0], [2, 0], [3, 0]]],
  J: [[[4, 6], [4, 1], [3, 0], [1, 0], [0, 1]]],
  K: [[[0, 0], [0, 3], [0, 6]], [[4, 6], [0, 3], [4, 0]]],
  L: [[[0, 6], [0, 0], [4, 0]]],
  M: [[[0, 0], [0, 6], [2, 3], [4, 6], [4, 0]]],
  N: [[[0, 0], [0, 6], [4, 0], [4, 6]]],
  O: [OCT],
  P: [P_BODY],
  Q: [OCT, [[2.5, 1.5], [4, 0]]],
  R: [P_BODY, [[2, 3], [4, 0]]],
  S: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 3], [3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]],
  T: [[[0, 6], [2, 6], [4, 6]], [[2, 6], [2, 0]]],
  U: [[[0, 6], [0, 1], [1, 0], [3, 0], [4, 1], [4, 6]]],
  V: [[[0, 6], [2, 0], [4, 6]]],
  W: [[[0, 6], [1, 0], [2, 3], [3, 0], [4, 6]]],
  X: [[[0, 6], [2, 3], [4, 0]], [[4, 6], [2, 3], [0, 0]]],
  Y: [[[0, 6], [2, 3], [4, 6]], [[2, 3], [2, 0]]],
  Z: [[[0, 6], [4, 6], [0, 0], [4, 0]]],
  '0': [OCT],
  '1': [[[1, 5], [2, 6], [2, 0]], [[1, 0], [2, 0], [3, 0]]],
  '2': [[[0, 4.8], [0.5, 5.6], [1.4, 6], [2.6, 6], [3.5, 5.6], [4, 4.8], [4, 3.9], [3.5, 3.1], [2.5, 2.3], [0, 0], [4, 0]]],
  '3': [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [1.5, 3]], [[3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]],
  '4': [[[3, 0], [3, 6], [0, 2], [4, 2]]],
  '5': [[[4, 6], [0, 6], [0, 3], [3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]],
  '6': [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 3], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]]],
  '7': [[[0, 6], [4, 6], [1.5, 0]]],
  '8': [[[1, 3], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [1, 3], [0, 2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3]]],
  '9': [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 3], [4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 3], [4, 3]]],
};

export type Chart = {
  /** x,y por estrella, en unidades de grilla (origen abajo-izquierda). */
  points: Float32Array;
  /** 1 = vertice "brillante" (punta o cruce), 0.45 = estrella de paso. */
  mags: Float32Array;
  /** pares de indices de estrella. */
  edges: Uint32Array;
  width: number;
  height: number;
};

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase();
}

export function buildChart(text: string): Chart {
  const pts: number[] = [];
  const edgeKeys = new Set<string>();
  const edges: number[] = [];
  const degree: number[] = [];
  let cursor = 0;

  for (const ch of normalize(text)) {
    const strokes = GLYPHS[ch];
    if (!strokes) {
      cursor += SPACE_W + LETTER_GAP;
      continue;
    }
    const index = new Map<string, number>();
    const idOf = (p: Pt): number => {
      const key = `${p[0]}_${p[1]}`;
      let id = index.get(key);
      if (id === undefined) {
        id = pts.length / 2;
        pts.push(cursor + p[0], p[1]);
        degree.push(0);
        index.set(key, id);
      }
      return id;
    };
    for (const stroke of strokes) {
      for (let i = 0; i < stroke.length - 1; i++) {
        const a = idOf(stroke[i]);
        const b = idOf(stroke[i + 1]);
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        if (a === b || edgeKeys.has(key)) continue;
        edgeKeys.add(key);
        edges.push(a, b);
        degree[a]++;
        degree[b]++;
      }
    }
    cursor += GLYPH_W + LETTER_GAP;
  }

  const width = Math.max(cursor - LETTER_GAP, GLYPH_W);
  return {
    points: new Float32Array(pts),
    mags: new Float32Array(degree.map((d) => (d === 2 ? 0.45 : 1))),
    edges: new Uint32Array(edges),
    width,
    height: GLYPH_H,
  };
}
