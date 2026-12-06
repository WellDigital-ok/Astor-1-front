import { cache } from 'react';
import { DEFAULT_SETTINGS, getPublicEvent, type PublicEvent } from '@/lib/api';

/** Datos publicos con respaldo: la pagina nunca se rompe si el backend no responde. */
export const loadEvent = cache(async (): Promise<PublicEvent> => {
  try {
    return await getPublicEvent({ next: { revalidate: 30 } });
  } catch (error) {
    console.error('[landing] no se pudo cargar el evento, uso los valores por defecto:', error);
    return { settings: DEFAULT_SETTINGS, photos: [] };
  }
});
