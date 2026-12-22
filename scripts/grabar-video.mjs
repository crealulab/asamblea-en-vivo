// Graba y monta el vídeo de demostración (unos 2 minutos, 1920x1080, sin sonido) siguiendo docs/guion-demo.md.
//
// Uso (con `npm run dev` arrancado):
//   node scripts/grabar-video.mjs grabar [--reiniciar] [--reiniciar-al-final]
//   node scripts/grabar-video.mjs reiniciar   (solo deja limpia la demo)
//   node scripts/grabar-video.mjs montar
//
// - Solo datos ficticios: la asociación de demostración El Olivar.
// - Inicia sesión con la cuenta de prueba desde código (como `comprobar-supabase`), así que en el vídeo no sale
//   ninguna pantalla de contraseña.
// - El vídeo y los fotogramas van FUERA del repositorio, en ../asamblea-en-vivo-video/.
// - Graba con el «screencast» de Chromium (CDP) y monta con <canvas> y WebCodecs: no necesita ffmpeg.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { SECRETARIA_DEMO } from './datos-demo.mjs'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SALIDA = resolve(RAIZ, '..', 'asamblea-en-vivo-video')
const FOTOGRAMAS = join(SALIDA, 'fotogramas')
const APP = 'http://localhost:5173' // secretaría (sala y proyección)
const MOVIL = 'http://[::1]:5173' // otro origen: el móvil tiene su propia sesión anónima
const ASOCIACION = '00000000-0000-4000-8000-000000000001'
const ASAMBLEA = '00000000-0000-4000-8000-000000000101'

/** Escenas: qué pantallas salen y el subtítulo. Las horas de inicio y fin se apuntan al grabar. */
const ESCENAS = [
  { id: 'portada', capas: ['sala'], texto: 'Asambleas de asociaciones: contar asistentes, delegaciones y votos a mano lleva horas.' },
  { id: 'codigo', capas: ['sala'], texto: 'Cada socio tiene un código personal: en una tarjeta impresa o por email. La secretaría marca la asamblea como convocada y envía la convocatoria.' },
  { id: 'delegar', capas: ['ana'], texto: 'Ana no puede ir: desde su móvil escribe su código, elige a Fermín y le autoriza a votar por ella.' },
  { id: 'entrada', capas: ['proy', 'movil'], texto: 'Fermín llega, escanea el QR de la pantalla y escribe su código: ya sabe que representa a Ana.' },
  { id: 'ensayo', capas: ['proy'], texto: 'Modo ensayo: llegan socios simulados con las reglas reales y el quórum sube en directo.' },
  { id: 'delegacion', capas: ['sala'], texto: 'La secretaría ve cada delegación, del móvil o en papel, con el límite de los estatutos.' },
  { id: 'votacion', capas: ['proy', 'movil'], texto: 'Votación secreta: Fermín vota por él y por Ana. La pantalla solo muestra cuántos han votado.' },
  { id: 'resultado', capas: ['proy'], texto: 'Al cerrar, el resultado se anima y aplica la mayoría que toca.' },
  { id: 'turno', capas: ['proy', 'movil'], texto: 'Turno de palabra: se pide desde el móvil y el cronómetro sale en la pantalla grande.' },
  { id: 'acta', capas: ['sala'], texto: 'El acta se escribe sola con lo registrado (asistentes, delegaciones y votos). No graba la sesión.' },
  { id: 'verificar', capas: ['movil'], texto: 'Cualquiera comprueba que el acta es auténtica con su QR, sin ver ningún dato personal.' },
]

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))
const ahora = () => Date.now() / 1000

// ---------- Grabación ----------

/** Graba los fotogramas de una página con el screencast de Chromium, con su hora. */
async function grabarPagina(pagina, nombre) {
  const carpeta = join(FOTOGRAMAS, nombre)
  mkdirSync(carpeta, { recursive: true })
  const cdp = await pagina.context().newCDPSession(pagina)
  const lista = []
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const archivo = join(carpeta, `${String(lista.length).padStart(6, '0')}.jpg`)
    writeFileSync(archivo, Buffer.from(data, 'base64'))
    lista.push({ archivo, t: metadata.timestamp ?? ahora() })
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, everyNthFrame: 1 })
  return { lista, parar: () => cdp.send('Page.stopScreencast').catch(() => {}) }
}

async function clic(pagina, nombre, opciones = {}) {
  const boton = pagina.getByRole('button', { name: nombre, exact: opciones.exacto ?? false }).nth(opciones.n ?? 0)
  try {
    await boton.scrollIntoViewIfNeeded({ timeout: 15000 })
    await boton.click()
  } catch (error) {
    await pagina.screenshot({ path: join(SALIDA, 'fallo.png'), fullPage: true })
    throw error
  }
}

