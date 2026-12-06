'use client';

import { useCallback } from 'react';
import { ApiError } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';

// Muestra un toast con el mensaje del servidor; si es 401 vuelve al login.
export function useReportError(onUnauthorized: () => void) {
  const { toast } = useToast();
  return useCallback(
    (e: unknown, title = 'No se pudo completar la acción') => {
      if (e instanceof ApiError && e.status === 401) {
        onUnauthorized();
        return;
      }
      toast({
        variant: 'destructive',
        title,
        description: e instanceof Error ? e.message : 'Error desconocido',
      });
    },
    [onUnauthorized, toast],
  );
}

export type TabProps = { token: string; onUnauthorized: () => void };
