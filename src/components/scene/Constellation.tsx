'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { buildChart, GLYPH_H, type Chart } from './glyphs';
import { SPRITE } from './glsl';
import { input, sceneStore } from './store';
import { shared } from './uniforms';

const STAR_FLIGHT_S = 3.6;
const LINES_AT_S = 2.4;
const LINES_DRAW_S = 2.6;
const FLARE_S = 3.2;

// ---------- layout responsive ----------
type Placed = { chart: Chart; scale: number; ox: number; oy: number; group: 0 | 1 };

function layout(vw: number, vh: number, name: Chart, num: Chart): { placed: Placed[]; unit: number } {
  const aspect = vw / vh;
  if (aspect >= 1.05) {
    const k = 1.5; // el numero es mas grande
    const gap = 3.4;
    const total = name.width + gap + k * num.width;
    const s = Math.min((0.74 * vw) / total, (0.4 * vh) / (GLYPH_H * k));
    const yc = 0.13 * vh;
    const x0 = (-total * s) / 2;
    return {
      unit: s,
      placed: [
        { chart: name, scale: s, ox: x0, oy: yc - (GLYPH_H * s) / 2, group: 0 },
        { chart: num, scale: s * k, ox: x0 + (name.width + gap) * s, oy: yc - (GLYPH_H * s * k) / 2, group: 1 },
      ],
    };
  }
  const sName = Math.min((0.86 * vw) / name.width, (0.1 * vh) / GLYPH_H);
  const sNum = Math.min((0.24 * vh) / GLYPH_H, (0.7 * vw) / num.width);
  const nameH = GLYPH_H * sName;
  const numH = GLYPH_H * sNum;
  const gap = 0.05 * vh;
  const top = 0.26 * vh;
  return {
    unit: sName,
    placed: [
      { chart: name, scale: sName, ox: (-name.width * sName) / 2, oy: top - nameH, group: 0 },
      { chart: num, scale: sNum, ox: (-num.width * sNum) / 2, oy: top - nameH - gap - numH, group: 1 },
    ],
  };
}

function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Built = { stars: THREE.BufferGeometry; lines: THREE.BufferGeometry; unit: number };

function build(name: string, age: string, vw: number, vh: number): Built {
  const nameChart = buildChart(name);
  const numChart = buildChart(age);
  const { placed, unit } = layout(vw, vh, nameChart, numChart);
  const rand = mulberry(42);

  const total = placed.reduce((n, p) => n + p.chart.mags.length, 0);
  const pos = new Float32Array(total * 3);
  const start = new Float32Array(total * 3);
  const meta = new Float32Array(total * 4);
  const delays = new Float32Array(total);
  const groupOffsets: number[] = [];

  let minX = Infinity;
  let maxX = -Infinity;
  for (const p of placed) {
    for (let i = 0; i < p.chart.mags.length; i++) {
      const x = p.ox + p.chart.points[i * 2] * p.scale;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
    }
  }
  const span = Math.max(maxX - minX, 0.001);

  let n = 0;
  for (const p of placed) {
    groupOffsets.push(n);
    for (let i = 0; i < p.chart.mags.length; i++, n++) {
      const x = p.ox + p.chart.points[i * 2] * p.scale;
      const y = p.oy + p.chart.points[i * 2 + 1] * p.scale;
      pos.set([x, y, 0], n * 3);
      start.set([(rand() * 2 - 1) * vw * 0.75, (rand() * 2 - 1) * vh * 0.7, -1 + rand() * 3], n * 3);
      const delay = ((x - minX) / span) * (p.group === 1 ? 0.6 : 0.65) + rand() * 0.2 + p.group * 0.18;
      delays[n] = delay;
      meta.set([delay, p.chart.mags[i], p.group, rand()], n * 4);
    }
  }

  const stars = new THREE.BufferGeometry();
  stars.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  stars.setAttribute('aStart', new THREE.BufferAttribute(start, 3));
  stars.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4));

  // lineas: cada arista es un quad fino (4 vertices) con glow en el fragment
  const edgeCount = placed.reduce((c, p) => c + p.chart.edges.length / 2, 0);
  const lp = new Float32Array(edgeCount * 4 * 3);
  const lo = new Float32Array(edgeCount * 4 * 2);
  const side = new Float32Array(edgeCount * 4);
  const along = new Float32Array(edgeCount * 4);
  const lmeta = new Float32Array(edgeCount * 4 * 2);
  const index = new Uint32Array(edgeCount * 6);
  let e = 0;
  placed.forEach((p, gi) => {
    const base = groupOffsets[gi];
    for (let k = 0; k < p.chart.edges.length; k += 2, e++) {
      const a = base + p.chart.edges[k];
      const b = base + p.chart.edges[k + 1];
      const ed = (delays[a] + delays[b]) / 2;
      const v = e * 4;
      const ends = [a, a, b, b];
      const others = [b, b, a, a];
      for (let j = 0; j < 4; j++) {
        const s = ends[j] * 3;
        const o = others[j] * 3;
        lp.set([pos[s], pos[s + 1], 0], (v + j) * 3);
        lo.set([pos[o], pos[o + 1]], (v + j) * 2);
        side[v + j] = j % 2 === 0 ? -1 : 1;
        along[v + j] = j < 2 ? 0 : 1;
        lmeta.set([ed, p.group], (v + j) * 2);
      }
      index.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], e * 6);
    }
  });
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  lines.setAttribute('aOther', new THREE.BufferAttribute(lo, 2));
  lines.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
  lines.setAttribute('aAlong', new THREE.BufferAttribute(along, 1));
  lines.setAttribute('aLine', new THREE.BufferAttribute(lmeta, 2));
  lines.setIndex(new THREE.BufferAttribute(index, 1));

  return { stars, lines, unit };
}