/**
 * Carga netlify/functions/enviar-convocatoria.mjs para llamarla en local. Solo lee de .env la URL y la clave
 * publicable de Supabase; en la demostración la función nunca envía correos, solo devuelve la vista previa.
 */
async function cargarFuncionCorreo() {
  for (const linea of readFileSync(join(RAIZ, '.env'), 'utf8').split(/\r?\n/)) {
    const m = linea.match(/^(VITE_SUPABASE_URL|VITE_SUPABASE_PUBLISHABLE_KEY)=(.*)$/)
    if (m) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
  }
  delete process.env.BREVO_API_KEY
  delete process.env.REMITENTE_EMAIL
  // Netlify empaqueta con esbuild, que entiende importaciones sin extensión; Node no, así que se le enseña.
  registerHooks({
    resolve(especificador, contexto, siguiente) {
      try {
        return siguiente(especificador, contexto)
      } catch (error) {
        if (!especificador.startsWith('.')) throw error
        try {
          return siguiente(`${especificador}.ts`, contexto)
        } catch {
          return siguiente(`${especificador}/index.ts`, contexto)
        }
      }
    },
  })
  return (await import('../netlify/functions/enviar-convocatoria.mjs')).default
}

/** Solo deja limpia la asociación de demostración (sin grabar ni tocar los fotogramas). */
async function soloReiniciar() {
  const navegador = await chromium.launch({ channel: 'msedge' })
  const sala = await navegador.newPage()
  await sala.goto(`${APP}/`)
  const r = await sala.evaluate(async ({ email, password }) => {
    const { supabase } = await import('/src/lib/supabase.ts')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return { error: error.message }
    const res = await supabase.rpc('reiniciar_demo')
    await supabase.auth.signOut()
    return res.error ? { error: res.error.message } : res.data
  }, { email: SECRETARIA_DEMO.email, password: SECRETARIA_DEMO.password })
  await navegador.close()
  console.log('Demo reiniciada:', JSON.stringify(r))
}

