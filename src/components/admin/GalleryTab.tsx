'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Loader2, Trash2, Upload } from 'lucide-react';
import { deletePhoto, getPublicEvent, reorderPhotos, updatePhoto, uploadPhoto, type Photo } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useReportError, type TabProps } from './useReportError';

const MAX_PHOTOS = 60;

type UploadItem = { key: string; name: string; status: 'pending' | 'uploading' | 'done' | 'error'; message?: string };

const STATUS_LABEL: Record<UploadItem['status'], string> = {
  pending: 'En espera',
  uploading: 'Subiendo…',
  done: 'Listo',
  error: 'Error',
};

function PhotoCard({
  photo,
  index,
  total,
  busy,
  onMove,
  onCaption,
  onDelete,
}: {
  photo: Photo;
  index: number;
  total: number;
  busy: boolean;
  onMove: (from: number, to: number) => void;
  onCaption: (id: string, caption: string) => void;
  onDelete: (id: string) => void;
}) {
  const [caption, setCaption] = useState(photo.caption);
  useEffect(() => setCaption(photo.caption), [photo.caption]);

  const commit = () => {
    if (caption !== photo.caption) onCaption(photo.id, caption);
  };

  // Posición escrita a mano (1..n): se aplica al salir del campo o con Enter
  const [pos, setPos] = useState(String(index + 1));
  useEffect(() => setPos(String(index + 1)), [index]);
  const commitPos = () => {
    const n = Number.parseInt(pos, 10);
    if (Number.isNaN(n)) return setPos(String(index + 1));
    const to = Math.min(Math.max(n, 1), total) - 1;
    setPos(String(to + 1));
    if (to !== index) onMove(index, to);
  };

  return (
    <li className="overflow-hidden rounded-md border bg-card">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.url} alt={photo.caption || `Foto ${index + 1}`} className="aspect-square w-full object-cover" loading="lazy" />
      <div className="space-y-2 p-2">
        <Input
          value={caption}
          maxLength={200}
          placeholder="Descripción"
          aria-label={`Descripción de la foto ${index + 1}`}
          onChange={(e) => setCaption(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget.blur())}
        />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={total}
              value={pos}
              disabled={busy}
              aria-label={`Posición de la foto ${index + 1} (1 a ${total})`}
              className="h-10 w-14 px-2 text-center tabular-nums"
              onChange={(e) => setPos(e.target.value)}
              onBlur={commitPos}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
            <Button variant="outline" size="icon" disabled={busy || index === 0} aria-label="Mover antes" onClick={() => onMove(index, index - 1)}>
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="icon" disabled={busy || index === total - 1} aria-label="Mover después" onClick={() => onMove(index, index + 1)}>
              <ArrowDown className="h-4 w-4" />
            </Button>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="icon" disabled={busy} aria-label="Eliminar foto">
                <Trash2 className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Eliminar esta foto?</AlertDialogTitle>
                <AlertDialogDescription>No se puede deshacer.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={() => onDelete(photo.id)}>Eliminar</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </li>
  );
}

export function GalleryTab({ token, onUnauthorized }: TabProps) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const report = useReportError(onUnauthorized);

  const load = useCallback(async () => {
    try {
      setPhotos((await getPublicEvent()).photos);
    } catch (e) {
      report(e, 'No se pudieron cargar las fotos');
    } finally {
      setLoading(false);
    }
  }, [report]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleFiles(list: FileList | File[]) {
    const files = Array.from(list).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0 || uploading) return;
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) {
      toast({ variant: 'destructive', title: `Ya hay ${MAX_PHOTOS} fotos` });
      return;
    }
    const batch = files.slice(0, room);
    if (batch.length < files.length) {
      toast({ title: 'Límite de fotos', description: `Solo se suben ${batch.length} de ${files.length}.` });
    }
    const items: UploadItem[] = batch.map((f, i) => ({ key: `${Date.now()}-${i}`, name: f.name, status: 'pending' }));
    setUploads(items);
    setUploading(true);
    const patch = (key: string, next: Partial<UploadItem>) =>
      setUploads((prev) => prev.map((u) => (u.key === key ? { ...u, ...next } : u)));

    for (let i = 0; i < batch.length; i++) {
      const key = items[i].key;
      patch(key, { status: 'uploading' });
      try {
        const photo = await uploadPhoto(token, batch[i]);
        setPhotos((prev) => [...prev, photo]);
        patch(key, { status: 'done' });
      } catch (e) {
        const message = e instanceof Error ? e.message : 'Error desconocido';
        patch(key, { status: 'error', message });
        if ((e as { status?: number }).status === 401) {
          report(e);
          break;
        }
      }
    }
    setUploading(false);
  }

  async function move(from: number, to: number) {
    const previous = photos;
    const next = [...photos];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setPhotos(next);
    setBusy(true);
    try {
      await reorderPhotos(token, next.map((p) => p.id));
    } catch (e) {
      setPhotos(previous);
      report(e, 'No se pudo reordenar');
    } finally {
      setBusy(false);
    }
  }

  async function saveCaption(id: string, caption: string) {
    try {
      await updatePhoto(token, id, caption);
      setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, caption } : p)));
    } catch (e) {
      report(e, 'No se pudo guardar la descripción');
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      await deletePhoto(token, id);
      setPhotos((prev) => prev.filter((p) => p.id !== id));
      toast({ title: 'Foto eliminada' });
    } catch (e) {
      report(e, 'No se pudo eliminar');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 pt-4">
      <div className="flex items-center justify-between">
        <h2 className="font-medium">Fotos</h2>
        <span className="text-sm tabular-nums text-muted-foreground">{photos.length} / {MAX_PHOTOS}</span>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center gap-2 rounded-lg border-2 border-dashed p-6 text-center ${dragOver ? 'border-primary bg-accent' : ''}`}
      >
        <Upload className="h-6 w-6 text-muted-foreground" aria-hidden />
        <p className="text-sm text-muted-foreground">Arrastrá fotos acá o elegilas desde tu dispositivo</p>
        <Button type="button" variant="secondary" disabled={uploading || photos.length >= MAX_PHOTOS} onClick={() => inputRef.current?.click()}>
          {uploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Subir fotos
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          aria-label="Elegir fotos"
          onChange={(e) => {
            if (e.target.files) void handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {uploads.length > 0 && (
        <ul className="space-y-1 text-sm" aria-live="polite">
          {uploads.map((u) => (
            <li key={u.key} className="flex justify-between gap-3">
              <span className="min-w-0 truncate">{u.name}</span>
              <span className={`shrink-0 ${u.status === 'error' ? 'text-destructive' : 'text-muted-foreground'}`}>
                {u.status === 'error' ? u.message : STATUS_LABEL[u.status]}
              </span>
            </li>
          ))}
        </ul>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Cargando…</p>
      ) : photos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay fotos.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p, i) => (
            <PhotoCard
              key={p.id}
              photo={p}
              index={i}
              total={photos.length}
              busy={busy}
              onMove={(from, to) => void move(from, to)}
              onCaption={(id, c) => void saveCaption(id, c)}
              onDelete={(id) => void remove(id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
