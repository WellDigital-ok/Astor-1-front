export type ParsedMusic =
  | { provider: 'youtube'; videoId: string }
  | { provider: 'spotify'; uri: string };

const YT_ID = /^[\w-]{11}$/;

export function parseMusicUrl(url: string): ParsedMusic | null {
  const raw = (url ?? '').trim();
  if (!raw) return null;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\./, '').toLowerCase();

  if (host === 'youtu.be') {
    const id = u.pathname.split('/')[1] ?? '';
    return YT_ID.test(id) ? { provider: 'youtube', videoId: id } : null;
  }
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
    const v = u.searchParams.get('v');
    if (v && YT_ID.test(v)) return { provider: 'youtube', videoId: v };
    const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/);
    if (m) return { provider: 'youtube', videoId: m[1] };
    return null;
  }
  if (host === 'open.spotify.com') {
    const m = u.pathname.match(/^\/(?:intl-[a-z-]+\/)?(track|episode)\/([A-Za-z0-9]+)/);
    if (m) return { provider: 'spotify', uri: `spotify:${m[1]}:${m[2]}` };
  }
  return null;
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// "m:ss" o "ss" -> segundos; null si no es válido
export function parseTime(text: string): number | null {
  const t = text.trim();
  const m = t.match(/^(?:(\d{1,3}):)?(\d{1,5})$/);
  if (!m) return null;
  const mins = m[1] ? Number(m[1]) : 0;
  const secs = Number(m[2]);
  if (m[1] && secs > 59) return null;
  return mins * 60 + secs;
}