async function grabar({ reiniciar, reiniciarAlFinal }) {
  rmSync(FOTOGRAMAS, { recursive: true, force: true })
  mkdirSync(FOTOGRAMAS, { recursive: true })
  const navegador = await chromium.launch({ channel: 'msedge' })
  const secretaria = await navegador.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, locale: 'es-ES' })
  const opcionesMovil = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-ES' }
  const movilCtx = await navegador.newContext(opcionesMovil) // el móvil de Fermín, que va a la sala
  const anaCtx = await navegador.newContext(opcionesMovil) // el móvil de Ana, que no puede ir
  const manejarCorreo = await cargarFuncionCorreo()
  // La vista previa del correo la da la función de Netlify de verdad, llamada aquí (Vite no sirve funciones).
  await secretaria.route('**/.netlify/functions/enviar-convocatoria', async (ruta) => {
    const respuesta = await manejarCorreo(new Request('http://localhost:5173/.netlify/functions/enviar-convocatoria', {
      method: 'POST',
      headers: { authorization: ruta.request().headers().authorization ?? '', 'content-type': 'application/json' },
      body: ruta.request().postData(),
    }))
    await ruta.fulfill({ status: respuesta.status, contentType: 'application/json', body: await respuesta.text() })
  })

  // Sesión de la secretaría de prueba, desde código: no aparece en el vídeo.
  const sala = await secretaria.newPage()
  await sala.goto(`${APP}/`)
  const login = await sala.evaluate(async ({ email, password }) => {
    const { supabase } = await import('/src/lib/supabase.ts')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return error?.message ?? 'ok'
  }, { email: SECRETARIA_DEMO.email, password: SECRETARIA_DEMO.password })
  if (login !== 'ok') throw new Error(`No se pudo iniciar sesión: ${login}`)

  if (reiniciar) {
    const r = await sala.evaluate(async () => (await (await import('/src/lib/supabase.ts')).supabase.rpc('reiniciar_demo')).data)
    console.log('Demo reiniciada:', JSON.stringify(r))
  }

  // Preparación (como en el guion): fecha de hoy, convocatorias pasadas, censo con códigos y registro abierto.
  const prep = await sala.evaluate(async ({ asamblea, asociacion }) => {
    const { supabase } = await import('/src/lib/supabase.ts')
    const { generarCodigos } = await import('/src/lib/censo.ts')
    const ya = new Date()
    const hhmm = (d) => d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' })
    const fecha = ya.toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' })
    const a = await supabase.from('asambleas').update({ fecha, hora_primera: hhmm(new Date(ya - 3600e3)), hora_segunda: hhmm(new Date(ya - 1800e3)) }).eq('id', asamblea)
    if (a.error) return { error: a.error.message }
    const socios = await supabase.from('socios').select('id, numero_socio, derecho_voto').eq('asociacion_id', asociacion).order('numero_socio')
    await supabase.from('participantes').delete().eq('asamblea_id', asamblea)
    const codigos = generarCodigos(socios.data.length)
    const p = await supabase.from('participantes').insert(socios.data.map((s, i) => ({ asamblea_id: asamblea, socio_id: s.id, derecho_voto: s.derecho_voto, codigo_acceso: codigos[i] }))).select('codigo_acceso, socio_id')
    if (p.error) return { error: p.error.message }
    const codigoDe = (numero) => p.data.find((x) => x.socio_id === socios.data.find((s) => s.numero_socio === numero).id).codigo_acceso
    // Se queda en borrador: en el vídeo la secretaría la marca como convocada desde «Censo y códigos».
    await supabase.from('asambleas').update({ estado: 'borrador', registro_abierto_en: null }).eq('id', asamblea)
    const t = await supabase.from('asambleas').select('token_qr').eq('id', asamblea).single()
    return { token: t.data.token_qr, codigoAna: codigoDe('001'), codigoFermin: codigoDe('006') }
  }, { asamblea: ASAMBLEA, asociacion: ASOCIACION })
  if (prep.error) throw new Error(`Preparación: ${prep.error}`)

  const proy = await secretaria.newPage()
  await proy.goto(`${APP}/proyectar/${ASAMBLEA}`)
  const ana = await anaCtx.newPage()
  await ana.goto(`${MOVIL}/a/${prep.token}`)
  const movil = await movilCtx.newPage()
  await movil.goto(`${MOVIL}/a/${prep.token}`)
  // En borrador los móviles aún no ven el formulario: se recargan cuando la asamblea queda convocada.
  async function prepararMoviles() {
    for (const m of [ana, movil]) {
      await m.reload()
      try {
        await m.getByRole('textbox').first().waitFor({ timeout: 60000 })
      } catch {
        await m.reload()
        await m.getByRole('textbox').first().waitFor({ timeout: 60000 })
      }
    }
  }
  await esperar(1500)

  const grabaciones = {
    sala: await grabarPagina(sala, 'sala'),
    proy: await grabarPagina(proy, 'proy'),
    ana: await grabarPagina(ana, 'ana'),
    movil: await grabarPagina(movil, 'movil'),
  }
  const marcas = {}
  const escena = async (id, accion) => {
    const inicio = ahora()
    await accion()
    marcas[id] = { inicio, fin: ahora() }
    console.log(`Escena ${id}: ${(marcas[id].fin - inicio).toFixed(1)} s`)
  }

  await escena('portada', async () => {
    await esperar(3000)
    await sala.mouse.wheel(0, 500)
    await esperar(4000)
  })

  await escena('codigo', async () => {
    await sala.goto(`${APP}/admin/asambleas/${ASAMBLEA}/tarjetas`)
    await esperar(5000)
    await sala.goto(`${APP}/admin/asambleas/${ASAMBLEA}/censo`)
    await esperar(1500)
    const marcar = sala.getByRole('button', { name: 'Marcar como convocada' })
    await marcar.scrollIntoViewIfNeeded()
    await esperar(2500)
    await marcar.click()
    await esperar(900)
    await clic(sala, 'Pulsa otra vez para marcarla')
    await marcar.waitFor({ state: 'detached' })
    await esperar(1200)
    const enviar = sala.getByRole('button', { name: /Enviar la convocatoria a/ })
    await enviar.scrollIntoViewIfNeeded()
    await esperar(1000)
    await enviar.click()
    await esperar(500)
    await clic(sala, 'Pulsa otra vez')
    await sala.getByText('Asunto:').waitFor({ timeout: 20000 })
    await sala.getByText('Asunto:').scrollIntoViewIfNeeded()
    await esperar(1000)
    for (let i = 0; i < 6; i++) {
      await sala.mouse.wheel(0, 120)
      await esperar(500)
    }
    await esperar(3500)
  })
  await prepararMoviles() // fuera de escena: no sale en el vídeo

  await escena('delegar', async () => {
    await esperar(1500)
    await clic(ana, 'No puedo ir: delegar mi voto')
    await esperar(1200)
    await ana.locator('#codigo').click()
    await ana.keyboard.type(prep.codigoAna, { delay: 220 })
    await esperar(600)
    await clic(ana, 'Continuar para delegar mi voto')
    await ana.locator('#buscar-representante').waitFor({ timeout: 20000 })
    await esperar(1200)
    await ana.locator('#buscar-representante').click()
    await ana.keyboard.type('Fermín', { delay: 200 })
    await esperar(1800)
    await ana.getByRole('button', { name: /Fermín Ochoa/ }).click()
    await esperar(1500)
    await ana.getByRole('checkbox').check()
    await esperar(1500)
    await clic(ana, 'Delegar mi voto', { exacto: true })
    await ana.getByText('Te representa Fermín').waitFor({ timeout: 20000 })
    await esperar(4500)
  })

  // Entre escenas (no sale en el vídeo): la secretaría abre el registro y la sala pasa a la pantalla grande.
  await sala.evaluate(async (asamblea) => {
    const { supabase } = await import('/src/lib/supabase.ts')
    await supabase.from('asambleas').update({ registro_abierto_en: new Date().toISOString() }).eq('id', asamblea)
    await supabase.from('registro_eventos').insert({ asamblea_id: asamblea, tipo: 'registro_abierto', detalle: {} })
  }, ASAMBLEA)
  await sala.goto(`${APP}/admin/asambleas/${ASAMBLEA}/sala`)
  await proy.getByText('necesarios').first().waitFor({ timeout: 60000 })
  await esperar(1500)

  await escena('entrada', async () => {
    await esperar(2500)
    await movil.locator('#codigo').click()
    await movil.keyboard.type(prep.codigoFermin, { delay: 250 })
    await esperar(800)
    await clic(movil, 'Registrar mi asistencia')
    await movil.getByText(/Representas a/).waitFor({ timeout: 20000 })
    await esperar(5500)
  })

  await escena('ensayo', async () => {
    await clic(sala, 'Mostrar', { exacto: true })
    await sala.getByLabel('Socios que llegan').fill('9')
    await clic(sala, 'Simular llegadas')
    await esperar(16000)
    await clic(sala, 'Constituir e iniciar la asamblea')
    await esperar(3000)
  })

  await escena('delegacion', async () => {
    await clic(sala, 'Simular delegaciones')
    await esperar(5500)
    await sala.goto(`${APP}/admin/asambleas/${ASAMBLEA}/delegaciones`)
    await esperar(3000)
    await sala.mouse.wheel(0, 400)
    await esperar(4000)
    await sala.goto(`${APP}/admin/asambleas/${ASAMBLEA}/sala`)
    await esperar(1500)
  })

  await escena('votacion', async () => {
    await clic(sala, 'Abrir votación')
    await esperar(3000)
    await clic(movil, 'Sí', { exacto: true })
    await esperar(1000)
    await clic(movil, 'Continuar')
    await esperar(1500)
    await clic(movil, 'Confirmar voto')
    await esperar(1500)
    const mostrar = sala.getByRole('button', { name: 'Mostrar', exact: true })
    if (await mostrar.isVisible()) await mostrar.click()
    await clic(sala, 'Simular votos')
    await esperar(12000)
    if (await sala.getByText('No se ha podido simular').isVisible()) {
      await clic(sala, 'Simular votos')
      await esperar(10000)
    }
  })

  await escena('resultado', async () => {
    await clic(sala, 'Cerrar votación')
    await esperar(600)
    await clic(sala, '¿Cerrar ya? Pulsa otra vez')
    await esperar(7000)
    await clic(sala, 'Repetir animación').catch(() => {})
    await esperar(5500)
  })

  await escena('turno', async () => {
    await clic(movil, 'Pedir la palabra')
    await esperar(1500)
    await clic(sala, 'Simular peticiones de palabra')
    await esperar(5000)
    await clic(sala, 'Dar la palabra')
    await esperar(8000)
  })

  // Entre escenas (no sale en el vídeo): terminar la intervención, finalizar y dejar el borrador completo.
  const fin = await sala.evaluate(async (asamblea) => {
    const { supabase } = await import('/src/lib/supabase.ts')
    const turno = await supabase.from('turnos_palabra').select('id').eq('asamblea_id', asamblea).eq('estado', 'hablando').maybeSingle()
    if (turno.data) await supabase.rpc('terminar_palabra', { p_turno: turno.data.id })
    const r = await supabase.rpc('finalizar_asamblea', { p_asamblea: asamblea })
    return JSON.stringify(r.data ?? r.error?.message)
  }, ASAMBLEA)
  console.log('Finalizar:', fin)
  await sala.goto(`${APP}/admin/asambleas/${ASAMBLEA}/acta`)
  await esperar(2000)

  await escena('acta', async () => {
    await clic(sala, 'Generar el borrador del acta')
    await esperar(4000)
    await sala.mouse.wheel(0, 700)
    await esperar(3000)
    // Rellena las partes pendientes con texto ficticio, como haría la secretaría.
    await sala.evaluate(async (asamblea) => {
      const { supabase } = await import('/src/lib/supabase.ts')
      const f = await supabase.from('actas').select('id, contenido').eq('asamblea_id', asamblea).eq('estado', 'borrador').single()
      const resumenes = ['Se presentaron los asuntos del punto (texto ficticio de demostración).']
      const texto = f.data.contenido.replace(/\[Completa aquí[^\]]*\]/g, () => resumenes[0])
      await supabase.from('actas').update({ contenido: texto }).eq('id', f.data.id)
    }, ASAMBLEA)
    await sala.reload()
    await esperar(2000)
    await clic(sala, 'Marcar como definitiva')
    await esperar(400)
    await clic(sala, 'otra vez')
    await esperar(3000)
    for (let i = 0; i < 12; i++) {
      await sala.mouse.wheel(0, 350)
      await esperar(180)
    }
    await sala.locator('footer', { has: sala.locator('svg') }).first().scrollIntoViewIfNeeded()
    await esperar(5000)
  })

  const codigo = await sala.evaluate(async (asamblea) => {
    const { supabase } = await import('/src/lib/supabase.ts')
    const f = await supabase.from('actas').select('codigo_verificacion').eq('asamblea_id', asamblea).eq('estado', 'definitiva').single()
    return f.data.codigo_verificacion
  }, ASAMBLEA)

  await escena('verificar', async () => {
    // El QR apunta a la web publicada; en local se abre la misma ruta.
    await movil.goto(`${MOVIL}/verificar/${codigo}`)
    await esperar(5000)
    await movil.mouse.wheel(0, 300)
    await esperar(5000)
  })

  for (const g of Object.values(grabaciones)) await g.parar()
  const datos = { marcas, fotogramas: Object.fromEntries(Object.entries(grabaciones).map(([k, g]) => [k, g.lista])) }
  writeFileSync(join(SALIDA, 'grabacion.json'), JSON.stringify(datos))

  if (reiniciarAlFinal) {
    const r = await sala.evaluate(async () => (await (await import('/src/lib/supabase.ts')).supabase.rpc('reiniciar_demo')).data)
    console.log('Demo reiniciada al final:', JSON.stringify(r))
  }
  await navegador.close()
  console.log(`Grabación guardada en ${SALIDA}`)
}

