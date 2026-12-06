'use client';

import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { DEFAULT_SETTINGS, getPublicEvent, updateSettings, type Music } from '@/lib/api';
import { formatTime, parseMusicUrl, parseTime } from '@/lib/music';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MusicPreview } from '@/components/music/MusicPreview';
import { useReportError, type TabProps } from './useReportError';

export function MusicTab({ token, onUnauthorized }: TabProps) {
  const [url, setUrl] = useState('');
  const [start, setStart] = useState('0:00');
  const [end, setEnd] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const report = useReportError(onUnauthorized);

  useEffect(() => {
    let alive = true;
    getPublicEvent()
      .then(({ settings }) => {
        if (!alive) return;
        const m = settings.music ?? DEFAULT_SETTINGS.music;
        setUrl(m.url);
        setStart(formatTime(m.startSeconds));
        setEnd(m.endSeconds != null ? formatTime(m.endSeconds) : '');
      })
      .catch(() => undefined)
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const trimmed = url.trim();
  const parsed = parseMusicUrl(trimmed);
  const startSeconds = parseTime(start);
  const endSeconds = end.trim() === '' ? null : parseTime(end);
  const endInvalid = end.trim() !== '' && (endSeconds === null || (startSeconds !== null && endSeconds <= startSeconds));
  const startInvalid = startSeconds === null;
  const urlInvalid = trimmed !== '' && !parsed;

  const music: Music | null = useMemo(() => {
    if (!parsed || startSeconds === null || endInvalid) return null;
    return { url: trimmed, startSeconds, endSeconds };
  }, [parsed, startSeconds, endSeconds, endInvalid, trimmed]);

  async function save(next: Music) {
    setSaving(true);
    try {
      await updateSettings(token, { music: next });
      toast({ title: next.url ? 'Música guardada' : 'Música quitada' });
    } catch (e) {
      report(e, 'No se pudo guardar la música');
    } finally {
      setSaving(false);
    }
  }

  function clear() {
    setUrl('');
    setStart('0:00');
    setEnd('');
    void save({ url: '', startSeconds: 0, endSeconds: null });
  }

  const canSave = !loading && !saving && (music !== null || trimmed === '');

  return (
    <section className="space-y-4 pt-4">
      <div className="space-y-2">
        <Label htmlFor="music-url">Link de la canción</Label>
        <Input
          id="music-url"
          type="url"
          placeholder="Pegá un link de YouTube o Spotify"
          value={url}
          disabled={loading || saving}
          onChange={(e) => setUrl(e.target.value)}
          aria-invalid={urlInvalid}
        />
        {parsed && (
          <Badge variant="secondary">{parsed.provider === 'youtube' ? 'YouTube' : 'Spotify'}</Badge>
        )}
        {urlInvalid && (
          <p role="alert" className="text-xs text-destructive">
            No reconocemos ese link. Usá uno de YouTube o de una canción de Spotify.
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="music-start">Desde (m:ss)</Label>
          <Input id="music-start" inputMode="numeric" placeholder="0:00" value={start} disabled={saving} onChange={(e) => setStart(e.target.value)} aria-invalid={startInvalid} />
          {startInvalid && <p role="alert" className="text-xs text-destructive">Formato m:ss</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="music-end">Hasta (m:ss)</Label>
          <Input id="music-end" inputMode="numeric" placeholder="hasta el final" value={end} disabled={saving} onChange={(e) => setEnd(e.target.value)} aria-invalid={endInvalid} />
          {endInvalid && <p role="alert" className="text-xs text-destructive">Formato m:ss, mayor al inicio</p>}
        </div>
      </div>

      {music && <MusicPreview music={music} />}

      <p className="text-sm text-muted-foreground">
        YouTube es lo recomendado: suena completo para todos. Spotify solo reproduce 30 segundos a quien no tenga sesión iniciada en Spotify.
      </p>

      <div className="flex gap-3">
        <Button className="flex-1" disabled={!canSave} onClick={() => void save(music ?? { url: '', startSeconds: 0, endSeconds: null })}>
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Guardar
        </Button>
        <Button variant="outline" disabled={loading || saving} onClick={clear}>
          Quitar música
        </Button>
      </div>
    </section>
  );
}