// ---------- shaders ----------
const starVertex = /* glsl */ `
attribute vec3 aStart;
attribute vec4 aMeta; // retraso, magnitud, grupo, fase
uniform float uProgress, uTime, uPx, uScale, uUnit, uMotion, uFlare, uFade, uProxR;
uniform vec2 uPointer;
uniform vec3 uName, uName2, uGold;
varying float vBright, vMag;
varying vec3 vCol;
void main(){
  float t = clamp((uProgress - aMeta.x * 0.5) / 0.5, 0.0, 1.0);
  float e = 1.0 - pow(1.0 - t, 3.0);
  vec3 p = mix(aStart, position, e);
  vec2 d = position.xy - aStart.xy;
  vec2 perp = normalize(vec2(-d.y, d.x) + 1e-4);
  p.xy += perp * sin(e * 3.14159) * 0.9 * (aMeta.w - 0.5);

  vec2 pd = p.xy - uPointer;
  float prox = exp(-dot(pd, pd) / (uProxR * uProxR));
  float tw = 1.0;
  if (uMotion > 0.5) tw = 0.8 + 0.2 * sin(uTime * (1.1 + aMeta.w * 1.5) + aMeta.w * 20.0);
  float grp = aMeta.z;
  float mag = aMeta.y;
  float fadeIn = smoothstep(0.0, 0.14, t);

  vBright = (0.6 + 0.55 * mag) * tw * fadeIn * uFade * (1.0 + prox * 1.5 + uFlare * grp * 1.8);
  vMag = mag;
  vCol = mix(mix(uName, uName2, aMeta.w), uGold, grp);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float world = (0.3 + 0.62 * mag) * uUnit * (1.0 + 0.35 * grp) * mix(0.55, 1.0, e)
              * (1.0 + prox * 0.7 + uFlare * grp * 0.55);
  gl_PointSize = max(2.0 * uPx, world * uScale / -mv.z);
  gl_Position = projectionMatrix * mv;
}
`;

const starFragment = /* glsl */ `
precision highp float;
varying float vBright, vMag;
varying vec3 vCol;
${SPRITE}
void main(){
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float s = starSprite(uv, 0.35 + 0.65 * vMag);
  gl_FragColor = vec4(vCol, clamp(s * vBright, 0.0, 1.6));
  #include <colorspace_fragment>
}
`;

const lineVertex = /* glsl */ `
attribute vec2 aOther;
attribute float aSide, aAlong;
attribute vec2 aLine; // retraso de la arista, grupo
uniform float uWidth, uProxR;
uniform vec2 uPointer;
varying float vSide, vAlong, vEdge, vGroup, vProx;
void main(){
  vec2 dir = aAlong > 0.5 ? position.xy - aOther : aOther - position.xy;
  dir = normalize(dir);
  vec2 n = vec2(-dir.y, dir.x);
  vec3 p = position;
  p.xy += n * aSide * uWidth;
  vec2 mid = (position.xy + aOther) * 0.5;
  vec2 pd = mid - uPointer;
  vProx = exp(-dot(pd, pd) / (uProxR * uProxR * 2.2));
  vSide = aSide; vAlong = aAlong; vEdge = aLine.x; vGroup = aLine.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const lineFragment = /* glsl */ `
