'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { DEFAULT_SETTINGS, getPublicEvent, updateSettings, type Venue } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { VenueField } from './VenueField';
import { useReportError, type TabProps } from './useReportError';

const schema = z.object({
  childName: z.string().trim().min(1, 'Obligatorio').max(40, 'Máximo 40 caracteres'),
  age: z.number({ invalid_type_error: 'Ingresá un número' }).int('Debe ser entero').min(0).max(120),
  headline: z.string().max(80, 'Máximo 80 caracteres'),
  message: z.string().max(600, 'Máximo 600 caracteres'),
  date: z.string().min(1, 'Elegí una fecha'),
  startTime: z.string().min(1, 'Elegí una hora'),
  endTime: z.string().min(1, 'Elegí una hora'),
});
type FormValues = z.infer<typeof schema>;

function FieldError({ message }: { message?: string }) {
  return message ? <p role="alert" className="text-xs text-destructive">{message}</p> : null;
}

export function EventTab({ token, onUnauthorized }: TabProps) {
  const [loading, setLoading] = useState(true);
  const [venue, setVenue] = useState<Venue>(DEFAULT_SETTINGS.venue);
  const { toast } = useToast();
  const report = useReportError(onUnauthorized);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: DEFAULT_SETTINGS });

  useEffect(() => {
    let alive = true;
    getPublicEvent()
      .then(({ settings }) => {
        if (!alive) return;
        reset(settings);
        setVenue(settings.venue);
      })
      .catch(() => {
        // sin respuesta: se queda con los valores por defecto
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [reset]);

  async function onSubmit(values: FormValues) {
    try {
      await updateSettings(token, { ...values, venue });
      toast({ title: 'Evento guardado' });
    } catch (e) {
      report(e, 'No se pudo guardar');
    }
  }

  const messageLength = watch('message')?.length ?? 0;
  const disabled = loading || isSubmitting;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-4" noValidate>
      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2 space-y-2">
          <Label htmlFor="childName">Nombre</Label>
          <Input id="childName" maxLength={40} disabled={disabled} {...register('childName')} />
          <FieldError message={errors.childName?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="age">Edad</Label>
          <Input id="age" type="number" inputMode="numeric" min={0} max={120} disabled={disabled} {...register('age', { valueAsNumber: true })} />
          <FieldError message={errors.age?.message} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="headline">Título</Label>
        <Input id="headline" maxLength={80} disabled={disabled} {...register('headline')} />
        <FieldError message={errors.headline?.message} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="message">Para llevar (uno por línea)</Label>
        <Textarea id="message" rows={4} maxLength={600} disabled={disabled} {...register('message')} />
        <p className="text-right text-xs text-muted-foreground">{messageLength} / 600</p>
        <FieldError message={errors.message?.message} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="date">Fecha</Label>
          <Input id="date" type="date" disabled={disabled} {...register('date')} />
          <FieldError message={errors.date?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="startTime">Desde</Label>
          <Input id="startTime" type="time" disabled={disabled} {...register('startTime')} />
          <FieldError message={errors.startTime?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="endTime">Hasta</Label>
          <Input id="endTime" type="time" disabled={disabled} {...register('endTime')} />
          <FieldError message={errors.endTime?.message} />
        </div>
      </div>

      <VenueField token={token} onUnauthorized={onUnauthorized} venue={venue} onChange={setVenue} />

      <Button type="submit" className="w-full" disabled={disabled}>
        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Guardar cambios
      </Button>
    </form>
  );
}