// ---------- Montaje ----------
// Sin ffmpeg: Edge compone cada fotograma en un <canvas> de 1920x1080, lo codifica en H.264 con WebCodecs y este
// script escribe un MP4 normal (no fragmentado), con su duración, para que se pueda avanzar en cualquier reproductor.

const ANCHO = 1920
const ALTO = 1080
const FPS = 30
const COLORES = { tinta: '#1f1f1f', crema: '#f6f1e7', verde: '#27935f', naranja: '#e85d0c', ambar: '#eba000' }
/** Velocidad de cada escena: las de espera (llegadas, delegaciones, votos) van aceleradas. */
const VELOCIDAD = { ensayo: 1.8, delegacion: 1.8, votacion: 1.6, acta: 1.3 }
const SEGUNDOS_INICIO = 5
const SEGUNDOS_FINAL = 6

/** Rótulos y subtítulos como PNG, dibujados con HTML y la fuente Inter de la app. */
async function generarRotulos(carpeta) {
  const inter = `data:font/woff2;base64,${readFileSync(join(RAIZ, 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')).toString('base64')}`
  const css = `@font-face{font-family:Inter;src:url('${inter}') format('woff2');font-weight:100 900}
    *{margin:0;box-sizing:border-box} body{font-family:Inter,sans-serif;width:${ANCHO}px;height:${ALTO}px}`
  const navegador = await chromium.launch({ channel: 'msedge' })
  const pagina = await navegador.newPage({ viewport: { width: ANCHO, height: ALTO } })
  const marca = `<div style="display:flex;align-items:center;gap:22px">
      <div style="width:84px;height:84px;border-radius:50%;background:${COLORES.verde};display:grid;place-items:center">
        <svg width="50" height="50" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="white" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
      <span style="font-size:76px;font-weight:800;color:${COLORES.crema}">Asamblea <span style="color:${COLORES.naranja}">en vivo</span></span></div>`
  const tarjeta = (cuerpo) => `<style>${css}</style><body style="background:${COLORES.tinta};display:flex;flex-direction:column;justify-content:center;align-items:center;gap:44px;text-align:center">${cuerpo}</body>`
  await pagina.setContent(tarjeta(`${marca}
      <p style="font-size:44px;color:${COLORES.crema};font-weight:600;max-width:1400px;line-height:1.3">Asambleas de asociaciones en directo:<br>quórum, delegaciones, votación y acta en minutos</p>
      <p style="font-size:28px;color:${COLORES.ambar};font-weight:700;letter-spacing:3px">DEMOSTRACIÓN · DATOS FICTICIOS · CREALU</p>`))
  await pagina.evaluate(() => document.fonts.ready)
  await pagina.screenshot({ path: join(carpeta, 'inicio.png') })
  await pagina.setContent(tarjeta(`${marca}
      <p style="font-size:50px;color:${COLORES.crema};font-weight:700;max-width:1500px;line-height:1.3">Menos cuentas a mano, actas en minutos<br>y privacidad desde el diseño.</p>
      <p style="font-size:40px;color:${COLORES.verde};font-weight:700">asamblea-en-vivo.netlify.app</p>
      <p style="font-size:26px;color:${COLORES.crema};opacity:.8">Hecho por CreaLu · Máster IA · Hackathon 2026</p>`))
  await pagina.evaluate(() => document.fonts.ready)
  await pagina.screenshot({ path: join(carpeta, 'final.png') })
  for (const [i, e] of ESCENAS.entries()) {
    await pagina.setContent(`<style>${css} body{background:transparent;display:flex;align-items:flex-end;justify-content:center;padding-bottom:34px}</style>
      <body><p style="max-width:1700px;background:rgba(31,31,31,.92);color:${COLORES.crema};font-size:40px;font-weight:600;line-height:1.3;padding:18px 34px;border-radius:18px;border-left:10px solid ${COLORES.naranja};text-align:center">
      <span style="color:${COLORES.ambar};font-weight:800">${i + 1}.</span> ${e.texto}</p></body>`)
    await pagina.evaluate(() => document.fonts.ready)
    await pagina.screenshot({ path: join(carpeta, `sub-${e.id}.png`), omitBackground: true })
  }
  await navegador.close()
}

