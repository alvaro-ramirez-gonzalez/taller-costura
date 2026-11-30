# Evitar la pausa por inactividad de Supabase

Los proyectos del plan Free de Supabase se pausan cuando no reciben actividad de base de datos suficiente durante 7 días. La web puede seguir publicada en Vercel y aun así el proyecto se pausa si nadie consulta la base.

La solución es un **ping programado** contra la API REST con la anon key. Basta con una petición real al día (la documentación indica que unas pocas peticiones diarias durante la semana evitan la pausa).

## Implementación actual: Vercel Cron

Archivos:

- `api/keep-alive.js`: función serverless que consulta `products?select=id&limit=1` en Supabase y devuelve el estado.
- `vercel.json`: cron diario a las 04:00 UTC (`0 4 * * *`) y rewrite del SPA que excluye `/api/*`.

No requiere configuración extra: la URL y la anon key del proyecto están como valores por defecto en la función. Opcionalmente se pueden sobrescribir con las variables de entorno `SUPABASE_URL` y `SUPABASE_ANON_KEY` en Vercel.

Para proteger el endpoint se puede definir `CRON_SECRET` en Vercel; cuando existe, Vercel firma automáticamente las invocaciones del cron y la función rechaza cualquier llamada sin ese token.

### Límites del plan Hobby de Vercel

- Máximo 2 cron jobs por proyecto.
- La frecuencia mínima es **una vez al día**; la hora exacta puede variar dentro de la hora programada.

### Verificación

- Tras desplegar, abrir `https://<dominio>/api/keep-alive`: debe responder `{ "ok": true, ... }`.
- En Vercel → proyecto → **Cron Jobs**: aparece el job y su historial de ejecuciones.
- En Supabase → **Logs → API Gateway**: aparece el `GET /rest/v1/products` a la hora programada.

### Prueba local

```bash
node -e "require('./api/keep-alive.js')({headers:{}},{status(c){console.log(c);return this},json(o){console.log(o)}})"
```

## Alternativas

- **cron-job.org / UptimeRobot / EasyCron**: ping externo gratuito cada 24 h con las cabeceras `apikey` y `Authorization: Bearer <anon key>`.
- **pg_cron + pg_net en Supabase**: todo dentro de Supabase, pero no está documentado como método oficial y, si el proyecto se pausa, el cron deja de ejecutarse.
- **GitHub Actions**: gratis, pero GitHub desactiva los workflows programados tras 60 días sin actividad en el repositorio.
- **Plan Pro de Supabase** (~25 USD/mes): no se pausa nunca e incluye backups.

## Mantenimiento

- Si se rota la anon key en Supabase, actualizarla en `api/keep-alive.js` o en las variables de entorno de Vercel.
- Si el proyecto se pausa igualmente, se restaura desde el Dashboard de Supabase (**Resume project**); hay hasta 1 año para recuperarlo sin pérdida de datos.
