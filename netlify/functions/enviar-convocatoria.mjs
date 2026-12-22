// Envía por email la convocatoria con el código personal de cada socio (Brevo).
//
// - Solo una secretaría de la asociación: se usa su propia sesión, así que la seguridad por filas de Supabase
//   decide qué puede leer (como en redactar-acta).
// - Una sola cuenta de Brevo para toda la app: sale de REMITENTE_EMAIL con el nombre de la asociación y
//   «responder a» la secretaría que envía.
// - BREVO_API_KEY y REMITENTE_EMAIL viven solo en las variables de entorno de Netlify. Nunca llegan al navegador.
// - En la asociación de demostración, o sin clave configurada, NO se envía nada: se devuelve la vista previa.
// - Límite: 2 envíos completos y 20 reenvíos por hora y asamblea.
import { createClient } from '@supabase/supabase-js'

import { construirCorreo, explicarErrorBrevo, remitenteCorreo } from '../../src/lib/convocatoria.ts'

function json(statusCode, body) {
  return new Response(JSON.stringify(body), { status: statusCode, headers: { 'Content-Type': 'application/json' } })
}

const MAX_ENVIOS_HORA = 2
const MAX_REENVIOS_HORA = 20
const POR_LLAMADA = 500

export default async (request) => {
  if (request.method !== 'POST') return json(405, { ok: false, error: 'Método no permitido.' })

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!supabaseUrl || !publishableKey) return json(500, { ok: false, error: 'Supabase no está configurado en el servidor.' })

  let cuerpo
  try {
    cuerpo = await request.json()
  } catch {
    return json(400, { ok: false, error: 'La petición no es JSON válido.' })
  }
  const asambleaId = typeof cuerpo?.asambleaId === 'string' ? cuerpo.asambleaId : ''
  const participanteId = typeof cuerpo?.participanteId === 'string' ? cuerpo.participanteId : null
  if (!asambleaId) return json(400, { ok: false, error: 'Falta la asamblea.' })

  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return json(401, { ok: false, error: 'Falta una sesión de secretaría.' })
  const supabase = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: usuario, error: errorUsuario } = await supabase.auth.getUser(token)
  if (errorUsuario || !usuario.user || usuario.user.is_anonymous) return json(401, { ok: false, error: 'La sesión no es válida.' })

  const { data: asamblea } = await supabase
    .from('asambleas')
    .select('id, titulo, tipo, fecha, hora_primera, hora_segunda, lugar, estado, token_qr, asociacion_id')
    .eq('id', asambleaId)
    .maybeSingle()
  if (!asamblea) return json(403, { ok: false, error: 'No tienes permiso para esta asamblea.' })
  if (asamblea.estado !== 'convocada' && asamblea.estado !== 'en_curso') {
    return json(409, { ok: false, error: 'Primero marca la asamblea como convocada.' })
  }

  const [{ data: asociacion }, { data: puntos }, { data: participantes }] = await Promise.all([
    supabase.from('asociaciones').select('nombre, es_demo, delegacion_movil, max_delegaciones').eq('id', asamblea.asociacion_id).maybeSingle(),
    supabase.from('puntos_orden').select('orden, titulo, descripcion').eq('asamblea_id', asambleaId),
    supabase.from('participantes').select('id, codigo_acceso, socios(nombre, apellidos, email, activo)').eq('asamblea_id', asambleaId),
  ])
  if (!asociacion) return json(403, { ok: false, error: 'No tienes permiso para esta asociación.' })

  const destinatarios = (participantes ?? [])
    .filter((p) => (participanteId ? p.id === participanteId : true))
    .filter((p) => p.codigo_acceso && p.socios?.activo && p.socios?.email)
    .map((p) => ({ email: p.socios.email, nombre: `${p.socios.nombre} ${p.socios.apellidos}`, codigo: p.codigo_acceso }))
  if (destinatarios.length === 0) {
    return json(409, {
      ok: false,
      error: participanteId ? 'Ese socio no tiene email o no tiene código en esta asamblea.' : 'Ningún socio de esta asamblea tiene email y código. Genera antes los códigos en «Censo y códigos».',
    })
  }

  const origen = process.env.URL || new URL(request.url).origin
  const datos = {
    asociacion: asociacion.nombre,
    titulo: asamblea.titulo,
    tipo: asamblea.tipo,
    fecha: asamblea.fecha,
    horaPrimera: asamblea.hora_primera,
    horaSegunda: asamblea.hora_segunda,
    lugar: asamblea.lugar,
    puntos: puntos ?? [],
    enlace: `${origen.replace(/\/$/, '')}/a/${asamblea.token_qr}`,
    delegacionMovil: Boolean(asociacion.delegacion_movil && asociacion.max_delegaciones > 0),
  }
  const muestra = construirCorreo(datos, destinatarios[0])
  const vistaPrevia = { para: destinatarios[0].email, asunto: muestra.asunto, texto: muestra.texto }

  const apiKey = process.env.BREVO_API_KEY
  const remitente = process.env.REMITENTE_EMAIL
  if (asociacion.es_demo || !apiKey || !remitente) {
    return json(200, {
      ok: true,
      enviado: false,
      motivo: asociacion.es_demo ? 'demostracion' : 'sin_configurar',
      destinatarios: destinatarios.length,
      vistaPrevia,
    })
  }

  // Límite de envíos (lo cuenta el registro de la asamblea).
  const haceUnaHora = new Date(Date.now() - 3_600_000).toISOString()
  const { data: recientes } = await supabase
    .from('registro_eventos')
    .select('detalle')
    .eq('asamblea_id', asambleaId)
    .eq('tipo', 'convocatoria_enviada')
    .gte('creado_en', haceUnaHora)
  const completos = (recientes ?? []).filter((r) => !r.detalle?.reenvio).length
  const reenvios = (recientes ?? []).filter((r) => r.detalle?.reenvio).length
  if (!participanteId && completos >= MAX_ENVIOS_HORA) {
    return json(429, { ok: false, error: 'Ya has enviado la convocatoria 2 veces en la última hora. Espera un poco.' })
  }
  if (participanteId && reenvios >= MAX_REENVIOS_HORA) {
    return json(429, { ok: false, error: 'Has reenviado 20 códigos en la última hora. Espera un poco.' })
  }

  const plantilla = construirCorreo(datos)
  const escapar = (t) => t.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  let enviados = 0
  for (let i = 0; i < destinatarios.length; i += POR_LLAMADA) {
    const tanda = destinatarios.slice(i, i + POR_LLAMADA)
    let respuesta
    try {
      respuesta = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        signal: AbortSignal.timeout(8_000),
        headers: { 'api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          ...remitenteCorreo(asociacion.nombre, remitente, usuario.user.email),
          subject: plantilla.asunto,
          htmlContent: plantilla.html,
          textContent: plantilla.texto,
          messageVersions: tanda.map((d) => ({
            to: [{ email: d.email, name: d.nombre }],
            params: { nombre: escapar(d.nombre), codigo: `${d.codigo.slice(0, 3)} ${d.codigo.slice(3)}` },
          })),
        }),
      })
    } catch {
      respuesta = null
    }
    if (!respuesta || !respuesta.ok) {
      // Solo el estado y la respuesta de Brevo (código y mensaje); nunca la clave ni los destinatarios.
      const cuerpo = respuesta ? await respuesta.json().catch(() => null) : null
      console.error('Brevo rechazó el envío', respuesta?.status ?? 'sin respuesta', cuerpo?.code ?? '', cuerpo?.message ?? '')
      if (enviados > 0) await anotar(supabase, asambleaId, enviados, Boolean(participanteId))
      return json(502, {
        ok: false,
        error: `El servicio de correo no ha aceptado el envío${enviados > 0 ? ` (se enviaron ${enviados} antes del fallo)` : ''}. ${explicarErrorBrevo(respuesta?.status ?? null, cuerpo)}`,
      })
    }
    enviados += tanda.length
  }

  await anotar(supabase, asambleaId, enviados, Boolean(participanteId))
  return json(200, { ok: true, enviado: true, destinatarios: enviados, vistaPrevia })
}

/** Deja constancia en el registro de la asamblea (sin emails ni códigos). */
async function anotar(supabase, asambleaId, enviados, reenvio) {
  await supabase.from('registro_eventos').insert({
    asamblea_id: asambleaId,
    tipo: 'convocatoria_enviada',
    detalle: { destinatarios: enviados, reenvio, servicio: 'brevo' },
  })
}