/** Dónde va cada pantalla en el lienzo de 1920x1080, según las capas de la escena. */
function disposicion(capas) {
  if (capas.length === 2) return [{ x: 40, y: 40, w: 1440, h: 810 }, { x: 1506, y: 40, w: 374, h: 810 }]
  if (capas[0] === 'movil' || capas[0] === 'ana') return [{ x: (ANCHO - 416) / 2, y: 30, w: 416, h: 900 }]
  return [{ x: 160, y: 20, w: 1600, h: 900 }]
}

/** Plan fotograma a fotograma: qué imágenes se dibujan y dónde. Rutas relativas a la carpeta de salida. */
function planificar(datos) {
  const rel = (archivo) => archivo.slice(SALIDA.length + 1).replaceAll('\\', '/')
  const plan = []
  const tarjeta = (png, segundos) => {
    const n = Math.round(segundos * FPS)
    for (let i = 0; i < n; i++) {
      const alfa = Math.min(1, i / (FPS / 2), (n - i) / (FPS / 2))
      plan.push({ capas: [{ src: png, x: 0, y: 0, w: ANCHO, h: ALTO }], alfa })
    }
  }
  tarjeta('montaje/inicio.png', SEGUNDOS_INICIO)
  for (const e of ESCENAS) {
    const m = datos.marcas[e.id]
    if (!m) continue
    const v = VELOCIDAD[e.id] ?? 1
    const n = Math.round(((m.fin - m.inicio) / v) * FPS)
    const sitios = disposicion(e.capas)
    for (let i = 0; i < n; i++) {
      const t = m.inicio + (i / FPS) * v
      const capas = e.capas.map((c, k) => {
        const lista = datos.fotogramas[c]
        const f = lista.filter((x) => x.t <= t).at(-1) ?? lista[0]
        return { src: rel(f.archivo), ...sitios[k] }
      })
      capas.push({ src: `montaje/sub-${e.id}.png`, x: 0, y: 0, w: ANCHO, h: ALTO })
      plan.push({ capas, alfa: Math.min(1, i / 8, (n - i) / 8) })
    }
  }
  tarjeta('montaje/final.png', SEGUNDOS_FINAL)
  return plan
}

