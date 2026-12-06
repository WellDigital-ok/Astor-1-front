'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ExternalLink, Loader2 } from 'lucide-react';
import { ApiError, getPlace, mapsEmbedUrl, mapsLink, searchPlaces, type PlaceSuggestion, type Venue } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useReportError, type TabProps } from './useReportError';

const DEBOUNCE_MS = 300;
const MIN_CHARS = 3;

type Props = TabProps & { venue: Venue; onChange: (v: Venue) => void };

export function VenueField({ token, onUnauthorized, venue, onChange }: Props) {
  const report = useReportError(onUnauthorized);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [searching, setSearching] = useState(false);
  const [noKey, setNoKey] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (q.length < MIN_CHARS) {
      setSuggestions([]);
      return;
    }
    const id = ++seq.current;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await searchPlaces(token, q);
        if (id !== seq.current) return;
        setNoKey(false);
        setSuggestions(res);
        setActive(-1);
        setOpen(true);
      } catch (e) {
        if (id !== seq.current) return;
        if (e instanceof ApiError && e.status === 503) setNoKey(true);
        else report(e, 'No se pudo buscar el lugar');
      } finally {
        if (id === seq.current) setSearching(false);
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, token, report]);

  async function select(s: PlaceSuggestion) {
    seq.current++;
    setOpen(false);
    setQuery('');
    setSuggestions([]);
    setSearching(true);
    try {
      onChange(await getPlace(token, s.placeId));
    } catch (e) {
      report(e, 'No se pudo cargar el lugar');
    } finally {
      setSearching(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      void select(suggestions[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  const hasPlace = Boolean(venue.name || venue.address);

  return (
    <fieldset className="space-y-3 rounded-md border p-3">
      <legend className="px-1 text-sm font-medium">Lugar</legend>

      <div className="relative space-y-2">
        <Label htmlFor={`${listId}-search`}>Buscar lugar</Label>
        <div className="relative">
          <Input
            id={`${listId}-search`}
            role="combobox"
            aria-expanded={open && suggestions.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            autoComplete="off"
            placeholder="Escribí el nombre o la dirección"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            onFocus={() => suggestions.length > 0 && setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
          />
          {searching && <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-muted-foreground" />}
        </div>
        {open && suggestions.length > 0 && (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-md border bg-popover text-popover-foreground shadow-md"
          >
            {suggestions.map((s, i) => (
              <li
                key={s.placeId}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={`cursor-pointer px-3 py-2 text-sm ${i === active ? 'bg-accent text-accent-foreground' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  void select(s);
                }}
              >
                {s.description}
              </li>
            ))}
          </ul>
        )}
        {noKey && (
          <p role="status" className="text-xs text-muted-foreground">
            Para buscar lugares, cargá GOOGLE_MAPS_API_KEY en el .env del back
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${listId}-name`}>Nombre del lugar</Label>
        <Input
          id={`${listId}-name`}
          value={venue.name}
          maxLength={120}
          onChange={(e) => onChange({ ...venue, name: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${listId}-address`}>Dirección</Label>
        <Input
          id={`${listId}-address`}
          value={venue.address}
          maxLength={200}
          onChange={(e) => onChange({ name: venue.name, address: e.target.value })}
        />
      </div>

      {hasPlace && (
        <div className="space-y-2">
          <iframe
            title="Mapa del lugar"
            src={mapsEmbedUrl(venue)}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-56 w-full rounded-md border"
          />
          <a
            href={mapsLink(venue)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
          >
            Abrir en Google Maps <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}
    </fieldset>
  );
}
