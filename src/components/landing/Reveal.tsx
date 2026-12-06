'use client';

import { createElement, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { useInView } from './useInView';

type Props = {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: 'div' | 'p' | 'li' | 'h2' | 'section';
  /** fuerza la visibilidad (p. ej. el hero espera a que termine la puerta de entrada) */
  show?: boolean;
};

export function Reveal({ children, className, delay = 0, as = 'div', show }: Props) {
  const [ref, seen] = useInView<HTMLElement>();
  const visible = show ?? seen;
  return createElement(
    as,
    {
      ref,
      className: cn('reveal', className),
      'data-visible': visible,
      style: { '--reveal-delay': `${delay}ms` } as CSSProperties,
    },
    children,
  );
}
