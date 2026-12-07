import type { Metadata } from 'next';
import { Experience } from '@/components/landing/Experience';
import { loadEvent } from '@/components/landing/data';
import { formatLongDate, formatTimeRange } from '@/components/landing/format';

// Lo que se edita en /admin aparece en ≤ 30 s, aunque el back haya estado caído durante el build
export const revalidate = 30;

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await loadEvent();
  // Es lo que muestra WhatsApp al compartir el link: tiene que decir qué es sin abrirlo
  const title = `${settings.childName} cumple ${settings.age} ${settings.age === 1 ? 'año' : 'años'} 🌙`;
  const description = [
    formatLongDate(settings.date),
    formatTimeRange(settings.startTime, settings.endTime),
    settings.venue.name,
    'Confirmá tu asistencia',
  ]
    .filter(Boolean)
    .join(' · ');
  return {
    title,
    description,
    openGraph: { title, description, url: '/', locale: 'es_AR', type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function Page() {
  const { settings, photos } = await loadEvent();
  return <Experience settings={settings} photos={photos} />;
}
