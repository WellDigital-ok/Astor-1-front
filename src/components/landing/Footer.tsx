import type { EventSettings } from '@/lib/api';
import { formatLongDate } from './format';

export function Footer({ settings }: { settings: EventSettings }) {
  const when = formatLongDate(settings.date);
  return (
    <footer className="px-6 pb-12 pt-10 text-center text-sm text-muted-foreground">
      <p>
        {settings.childName} cumple {settings.age}
        {when && <> · {when}</>}
      </p>
    </footer>
  );
}
