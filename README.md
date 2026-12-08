# Calendario de alquiler

## Antes de subir
1. En `sitio/app.js` completá `WHATSAPP` (549 + área + número, sin 0 ni 15).
2. En Google Sheets publicá como CSV la hoja de reservas (columna `Fecha` en formato dd/mm/aaaa).
3. Opcional: hoja `No disponibles` con columnas `Desde`, `Hasta`, `Motivo`, publicada aparte como CSV.

## Probar en tu compu
1. Copiá `.env.example` como `.env` y pegá los links.
2. En esta carpeta: `npx netlify-cli dev`
3. Abrí http://localhost:8888

## Publicar
1. Subí esta carpeta a un repositorio de GitHub o GitLab (`.env` queda afuera por el `.gitignore`).
2. En Netlify: Add new project > Import an existing project > elegí el repo.
3. En las variables de entorno del proyecto cargá `CSV_RESERVAS` (y `CSV_NO_DISPONIBLES`).
4. Si agregás o cambiás una variable después, volvé a desplegar.

## Cambiar precios
Editá `sitio/precios.json`, hacé commit y push. Netlify publica solo.
