'use client';

import { useCallback, useEffect, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { AdaptiveDpr, PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { Constellation } from './Constellation';
import { Moon } from './Moon';
import { usePointerBridge } from './PointerBridge';
import { SceneDriver } from './SceneDriver';
import { ShootingStars } from './ShootingStars';
import { Sky } from './Sky';
import { StardustTrail } from './StardustTrail';
import { Starfield } from './Starfield';
import { sceneStore, useScene } from './store';

type Props = { name: string; age: number };

/** Repinta cuando cambia el store (scroll, entrar, festejar) si el loop esta en demanda. */
function DemandBridge() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => sceneStore.subscribe(() => invalidate()), [invalidate]);
  return null;
}

function Content({ name, age, bloomOn, onDecline }: Props & { bloomOn: boolean; onDecline: () => void }) {
  const setDpr = useThree((s) => s.setDpr);
  return (
    <>
      <PerformanceMonitor
        flipflops={3}
        onChange={({ factor }) => setDpr(THREE.MathUtils.clamp(0.8 + factor * 0.8, 0.8, 1.5))}
        onFallback={onDecline}
      />
      <AdaptiveDpr pixelated={false} />
      <DemandBridge />
      <SceneDriver />
      <Sky />
      <Starfield />
      <Moon />
      <Constellation name={name} age={age} />
      <ShootingStars />
      <StardustTrail />
      {bloomOn && (
        <EffectComposer multisampling={0} enableNormalPass={false}>
          <Bloom mipmapBlur luminanceThreshold={0.62} luminanceSmoothing={0.35} intensity={0.55} radius={0.75} />
        </EffectComposer>
      )}
    </>
  );
}

export default function SceneCanvas({ name, age }: Props) {
  const tier = useScene((s) => s.tier);
  const reduced = useScene((s) => s.reducedMotion);
  const [bloom, setBloom] = useState(tier >= 2);
  const [lost, setLost] = useState(false);
  const [epoch, setEpoch] = useState(0);
  usePointerBridge();

  const onCreated = useCallback(({ gl }: { gl: THREE.WebGLRenderer }) => {
    const el = gl.domElement;
    el.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      setLost(true);
    });
    el.addEventListener('webglcontextrestored', () => setLost(false));
  }, []);

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0"
        style={{ height: '100lvh' }}
        data-scene-root
      >
        <Canvas
          key={epoch}
          flat
          frameloop={reduced ? 'demand' : 'always'}
          dpr={[1, 1.5]}
          camera={{ position: [0, 0, 10], fov: 50, near: 0.1, far: 150 }}
          gl={{ antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false }}
          onCreated={onCreated}
          style={{ pointerEvents: 'none' }}
        >
          <Content name={name} age={age} bloomOn={bloom && !reduced} onDecline={() => setBloom(false)} />
        </Canvas>
      </div>
      {lost && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-background/80 p-6 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => {
              setLost(false);
              setEpoch((n) => n + 1);
            }}
            className="rounded-full border border-primary/50 bg-card px-6 py-4 text-center font-display text-lg text-foreground"
          >
            Se apagó el cielo. Tocá para volver a encender las estrellas.
          </button>
        </div>
      )}
    </>
  );
}
