import type { Metadata } from 'next';
import { Experience } from '@/components/landing/Experience';
import { loadEvent } from '@/components/landing/data';
import { formatLongDate } from '@/components/landing/format';

// Lo que se edita en /admin aparece en ≤ 30 s, aunque el back haya estado caído durante el build
export const revalidate = 30;

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await loadEvent();
  const title = `${settings.childName} cumple ${settings.age} ✨`;
  const when = formatLongDate(settings.date);
  const description = [settings.headline, when].filter(Boolean).join(' · ');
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