async function montar() {
  const datos = JSON.parse(readFileSync(join(SALIDA, 'grabacion.json'), 'utf8'))
  const tmp = join(SALIDA, 'montaje')
  rmSync(tmp, { recursive: true, force: true })
  mkdirSync(tmp, { recursive: true })
  await generarRotulos(tmp)
  const plan = planificar(datos)
  console.log(`Montando ${plan.length} fotogramas (${(plan.length / FPS).toFixed(1)} s)…`)

  const navegador = await chromium.launch({ channel: 'msedge', args: ['--autoplay-policy=no-user-gesture-required'] })
  const pagina = await navegador.newPage({ viewport: { width: 640, height: 360 }, acceptDownloads: true })
  // Sirve los fotogramas desde el disco con un origen propio (así el lienzo no queda «contaminado»).
  await pagina.route('http://localhost:59999/**', (ruta) => {
    const ruta_rel = decodeURIComponent(new URL(ruta.request().url()).pathname.slice(1))
    if (!ruta_rel) return ruta.fulfill({ contentType: 'text/html', body: '<!doctype html><canvas></canvas>' })
    const tipo = ruta_rel.endsWith('.png') ? 'image/png' : 'image/jpeg'
    return ruta.fulfill({ contentType: tipo, body: readFileSync(join(SALIDA, ruta_rel)) })
  })
  await pagina.goto('http://localhost:59999/') // localhost: contexto seguro, necesario para WebCodecs
  const descarga = pagina.waitForEvent('download', { timeout: 0 })
  const resumen = await pagina.evaluate(async ({ plan, ANCHO, ALTO, FPS, fondo }) => {
    // Lienzo fuera del documento y en memoria (willReadFrequently): así VideoFrame lee siempre lo dibujado.
    const lienzo = document.createElement('canvas')
    lienzo.width = ANCHO
    lienzo.height = ALTO
    const ctx = lienzo.getContext('2d', { alpha: false, willReadFrequently: true })
    const cache = new Map()
    const cargar = (src) => {
      if (!cache.has(src)) cache.set(src, fetch(`/${src}`).then((r) => r.blob()).then((b) => createImageBitmap(b)))
      return cache.get(src)
    }
    const muestras = []
    let descripcion = null
    const codificador = new VideoEncoder({
      output: (trozo, meta) => {
        if (meta?.decoderConfig?.description) descripcion = new Uint8Array(meta.decoderConfig.description)
        const datos = new Uint8Array(trozo.byteLength)
        trozo.copyTo(datos)
        muestras.push({ datos, clave: trozo.type === 'key' })
      },
      error: (e) => console.error(e),
    })
    codificador.configure({ codec: 'avc1.640028', width: ANCHO, height: ALTO, bitrate: 6_000_000, framerate: FPS, avc: { format: 'avc' } })
    for (let i = 0; i < plan.length; i++) {
      // Precarga los fotogramas de los próximos 2 segundos y libera los que ya no se usan.
      for (let j = i; j < Math.min(plan.length, i + FPS * 2); j++) plan[j].capas.forEach((c) => cargar(c.src))
      if (i % FPS === 0) {
        const vivos = new Set(plan.slice(i, i + FPS * 2).flatMap((p) => p.capas.map((c) => c.src)))
        for (const [src, promesa] of cache) {
          if (vivos.has(src)) continue
          promesa.then((b) => b.close())
          cache.delete(src)
        }
      }
      const imagenes = await Promise.all(plan[i].capas.map((c) => cargar(c.src)))
      ctx.globalAlpha = 1
      ctx.fillStyle = fondo
      ctx.fillRect(0, 0, ANCHO, ALTO)
      ctx.globalAlpha = Math.max(0, plan[i].alfa)
      plan[i].capas.forEach((c, k) => {
        ctx.save()
        if (c.w !== ANCHO) {
          ctx.beginPath()
          ctx.roundRect(c.x, c.y, c.w, c.h, 14)
          ctx.clip()
        }
        ctx.drawImage(imagenes[k], c.x, c.y, c.w, c.h)
        ctx.restore()
      })
      const fotograma = new VideoFrame(lienzo, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) })
      codificador.encode(fotograma, { keyFrame: i % (FPS * 2) === 0 })
      fotograma.close()
      while (codificador.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 5))
    }
    await codificador.flush()

    // MP4 mínimo (no fragmentado): ftyp + mdat + moov, con la duración bien escrita para cualquier reproductor.
    const caja = (tipo, ...partes) => {
      const cuerpo = partes.flatMap((p) => (p instanceof Uint8Array ? [p] : [new Uint8Array(p)]))
      const total = 8 + cuerpo.reduce((n, p) => n + p.length, 0)
      const salida = new Uint8Array(total)
      new DataView(salida.buffer).setUint32(0, total)
      salida.set([...tipo].map((c) => c.charCodeAt(0)), 4)
      let o = 8
      for (const p of cuerpo) { salida.set(p, o); o += p.length }
      return salida
    }
    const u32 = (...v) => { const b = new Uint8Array(v.length * 4); const d = new DataView(b.buffer); v.forEach((x, k) => d.setUint32(k * 4, x)); return b }
    const u16 = (...v) => { const b = new Uint8Array(v.length * 2); const d = new DataView(b.buffer); v.forEach((x, k) => d.setUint16(k * 2, x)); return b }
    const ceros = (n) => new Uint8Array(n)
    const total = muestras.length
    const matriz = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000)
    const ftyp = caja('ftyp', new TextEncoder().encode('isom'), u32(512), new TextEncoder().encode('isomiso2avc1mp41'))
    const tamMdat = 8 + muestras.reduce((n, m) => n + m.datos.length, 0)
    const avc1 = caja('avc1', ceros(6), u16(1), ceros(16), u16(ANCHO, ALTO), u32(0x480000, 0x480000, 0), u16(1), ceros(32), u16(0x18, 0xffff), caja('avcC', descripcion))
    const stbl = caja('stbl',
      caja('stsd', u32(0, 1), avc1),
      caja('stts', u32(0, 1, total, 1)),
      caja('stss', u32(0, muestras.filter((m) => m.clave).length), u32(...muestras.flatMap((m, k) => (m.clave ? [k + 1] : [])))),
      caja('stsc', u32(0, 1, 1, total, 1)),
      caja('stsz', u32(0, 0, total), u32(...muestras.map((m) => m.datos.length))),
      caja('stco', u32(0, 1, ftyp.length + 8)))
    const duracionMs = Math.round((total * 1000) / FPS)
    const moov = caja('moov',
      caja('mvhd', u32(0, 0, 0, 1000, duracionMs, 0x10000), u16(0x100, 0), ceros(8), matriz, ceros(24), u32(2)),
      caja('trak',
        caja('tkhd', u32(3, 0, 0, 1, 0, duracionMs), ceros(8), u16(0, 0, 0, 0), matriz, u32(ANCHO << 16, ALTO << 16)),
        caja('mdia',
          caja('mdhd', u32(0, 0, 0, FPS, total), u16(0x55c4, 0)),
          caja('hdlr', u32(0, 0), new TextEncoder().encode('vide'), ceros(12), new TextEncoder().encode('Asamblea en vivo\0')),
          caja('minf',
            caja('vmhd', u32(1), ceros(8)),
            caja('dinf', caja('dref', u32(0, 1), caja('url ', u32(1)))),
            stbl))))
    const cabeceraMdat = u32(tamMdat)
    const mdat = [cabeceraMdat, new TextEncoder().encode('mdat'), ...muestras.map((m) => m.datos)]
    const blob = new Blob([ftyp, ...mdat, moov], { type: 'video/mp4' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'demo.mp4'
    document.body.append(a)
    a.click()
    return { muestras: total, claves: muestras.filter((m) => m.clave).length }
  }, { plan, ANCHO, ALTO, FPS, fondo: COLORES.tinta })
  const final = join(SALIDA, 'asamblea-en-vivo-demo.mp4')
  await (await descarga).saveAs(final)
  await navegador.close()
  console.log(`Vídeo: ${final} (${resumen.muestras} fotogramas, ${resumen.claves} clave)`)
}

const [orden, ...banderas] = process.argv.slice(2)
mkdirSync(SALIDA, { recursive: true })
if (orden === 'grabar') {
  await grabar({ reiniciar: banderas.includes('--reiniciar'), reiniciarAlFinal: banderas.includes('--reiniciar-al-final') })
} else if (orden === 'montar') {
  if (!existsSync(join(SALIDA, 'grabacion.json'))) throw new Error('Primero: node scripts/grabar-video.mjs grabar')
  await montar()
} else if (orden === 'reiniciar') {
  await soloReiniciar()
} else {
  console.log('Uso: node scripts/grabar-video.mjs grabar [--reiniciar] [--reiniciar-al-final] | montar | reiniciar')
}
