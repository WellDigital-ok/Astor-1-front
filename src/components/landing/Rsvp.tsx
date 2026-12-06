'use client';

import { useEffect, useRef, useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, Plus, Sparkles, X } from 'lucide-react';
import { ApiError, submitGuests, type Photo } from '@/lib/api';
import { celebrate } from '@/components/scene/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { PhotoGarland } from './PhotoGarland';
import { Reveal } from './Reveal';

const MAX_GUESTS = 20;
const part = z
  .string({ required_error: 'Completá este dato' })
  .trim()
  .min(1, 'Completá este dato')
  .max(60, 'Máximo 60 letras');

const schema = z.object({
  guests: z.array(z.object({ name: part, lastName: part })).min(1).max(MAX_GUESTS),
});
type FormValues = z.infer<typeof schema>;

export function Rsvp({ childName, photos }: { childName: string; photos: Photo[] }) {
  const { toast } = useToast();
  const [sent, setSent] = useState<string[] | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [started, setStarted] = useState(false); // la guirnalda arranca al scrollear hasta ella (no al tipear: el teclado la taparía)
  const garlandRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = garlandRef.current;
    if (started || !el) return;
    if (typeof IntersectionObserver === 'undefined') return setStarted(true);
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && setStarted(true));
    io.observe(el);
    return () => io.disconnect();
  }, [started]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setFocus,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { guests: [{ name: '', lastName: '' }] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'guests' });

  // Cada familiar sumado y cada invitado completo (nombre + apellido) trae la próxima foto.
  const watched = useWatch({ control, name: 'guests' });
  const completed = (watched ?? []).filter((g) => g?.name?.trim() && g?.lastName?.trim()).length;
  const nudge = fields.length - 1 + completed;

  const onSubmit = handleSubmit(async ({ guests }) => {
    setServerError(null);
    try {
      await submitGuests(guests);
      setSent(guests.map((g) => `${g.name} ${g.lastName}`));
      celebrate();
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'No pudimos enviar la confirmación. Probá de nuevo.';
      setServerError(message);
      toast({ variant: 'destructive', title: 'No se pudo confirmar', description: message });
    }
  });

  const addGuest = () => {
    if (fields.length >= MAX_GUESTS) return;
    append({ name: '', lastName: getValues('guests.0.lastName') ?? '' });
    setTimeout(() => setFocus(`guests.${fields.length}.name`), 0);
  };

  return (
    <section
      data-section="rsvp"
      id="confirmar"
      aria-labelledby="rsvp-title"
      className="relative px-6 py-24 md:px-12 md:py-36"
    >
      <div className="mx-auto max-w-3xl">
        <Reveal className="text-center">
          <h2 id="rsvp-title" className="font-display text-balance text-4xl italic leading-tight text-foreground md:text-6xl">
            Confirmá tu asistencia
          </h2>
        </Reveal>

        <div className="mt-12">
        <Reveal delay={150} className="glass rounded-[2rem] p-6 md:p-10">
          {sent ? (
            <div role="status" className="py-6 text-center">
              <Sparkles className="mx-auto h-10 w-10 text-gold" aria-hidden="true" />
              <p className="font-display mt-5 text-3xl italic text-foreground md:text-4xl">
                ¡Listo! Confirmaste a {sent.length} {sent.length === 1 ? 'persona' : 'personas'}
              </p>
              <p className="mx-auto mt-3 max-w-md text-lg text-muted-foreground">
                Anotamos a {sent.join(', ')}. ¡{childName} los espera para festejar!
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-8 h-12 rounded-full border-white/20 bg-white/5 px-6 text-base"
                onClick={() => {
                  reset({ guests: [{ name: '', lastName: '' }] });
                  setSent(null);
                }}
              >
                Anotar a otra familia
              </Button>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate aria-describedby={serverError ? 'rsvp-error' : undefined}>
              <ul className="space-y-8">
                {fields.map((field, i) => {
                  const e = errors.guests?.[i];
                  return (
                    <li key={field.id} aria-label={i === 0 ? 'Tus datos' : `Familiar ${i}`}>
                      <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-lavender">
                          {i === 0 ? 'Tus datos' : `Familiar ${i}`}
                        </h3>
                        {i > 0 && (
                          <button
                            type="button"
                            onClick={() => remove(i)}
                            aria-label={`Quitar a Familiar ${i}`}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                            Quitar
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 items-start gap-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor={`name-${i}`} className="text-sm text-muted-foreground">
                            Nombre
                          </Label>
                          <Input
                            id={`name-${i}`}
                            autoComplete="given-name"
                            aria-invalid={!!e?.name}
                            aria-describedby={e?.name ? `name-err-${i}` : undefined}
                            className="night-input"
                            {...register(`guests.${i}.name`)}
                          />
                          {e?.name && (
                            <p id={`name-err-${i}`} className="text-sm text-destructive">
                              {e.name.message}
                            </p>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor={`last-${i}`} className="text-sm text-muted-foreground">
                            Apellido
                          </Label>
                          <Input
                            id={`last-${i}`}
                            autoComplete="family-name"
                            aria-invalid={!!e?.lastName}
                            aria-describedby={e?.lastName ? `last-err-${i}` : undefined}
                            className="night-input"
                            {...register(`guests.${i}.lastName`)}
                          />
                          {e?.lastName && (
                            <p id={`last-err-${i}`} className="text-sm text-destructive">
                              {e.lastName.message}
                            </p>
                          )}
                        </div>
                      </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={addGuest}
                  disabled={fields.length >= MAX_GUESTS}
                  className="inline-flex min-h-12 items-center gap-2 rounded-full border border-powder/40 bg-powder/10 px-5 text-base font-semibold text-powder transition-colors hover:bg-powder/20 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Sumar a un familiar
                </button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-12 rounded-full px-8 text-base font-semibold shadow-[0_10px_40px_-10px_hsl(42_88%_74%/0.6)]"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {isSubmitting ? 'Enviando...' : 'Confirmar'}
                </Button>
              </div>

              {serverError && (
                <p id="rsvp-error" role="alert" className="mt-5 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-destructive">
                  {serverError}
                </p>
              )}
            </form>
          )}
        </Reveal>
        </div>
      </div>

      <div ref={garlandRef} className="-mx-6 md:-mx-12">
        <PhotoGarland photos={photos} childName={childName} started={started} nudge={nudge} />
      </div>
    </section>
  );
}
