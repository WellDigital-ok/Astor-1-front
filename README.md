# Cumple de Astor (front)

Invitación web para el 2º cumpleaños de Astor (tema luna y estrellas), con un panel de administración en `/admin`. Next.js 16 (App Router), Tailwind y shadcn/ui. Consume la API de `cumple-back`.

## Variables de entorno

Copiá `.env.example` a `.env.local`:

- `NEXT_PUBLIC_API_URL`: URL del back, por ejemplo `https://tu-back.up.railway.app/api`.
- `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY` (opcional): clave de Maps Embed API. Sin clave se usa el embed público de Google.

## Desarrollo

```bash
npm install
npm run dev
```

Abrí http://localhost:3000.

## Panel `/admin`

Ingresá con la contraseña del back. Desde el celular también anda.

- **Invitados**: lista numerada, búsqueda, borrar uno o vaciar la lista (hay que escribir `VACIAR`).
- **Evento**: nombre, edad, título, mensaje, fecha, horario y lugar (con búsqueda de Google Places si el back tiene `GOOGLE_MAPS_API_KEY`).
- **Galería**: subí fotos (hasta 60), editá descripciones, reordená con las flechas y borrá.
- **Música**: link de YouTube (recomendado) o Spotify, con fragmento desde/hasta y botón para probarlo.

## Deploy en Railway

1. Creá un servicio desde el repo.
2. Cargá `NEXT_PUBLIC_API_URL` (y opcionalmente la clave de Maps) antes del build: son variables que se incrustan al compilar.
3. Build `npm run build`, start `npm run start`.
