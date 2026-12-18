import { createClient } from '@supabase/supabase-js'

function json(statusCode, body) {
  return new Response(JSON.stringify(body), {
    status: statusCode,
    headers: { 'Content-Type': 'application/json' },
  })
}

export default async (request) => {
  if (request.method !== 'POST') return json(405, { ok: false, error: 'Método no permitido.' })

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  const apiUrl = process.env.IA_API_URL
  const apiKey = process.env.IA_API_KEY

  if (!supabaseUrl || !publishableKey) return json(500, { ok: false, error: 'Supabase no está configurado en el servidor.' })
  if (!apiUrl || !apiKey) return json(503, { ok: false, error: 'El servicio de IA no está configurado.' })

  let cuerpo
  try {
    cuerpo = await request.json()
  } catch {
    return json(400, { ok: false, error: 'La petición no es JSON válido.' })
  }

  const asambleaId = typeof cuerpo?.asambleaId === 'string' ? cuerpo.asambleaId : ''
  const puntos = Array.isArray(cuerpo?.puntos)
    ? cuerpo.puntos
        .filter((punto) => punto && typeof punto.titulo === 'string')
        .slice(0, 30)
        .map((punto) => ({
          titulo: punto.titulo.slice(0, 300),
          notas: typeof punto.notas === 'string' ? punto.notas.slice(0, 1000) : '',
        }))
    : []

  if (!asambleaId || puntos.length === 0) return json(400, { ok: false, error: 'Faltan datos para redactar el acta.' })

  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return json(401, { ok: false, error: 'Falta una sesión de secretaría.' })

  const supabase = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data: usuario, error: errorUsuario } = await supabase.auth.getUser(token)
  if (errorUsuario || !usuario.user) return json(401, { ok: false, error: 'La sesión no es válida.' })

  const { data: asamblea, error: errorAsamblea } = await supabase
    .from('asambleas')
    .select('id')
    .eq('id', asambleaId)
    .maybeSingle()
  if (errorAsamblea || !asamblea) return json(403, { ok: false, error: 'No tienes permiso para esta asamblea.' })

  // Límite de gasto: como mucho 10 usos por hora y asamblea (lo cuenta la base de datos).
  const { data: uso, error: errorUso } = await supabase.rpc('registrar_uso_ia', { p_asamblea: asambleaId })
  if (errorUso) return json(500, { ok: false, error: 'No se ha podido comprobar el límite de uso de la IA.' })
  if (!uso?.ok) {
    return uso?.error === 'limite_ia'
      ? json(429, { ok: false, error: 'Has usado la IA 10 veces en la última hora para esta asamblea. Espera un poco.' })
      : json(403, { ok: false, error: 'No tienes permiso para esta asamblea.' })
  }

  const prompt = [
    'Eres una asistente administrativa que redacta deliberaciones de actas en español formal.',
    'No inventes hechos ni cifras.',
    'No incluyas nombres propios ni datos personales.',
    'Usa solo las notas proporcionadas y el título de cada punto.',
    'Devuelve JSON con esta forma exacta: {"textos":["...","..."]}.',
    'Da una deliberación breve de una a tres frases por punto.',
  ].join('\n')

  let respuesta
  try {
    respuesta = await fetch(apiUrl, {
      method: 'POST',
      signal: AbortSignal.timeout(20_000),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.IA_MODELO || 'gpt-4o-mini',
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: prompt },
          { role: 'user', content: JSON.stringify(puntos) },
        ],
      }),
    })
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      return json(504, { ok: false, error: 'El proveedor de IA ha tardado demasiado. Inténtalo otra vez.' })
    }
    return json(502, { ok: false, error: 'No se ha podido conectar con el proveedor de IA.' })
  }

  if (!respuesta.ok) return json(502, { ok: false, error: 'El proveedor de IA no ha respondido correctamente.' })

  try {
    const resultado = await respuesta.json()
    const contenido = resultado.choices?.[0]?.message?.content
    const parsed = typeof contenido === 'string' ? JSON.parse(contenido) : contenido
    const textos = Array.isArray(parsed?.textos)
      ? parsed.textos.filter((texto) => typeof texto === 'string').slice(0, puntos.length)
      : []
    if (textos.length !== puntos.length) return json(502, { ok: false, error: 'La IA devolvió un formato incompleto.' })
    return json(200, { ok: true, textos })
  } catch {
    return json(502, { ok: false, error: 'La respuesta de IA no era JSON válido.' })
  }
}
