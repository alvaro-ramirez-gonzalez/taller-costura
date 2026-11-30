// Ping diario para evitar que Supabase pause el proyecto por inactividad.
// Consulta una tabla pública con la anon key (la misma que ya viaja en el
// frontend), lo que genera actividad real en la base de datos.
//
// Variables opcionales en Vercel:
//   SUPABASE_URL       (por defecto, la del proyecto)
//   SUPABASE_ANON_KEY  (por defecto, la del proyecto)
//   CRON_SECRET        (si existe, Vercel lo exige automáticamente al cron)

const SUPABASE_URL =
  process.env.SUPABASE_URL || 'https://enjcppdfxmschfwkwzpe.supabase.co';

const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVuamNwcGRmeG1zY2hmd2t3enBlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3NDgyNzEsImV4cCI6MjExMTMyNDI3MX0.SPOUF2kQmHoUAMR5q2igEpeo7r5W3QvN_p724J1YiE8';

module.exports = async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const authorization = req.headers.authorization || '';
    if (authorization !== `Bearer ${secret}`) {
      res.status(401).json({ ok: false, error: 'unauthorized' });
      return;
    }
  }

  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/products?select=id&limit=1`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
      },
    );

    const body = await response.text();

    res.status(response.ok ? 200 : 502).json({
      ok: response.ok,
      supabaseStatus: response.status,
      sample: body.slice(0, 200),
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    res.status(502).json({
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
