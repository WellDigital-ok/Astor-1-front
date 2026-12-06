'use client';

import { Component, type ReactNode } from 'react';
import { sceneStore } from '@/components/scene/store';

/** Si la escena revienta (shader, contexto), la pagina sigue entera con el cielo CSS. */
export class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error('[scene] se desactiva la escena 3D:', error);
    sceneStore.setState({ webgl: 'none' });
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
