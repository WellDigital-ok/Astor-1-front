// Contrato con cumple-back. Toda llamada HTTP del front pasa por acá.

export type Venue = {
  name: string;
  address: string;
  placeId?: string;
  lat?: number;
  lng?: number;
};

export type Music = {
  url: string; // link de YouTube o Spotify ('' = sin música)
  startSeconds: number;
  endSeconds: number | null; // null = hasta el final
};

export type EventSettings = {
  childName: string;
  age: number;
  headline: string;
  message: string; // indicaciones de qué llevar, una por línea
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  venue: Venue;
  music: Music;
};

export type Photo = {
  id: string;
  caption: string;
  width: number;
  height: number;
  url: string; // absoluta, la arma el front con photoUrl()
};

export type PublicEvent = { settings: EventSettings; photos: Photo[] };

// groupId: los que se confirmaron en un mismo envío (quien confirma + su familia). Los viejos no lo tienen.
export type Guest = { id: string; name: string; lastName: string; groupId?: string; createdAt?: string };
export type NewGuest = { name: string; lastName: string };

export type PlaceSuggestion = { placeId: string; description: string };

export const DEFAULT_SETTINGS: EventSettings = {
  childName: 'Astor',
  age: 2,
  headline: 'Dos vueltas alrededor del sol',
  message: 'Malla\nReposeras\nEquipo de mate',
  date: '2026-12-20',
  startTime: '13:00',
  endTime: '18:00',
  venue: { name: 'Quincho Bartolo', address: '' },
  music: { url: '', startSeconds: 0, endSeconds: null },
};

// NEXT_PUBLIC_API_URL puede venir como "host/api" (formato viejo, sin esquema) o URL completa.
export function apiBase(): string {
  const raw = (process.env.NEXT_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
  if (!raw) return '';
  return /^https?:\/\//.test(raw) ? raw : `https://${raw}`;
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const base = apiBase();
  if (!base) throw new ApiError('NEXT_PUBLIC_API_URL no está configurada', 0);
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');

  const res = await fetch(`${base}${path}`, { ...init, headers });
  if (!res.ok) {
    let message = `Error ${res.status}`;
    try {
      const data = await res.json();
      message = data.description || data.message || message;
    } catch {
      // respuesta no JSON
    }
    throw new ApiError(message, res.status);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export function photoUrl(id: string): string {
  return `${apiBase()}/photos/${id}/image`;
}

type RawPhoto = Omit<Photo, 'url'>;
const withUrls = (photos: RawPhoto[]): Photo[] => photos.map((p) => ({ ...p, url: photoUrl(p.id) }));

// ---------- público ----------
export async function getPublicEvent(init?: RequestInit): Promise<PublicEvent> {
  const data = await request<{ settings: EventSettings; photos: RawPhoto[] }>('/event', init);
  return { settings: data.settings, photos: withUrls(data.photos) };
}

export const submitGuests = (guests: NewGuest[]) =>
  request<Guest[]>('/list', { method: 'POST', body: JSON.stringify(guests) });

// ---------- admin (requiere token) ----------
export const login = (password: string) =>
  request<{ token: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ password }) });

export const getGuests = (token: string) => request<Guest[]>('/list', {}, token);
export const deleteGuest = (token: string, id: string) =>
  request<void>(`/list/${id}`, { method: 'DELETE' }, token);
export const clearGuests = (token: string) =>
  request<{ deleted: number }>('/list?confirm=true', { method: 'DELETE' }, token);

export const updateSettings = (token: string, patch: Partial<EventSettings>) =>
  request<EventSettings>('/event', { method: 'PUT', body: JSON.stringify(patch) }, token);

export async function uploadPhoto(token: string, file: File, caption = ''): Promise<Photo> {
  const form = new FormData();
  form.append('file', file);
  form.append('caption', caption);
  const p = await request<RawPhoto>('/photos', { method: 'POST', body: form }, token);
  return withUrls([p])[0];
}
export const updatePhoto = (token: string, id: string, caption: string) =>
  request<void>(`/photos/${id}`, { method: 'PATCH', body: JSON.stringify({ caption }) }, token);
export const reorderPhotos = (token: string, ids: string[]) =>
  request<void>('/photos/order', { method: 'PUT', body: JSON.stringify({ ids }) }, token);
export const deletePhoto = (token: string, id: string) =>
  request<void>(`/photos/${id}`, { method: 'DELETE' }, token);

export const searchPlaces = (token: string, input: string) =>
  request<PlaceSuggestion[]>(`/maps/autocomplete?input=${encodeURIComponent(input)}`, {}, token);
export const getPlace = (token: string, placeId: string) =>
  request<Venue>(`/maps/place/${encodeURIComponent(placeId)}`, {}, token);

// ---------- helpers de presentación ----------
export function mapsLink(v: Venue): string {
  const query = v.lat != null && v.lng != null ? `${v.lat},${v.lng}` : `${v.name} ${v.address}`.trim();
  const params = new URLSearchParams({ api: '1', query });
  if (v.placeId) params.set('query_place_id', v.placeId);
  return `https://www.google.com/maps/search/?${params}`;
}

export function mapsEmbedUrl(v: Venue): string {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY;
  const q = v.placeId ? `place_id:${v.placeId}` : `${v.name} ${v.address}`.trim();
  if (key) return `https://www.google.com/maps/embed/v1/place?key=${key}&q=${encodeURIComponent(q)}`;
  return `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=15&output=embed`;
}