precision highp float;
uniform float uLine, uTime, uMotion, uFlare, uFade;
uniform vec3 uName, uGold;
varying float vSide, vAlong, vEdge, vGroup, vProx;
void main(){
  float edgeP = clamp((uLine - vEdge * 0.65) / 0.35, 0.0, 1.0);
  if (vAlong > edgeP) discard;
  float head = smoothstep(edgeP - 0.22, edgeP, vAlong) * step(edgeP, 0.999);
  float core = exp(-vSide * vSide * 16.0);
  float glow = exp(-vSide * vSide * 3.2) * 0.3;
  float pulse = 1.0;
  if (uMotion > 0.5) pulse = 0.82 + 0.18 * sin(uTime * 1.3 - vAlong * 2.5 + vEdge * 8.0);
  float shimmer = vProx * (0.55 + 0.45 * sin(uTime * 10.0 + vAlong * 14.0 + vEdge * 20.0) * uMotion);
  float base = mix(0.5, 0.7, vGroup);
  float a = (core + glow) * (base * pulse + shimmer * 1.1 + head * 0.9 + uFlare * vGroup * 0.8) * uFade;
  vec3 col = mix(uName, uGold, vGroup);
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}
`;

export function Constellation({ name, age }: { name: string; age: number }) {
  const viewport = useThree((s) => s.viewport);
  const invalidate = useThree((s) => s.invalidate);
  const built = useMemo(
    () => build(name, String(age), viewport.width, viewport.height),
    [name, age, viewport.width, viewport.height],
  );
  useEffect(() => () => { built.stars.dispose(); built.lines.dispose(); }, [built]);

  const enteredAt = useRef(-1);
  const flare = useRef(0);
  const lastToken = useRef(sceneStore.getState().celebrateToken);

  const common = useMemo(
    () => ({
      uProgress: { value: 0 },
      uLine: { value: 0 },
      uFlare: { value: 0 },
      uFade: { value: 1 },
      uTime: shared.uTime,
      uPx: shared.uPx,
      uScale: shared.uScale,
      uMotion: shared.uMotion,
      uPointer: shared.uPointer,
      uProxR: { value: 1.6 },
      uUnit: { value: 0.3 },
      uWidth: { value: 0.03 },
      uName: { value: new THREE.Color('#e6e4ff') },
      uName2: { value: new THREE.Color('#fff3d6') },
      uGold: { value: new THREE.Color('#ffc766') },
    }),
    [],
  );

  const starMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: starVertex,
        fragmentShader: starFragment,
        uniforms: common,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [common],
  );
  const lineMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: lineVertex,
        fragmentShader: lineFragment,
        uniforms: common,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    [common],
  );
  useEffect(() => () => starMat.dispose(), [starMat]);
  useEffect(() => () => lineMat.dispose(), [lineMat]);

  useEffect(() => {
    common.uUnit.value = built.unit;
    common.uWidth.value = built.unit * 0.075;
    common.uProxR.value = Math.max(1.1, built.unit * 5);
    invalidate();
  }, [built, common, invalidate]);

  useFrame((state) => {
    const s = sceneStore.getState();
    if (!s.entered) return;
    if (enteredAt.current < 0) enteredAt.current = state.clock.elapsedTime;
    const t = state.clock.elapsedTime - enteredAt.current;

    if (s.reducedMotion) {
      common.uProgress.value = 1;
      common.uLine.value = 1;
    } else {
      common.uProgress.value = Math.min(t / STAR_FLIGHT_S, 1);
      common.uLine.value = Math.min(Math.max((t - LINES_AT_S) / LINES_DRAW_S, 0), 1);
    }

    if (!s.reducedMotion) {
      if (s.celebrateToken !== lastToken.current) lastToken.current = s.celebrateToken;
      const since = (performance.now() - input.celebrateAt) / 1000;
      const k = Math.max(0, 1 - since / FLARE_S);
      flare.current = k * k * (0.7 + 0.3 * Math.sin(since * 7));
      common.uFlare.value = Math.max(flare.current, 0);
    }
    common.uFade.value = 1 - THREE.MathUtils.smoothstep(s.progress, 0.1, 0.3);
  });

  return (
    <>
      <points geometry={built.stars} material={starMat} frustumCulled={false} renderOrder={10} />
      <mesh geometry={built.lines} material={lineMat} frustumCulled={false} renderOrder={9} />
    </>
  );
}
