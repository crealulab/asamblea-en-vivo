import { fechaLarga, horaCorta } from './asamblea'

/** Datos comunes del correo de convocatoria (iguales para todos los socios). */
export interface DatosConvocatoria {
  asociacion: string
  titulo: string
  tipo: 'ordinaria' | 'extraordinaria'
  fecha: string
  horaPrimera: string
  horaSegunda: string
  lugar: string | null
  puntos: { orden: number; titulo: string; descripcion: string | null }[]
  /** Dirección de la página de la asamblea (la misma que el QR de la sala). */
  enlace: string
  /** Si los socios pueden delegar su voto desde el móvil. */
  delegacionMovil: boolean
}

/** Lo personal de cada socio. Sin datos: se dejan las marcas que rellena el servicio de correo. */
export interface Destinatario {
  nombre: string
  codigo: string
}

export interface Correo {
  asunto: string
  texto: string
  html: string
}

/** Marcas que el servicio de correo (Brevo) sustituye por los datos de cada socio. */
export const MARCA_NOMBRE = '{{ params.nombre }}'
export const MARCA_CODIGO = '{{ params.codigo }}'

export function escaparHtml(texto: string): string {
  return texto.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

/** «ABC234» → «ABC 234», como en la tarjeta. */
export function codigoEnCorreo(codigo: string): string {
  return codigo.length === 6 ? `${codigo.slice(0, 3)} ${codigo.slice(3)}` : codigo
}

/**
 * Correo de convocatoria con el código personal. Con destinatario sale listo para enseñar
 * (vista previa); sin él lleva las marcas {{ params.… }} para enviar a todos de una vez.
 */
export function construirCorreo(d: DatosConvocatoria, destinatario?: Destinatario): Correo {
  const nombre = destinatario ? destinatario.nombre : MARCA_NOMBRE
  const codigo = destinatario ? codigoEnCorreo(destinatario.codigo) : MARCA_CODIGO
  const nombreHtml = destinatario ? escaparHtml(destinatario.nombre) : MARCA_NOMBRE
  const tipo = d.tipo === 'extraordinaria' ? 'Asamblea General Extraordinaria' : 'Asamblea General Ordinaria'
  const cuando = `${fechaLarga(d.fecha)}, en primera convocatoria a las ${horaCorta(d.horaPrimera)} h y en segunda a las ${horaCorta(d.horaSegunda)} h`
  const asunto = `Convocatoria: ${d.titulo} · ${d.asociacion}`
  const puntos = [...d.puntos].sort((a, b) => a.orden - b.orden)

  const delegar = d.delegacionMovil
    ? 'Si no puedes venir, puedes delegar tu voto en otro socio desde el mismo enlace: pulsa «No puedo ir: delegar mi voto» y escribe tu código.'
    : 'Si no puedes venir, puedes delegar tu voto en otro socio entregando una autorización por escrito a la secretaría.'

  const texto = [
    `Hola, ${nombre}:`,
    '',
    `${d.asociacion} te convoca a la ${tipo} «${d.titulo}».`,
    '',
    `Cuándo: ${cuando}.`,
    `Dónde: ${d.lugar || 'se comunicará más adelante'}.`,
    '',
    'Orden del día:',
    ...puntos.map((p) => `${p.orden}. ${p.titulo}${p.descripcion ? ` — ${p.descripcion}` : ''}`),
    '',
    `Tu código personal para esta asamblea: ${codigo}`,
    '',
    `El día de la asamblea, abre este enlace (o escanea el QR de la sala) y escribe tu código para registrar tu asistencia y votar desde el móvil: ${d.enlace}`,
    '',
    delegar,
    '',
    'No compartas tu código: es personal y solo sirve para esta asamblea. Se borra al terminar.',
    '',
    `${d.asociacion}`,
    'Recibes este correo porque eres socio o socia y tu email consta en el censo de la asociación.',
  ].join('\n')

  const e = escaparHtml
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#f6f1e7;font-family:Arial,Helvetica,sans-serif;color:#1f1f1f">
<div style="max-width:560px;margin:0 auto;padding:24px">
<p style="font-size:13px;font-weight:bold;text-transform:uppercase;letter-spacing:1px;color:#1e734a;margin:0">${e(d.asociacion)}</p>
<h1 style="font-size:24px;margin:8px 0 16px">${e(d.titulo)}</h1>
<p>Hola, ${nombreHtml}:</p>
<p>${e(d.asociacion)} te convoca a la <strong>${e(tipo)}</strong>.</p>
<p><strong>Cuándo:</strong> ${e(cuando)}.<br><strong>Dónde:</strong> ${e(d.lugar || 'se comunicará más adelante')}.</p>
<p style="margin-bottom:4px"><strong>Orden del día</strong></p>
<ol style="margin-top:4px;padding-left:20px">${puntos.map((p) => `<li>${e(p.titulo)}${p.descripcion ? ` <span style="color:#555">— ${e(p.descripcion)}</span>` : ''}</li>`).join('')}</ol>
<div style="background:#ffffff;border-radius:12px;padding:16px;margin:20px 0;text-align:center">
<p style="margin:0;font-size:14px">Tu código personal</p>
<p style="margin:6px 0 0;font-family:'Courier New',monospace;font-size:30px;font-weight:bold;letter-spacing:4px">${codigo}</p>
</div>
<p style="text-align:center"><a href="${e(d.enlace)}" style="display:inline-block;background:#1e734a;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:10px">Abrir la página de la asamblea</a></p>
<p>El día de la asamblea, abre el enlace (o escanea el QR de la sala) y escribe tu código para registrar tu asistencia y votar desde el móvil.</p>
<p>${e(delegar)}</p>
<p style="font-size:13px;color:#555">No compartas tu código: es personal y solo sirve para esta asamblea. Se borra al terminar.</p>
<p style="font-size:12px;color:#555;border-top:1px solid #ddd;padding-top:12px">Recibes este correo porque eres socio o socia de ${e(d.asociacion)} y tu email consta en su censo.</p>
</div></body></html>`

  return { asunto, texto, html }
}

export interface Remitente {
  sender: { name: string; email: string }
  replyTo?: { email: string; name: string }
}

const EMAIL_VALIDO = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/

// Una sola cuenta de Brevo para toda la app: el correo sale del remitente verificado (REMITENTE_EMAIL),
// con el nombre de la asociación; las respuestas van a la secretaría que lo envía.
export function remitenteCorreo(asociacion: string, remitenteVerificado: string, emailSecretaria?: string | null): Remitente {
  const nombre = asociacion.replace(/[\r\n<>"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70) || 'Asamblea en vivo'
  const r: Remitente = { sender: { name: nombre, email: remitenteVerificado } }
  const responder = emailSecretaria?.trim()
  if (responder && EMAIL_VALIDO.test(responder) && responder.toLowerCase() !== remitenteVerificado.toLowerCase()) {
    r.replyTo = { email: responder, name: nombre }
  }
  return r
}
