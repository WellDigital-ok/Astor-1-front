'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { clearGuests, deleteGuest, getGuests, type Guest } from '@/lib/api';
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

const CONFIRM_WORD = 'VACIAR';

function formatDate(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
}

export function GuestsTab({ token, onUnauthorized }: TabProps) {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const { toast } = useToast();
  const report = useReportError(onUnauthorized);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setGuests(await getGuests(token));
    } catch (e) {
      report(e, 'No se pudo cargar la lista');
    } finally {
      setLoading(false);
    }
  }, [token, report]);

  useEffect(() => {
    void load();
  }, [load]);

  // Agrupa por familia (mismo envío), manteniendo el orden de confirmación y la numeración global
  const groups = useMemo(() => {
    const byKey = new Map<string, { g: Guest; n: number }[]>();
    guests.forEach((g, i) => {
      const key = g.groupId ?? g.id;
      byKey.set(key, [...(byKey.get(key) ?? []), { g, n: i + 1 }]);
    });
    return [...byKey.entries()].map(([key, members]) => ({ key, members }));
  }, [guests]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    // si coincide alguien de la familia, se muestra la familia entera
    return groups.filter(({ members }) =>
      members.some(({ g }) => `${g.name} ${g.lastName}`.toLowerCase().includes(q))
    );
  }, [groups, query]);

  async function remove(g: Guest) {
    setBusy(true);
    try {
      await deleteGuest(token, g.id);
      setGuests((prev) => prev.filter((x) => x.id !== g.id));
      toast({ title: 'Invitado eliminado' });
    } catch (e) {
      report(e, 'No se pudo eliminar');
    } finally {
      setBusy(false);
    }
  }

  async function clearAll() {
    setBusy(true);
    try {
      const { deleted } = await clearGuests(token);
      setGuests([]);
      toast({ title: 'Lista vaciada', description: `${deleted} invitados eliminados` });
    } catch (e) {
      report(e, 'No se pudo vaciar la lista');
    } finally {
      setBusy(false);
      setConfirmText('');
    }
  }

  return (
    <section className="space-y-4 pt-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-4xl font-bold leading-none">{guests.length}</p>
          <p className="text-sm text-muted-foreground">
            invitados confirmados · {groups.length} {groups.length === 1 ? 'confirmación' : 'confirmaciones'}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading || busy}>
          {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
          Actualizar
        </Button>
      </div>

      <Input
        type="search"
        placeholder="Buscar por nombre"
        aria-label="Buscar invitado"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {loading && guests.length === 0 ? (
        <p className="text-sm text-muted-foreground">Cargando…</p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {guests.length === 0 ? 'Todavía no hay invitados.' : 'Sin resultados.'}
        </p>
      ) : (
        <div className="space-y-3">
          {visible.map(({ key, members }) => (
            <div key={key} className="rounded-md border bg-card">
              {members.length > 1 && (
                <p className="border-b px-3 py-2 text-sm font-medium">
                  Familia de {members[0].g.name} {members[0].g.lastName}
                  <span className="text-muted-foreground"> · {members.length} personas</span>
                </p>
              )}
              <ul className="divide-y">
                {members.map(({ g, n }) => (
                  <li key={g.id} className="flex items-center gap-3 px-3 py-2">
                    <span className="w-8 shrink-0 text-right text-sm tabular-nums text-muted-foreground">{n}.</span>
                    <span className="min-w-0 flex-1 truncate">
                      {g.name} {g.lastName}
                    </span>
                    {g.createdAt && (
                      <span className="shrink-0 text-xs text-muted-foreground">{formatDate(g.createdAt)}</span>
                    )}
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={busy}
                          aria-label={`Eliminar a ${g.name} ${g.lastName}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>¿Eliminar a {g.name} {g.lastName}?</AlertDialogTitle>
                          <AlertDialogDescription>Se saca de la lista de invitados.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction onClick={() => void remove(g)}>Eliminar</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {guests.length > 0 && (
        <AlertDialog onOpenChange={(open) => !open && setConfirmText('')}>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" disabled={busy}>Vaciar lista</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Vaciar toda la lista?</AlertDialogTitle>
              <AlertDialogDescription>
                Se borran los {guests.length} invitados y no se puede deshacer. Escribí {CONFIRM_WORD} para confirmar.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <Input
              aria-label={`Escribí ${CONFIRM_WORD}`}
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              autoComplete="off"
            />
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                disabled={confirmText !== CONFIRM_WORD}
                onClick={() => void clearAll()}
              >
                Vaciar lista
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </section>
  );
}
