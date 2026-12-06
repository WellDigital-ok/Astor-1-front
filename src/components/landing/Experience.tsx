'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import 'lenis/dist/lenis.css';
import { MusicPlayer } from '@/components/music/MusicPlayer';
import { enterScene, useScene } from '@/components/scene/store';
import { playMusic } from '@/lib/music-store';
import type { EventSettings, Photo } from '@/lib/api';
import { CssSky } from './CssSky';
import { Fiesta } from './Fiesta';
import { Footer } from './Footer';
import { Gallery } from './Gallery';
import { Gate, type GatePhase } from './Gate';
import { Hero } from './Hero';
import { Rsvp } from './Rsvp';
import { SceneBoundary } from './SceneBoundary';
import { unlockScroll } from './scroll';
import { SoundToggle } from './SoundToggle';
import { useBootstrap } from './useBootstrap';

const SceneCanvas = dynamic(() => import('@/components/scene/SceneCanvas'), { ssr: false });

const GATE_FADE_MS = 1150;

export function Experience({ settings, photos }: { settings: EventSettings; photos: Photo[] }) {
  useBootstrap();
  const webgl = useScene((s) => s.webgl);
  const entered = useScene((s) => s.entered);
  const [phase, setPhase] = useState<GatePhase>('open');

  useEffect(() => {
    if (phase !== 'closing') return;
    const id = window.setTimeout(() => setPhase('closed'), GATE_FADE_MS);
    return () => window.clearTimeout(id);
  }, [phase]);

  const handleEnter = (withSound: boolean) => {
    // el audio necesita estar dentro del gesto del usuario
    if (withSound) playMusic();
    enterScene();
    unlockScroll();
    setPhase('closing');
  };

  return (
    <>
      <CssSky />
      {webgl === 'ok' && (
        <SceneBoundary>
          <SceneCanvas name={settings.childName} age={settings.age} />
        </SceneBoundary>
      )}
      <MusicPlayer music={settings.music} />

      <Gate
        phase={phase}
        childName={settings.childName}
        age={settings.age}
        hasMusic={Boolean(settings.music.url)}
        onEnter={handleEnter}
      />

      <main className="relative z-10" inert={phase === 'open'}>
        <Hero settings={settings} entered={entered} />
        <Fiesta settings={settings} />
        {photos.length > 0 && <Gallery photos={photos} childName={settings.childName} />}
        <Rsvp childName={settings.childName} />
        <Footer settings={settings} />
      </main>

      {entered && <SoundToggle />}
    </>
  );
}
