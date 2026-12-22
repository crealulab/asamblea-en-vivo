// Comprueba que la base de datos está bien montada y que las reglas de seguridad funcionan.
// Uso: npm run comprobar-supabase   (lee .env; solo usa la clave publicable, como el navegador)
import { createHash } from 'node:crypto'

import { createClient } from '@supabase/supabase-js'

import { SECRETARIA_DEMO } from './datos-demo.mjs'

const url = process.env.VITE_SUPABASE_URL
const clavePublicable = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
if (!url || !clavePublicable) {
  console.error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_PUBLISHABLE_KEY en .env')
  process.exit(1)
}

const opciones = { auth: { persistSession: false, autoRefreshToken: false } }
let fallos = 0
function comprobar(descripcion, ok, detalle = '') {
  console.log(`${ok ? '✓' : '✗'} ${descripcion}${detalle ? ` (${detalle})` : ''}`)
  if (!ok) fallos++
}

// 1. Sin iniciar sesión no se ve nada: o Postgres niega el permiso o RLS no devuelve filas.
const anonimo = createClient(url, clavePublicable, opciones)
const sinSesion = await anonimo.from('socios').select('id')
const denegado = sinSesion.error?.code === '42501'
comprobar(
  'Sin sesión no se ve ningún socio',
  denegado || (!sinSesion.error && sinSesion.data.length === 0),
  denegado ? 'permiso denegado' : sinSesion.error?.message,
)

// 2. La secretaría de prueba ve su censo.
const secretaria = createClient(url, clavePublicable, opciones)
const login = await secretaria.auth.signInWithPassword({ email: SECRETARIA_DEMO.email, password: SECRETARIA_DEMO.password })
comprobar('La secretaría de prueba inicia sesión', !login.error, login.error?.message)

if (!login.error) {
  const socios = await secretaria.from('socios').select('derecho_voto')
  const total = socios.data?.length ?? 0
  const conVoto = socios.data?.filter((s) => s.derecho_voto).length ?? 0
  comprobar('Ve los 20 socios de la asociación de ejemplo', total === 20, `${total} socios, ${conVoto} con derecho a voto`)

  const puntos = await secretaria
    .from('puntos_orden')
    .select('orden, tipo_mayoria, votacion_secreta')
    .eq('asamblea_id', '00000000-0000-4000-8000-000000000101') // la asamblea de ejemplo (puede haber otras de prueba)
    .order('orden')
  comprobar('Ve los 4 puntos del orden del día de ejemplo', puntos.data?.length === 4)
  comprobar(
    'El punto de estatutos es de mayoría cualificada',
    puntos.data?.find((p) => p.orden === 3)?.tipo_mayoria === 'cualificada',
  )
  comprobar(
    'Los puntos de ejemplo son secretos por defecto',
    Boolean(puntos.data?.every((punto) => punto.votacion_secreta)),
  )

  const intrusion = await anonimo.from('socios').insert({
    asociacion_id: '00000000-0000-4000-8000-000000000001', numero_socio: '999', nombre: 'Intruso', apellidos: 'Prueba',
  })
  comprobar('Sin sesión no se puede añadir un socio', Boolean(intrusion.error))

  const demo = await secretaria.from('asociaciones').select('es_demo').maybeSingle()
  comprobar('La asociación de ejemplo está marcada como demostración', demo.data?.es_demo === true)

  const sinPermisoReinicio = await anonimo.rpc('reiniciar_demo')
  comprobar('Sin sesión no se puede reiniciar la demostración', Boolean(sinPermisoReinicio.error))
  const sinPermisoExportar = await anonimo.rpc('exportar_datos_socio', { p_socio: '00000000-0000-4000-8000-000000000001' })
  comprobar('Sin sesión no se pueden exportar datos de socios', Boolean(sinPermisoExportar.error))

  // Logos: la secretaría sube y reemplaza (upsert) en su carpeta; nadie lista carpetas ajenas.
  const ID_DEMO = '00000000-0000-4000-8000-000000000001'
  const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')
  const rutaPrueba = `${ID_DEMO}/comprobacion.png`
  const subida = await secretaria.storage.from('logos').upload(rutaPrueba, pixel, { contentType: 'image/png', upsert: true })
  comprobar('La secretaría sube y reemplaza el logo de su asociación', !subida.error, subida.error?.message)
  const borrado = await secretaria.storage.from('logos').remove([rutaPrueba])
  comprobar('La secretaría borra archivos de su carpeta de logos', borrado.data?.length === 1, borrado.error?.message)
  const ajena = await secretaria.storage.from('logos').upload('00000000-0000-4000-8000-0000000000ff/intruso.png', pixel, { contentType: 'image/png' })
  comprobar('No puede subir logos en la carpeta de otra asociación', Boolean(ajena.error))
  const listadoAnonimo = await anonimo.storage.from('logos').list(ID_DEMO)
  comprobar('Sin sesión no se pueden listar los logos', (listadoAnonimo.data?.length ?? 0) === 0)

  // Hito 18 · Modo ensayo: solo la secretaría de una asociación de demostración.
  const asambleaInventada = '00000000-0000-4000-8000-0000000000aa'
  const ensayoSinSesion = await anonimo.rpc('simular_llegada', { p_asamblea: asambleaInventada })
  comprobar('Sin sesión no se puede simular nada', Boolean(ensayoSinSesion.error) || ensayoSinSesion.data?.ok === false)
  const ensayoAjeno = await secretaria.rpc('simular_llegada', { p_asamblea: asambleaInventada })
  comprobar('No se simula en una asamblea que no es de tu asociación de demostración', ensayoAjeno.data?.ok === false, JSON.stringify(ensayoAjeno.data ?? ensayoAjeno.error?.message))
  const socioMovil = createClient(url, clavePublicable, opciones)
  const anonimaMovil = await socioMovil.auth.signInAnonymously()
  if (!anonimaMovil.error) {
    const ensayoSocio = await socioMovil.rpc('simular_voto', { p_punto: asambleaInventada })
    comprobar('Un móvil de socio no puede simular votos', Boolean(ensayoSocio.error) || ensayoSocio.data?.ok === false)
    // Turno de palabra: nadie escribe directamente en la tabla, y solo la secretaría da la palabra.
    const turnoDirecto = await socioMovil.from('turnos_palabra').insert({ asamblea_id: asambleaInventada, participante_id: asambleaInventada })
    comprobar('Nadie puede escribir turnos de palabra directamente', Boolean(turnoDirecto.error))
    const darPalabra = await socioMovil.rpc('dar_palabra', { p_turno: asambleaInventada })
    comprobar('Un móvil de socio no puede dar la palabra', Boolean(darPalabra.error) || darPalabra.data?.ok === false)
    const turnosAjenos = await socioMovil.from('turnos_palabra').select('id')
    comprobar('Un móvil sin registro no ve turnos de nadie', (turnosAjenos.data?.length ?? 0) === 0)
    const pedirFalso = await socioMovil.rpc('pedir_palabra', { p_token: 'token-inventado' })
    comprobar('No se puede pedir la palabra con un enlace falso', pedirFalso.data?.ok === false || Boolean(pedirFalso.error))
    // Delegar desde el móvil: sin enlace válido no se identifica, no busca y no delega; nunca escribe en la tabla.
    const identificarFalso = await socioMovil.rpc('identificar_para_delegar', { p_token: 'token-inventado', p_codigo: 'ABC234' })
    comprobar('No se identifica para delegar con un enlace falso', identificarFalso.data?.ok === false, JSON.stringify(identificarFalso.data ?? identificarFalso.error?.message))
    const buscarFalso = await socioMovil.rpc('buscar_representante', { p_token: 'token-inventado', p_texto: 'ana' })
    comprobar('No se buscan socios con un enlace falso', buscarFalso.data?.ok === false && !buscarFalso.data?.resultados)
    const delegarFalso = await socioMovil.rpc('delegar_mi_voto', { p_token: 'token-inventado', p_representante: asambleaInventada })
    comprobar('No se delega con un enlace falso', delegarFalso.data?.ok === false)
    const delegacionDirecta = await socioMovil.from('delegaciones').insert({ asamblea_id: asambleaInventada, representado_id: asambleaInventada, representante_id: ID_DEMO })
    comprobar('Un móvil no puede escribir delegaciones directamente', Boolean(delegacionDirecta.error))
    const codigoInterno = await socioMovil.rpc('comprobar_codigo_socio', { p_asamblea: asambleaInventada, p_uid: asambleaInventada, p_codigo: 'ABC234' })
    comprobar('La comprobación interna de códigos no se puede llamar desde fuera', Boolean(codigoInterno.error))
    const asambleaDemo = await secretaria.from('asambleas').select('token_qr').eq('id', '00000000-0000-4000-8000-000000000101').maybeSingle()
    if (asambleaDemo.data?.token_qr) {
      const sinIdentificar = await socioMovil.rpc('buscar_representante', { p_token: asambleaDemo.data.token_qr, p_texto: 'ana' })
      comprobar('Sin identificarse con un código no se puede buscar en el censo', sinIdentificar.data?.ok === false && sinIdentificar.data?.error === 'sin_identificar', JSON.stringify(sinIdentificar.data))
      const info = await anonimo.rpc('info_asamblea_por_token', { p_token: asambleaDemo.data.token_qr }).maybeSingle()
      comprobar('La demostración permite delegar desde el móvil', info.data?.delegacion_movil === true, info.error?.message)
    }
    await socioMovil.auth.signOut()
  }
  const buscarSinSesion = await anonimo.rpc('buscar_representante', { p_token: 'token-inventado', p_texto: 'ana' })
  comprobar('Sin sesión no se puede buscar representante', Boolean(buscarSinSesion.error))
  const origen = await secretaria.from('delegaciones').select('origen').limit(1)
  comprobar('Las delegaciones guardan si vienen del móvil o del papel', !origen.error, origen.error?.message)
  const registro = await secretaria.from('asambleas').select('registro_abierto_en').limit(1)
  comprobar('Convocar y abrir el registro son pasos distintos (registro_abierto_en)', !registro.error, registro.error?.message)
  const turnosSinSesion = await anonimo.from('turnos_palabra').select('id')
  comprobar('Sin sesión no se leen los turnos de palabra', Boolean(turnosSinSesion.error) || (turnosSinSesion.data?.length ?? 0) === 0)

  // Hito 18 · Acta con QR: misma huella en la base de datos y en el navegador; la verificación pública no da el texto.
  const textoPrueba = 'Acta de prueba\r\nLínea con espacios   \n\n'
  const normalizado = textoPrueba.replace(/\r\n?/g, '\n').replace(/[ \t]+(?=\n|$)/g, '').replace(/\n+$/, '')
  const huellaLocal = createHash('sha256').update(normalizado, 'utf8').digest('hex')
  const huellaBD = await secretaria.rpc('huella_acta', { p_texto: textoPrueba })
  comprobar('La huella SHA-256 del acta es igual en la base de datos y en el navegador', huellaBD.data === huellaLocal, huellaBD.error?.message)
  const codigoFalso = await anonimo.rpc('verificar_acta', { p_codigo: 'ZZZZZZZZZZ' })
  comprobar('Verificar un código inexistente dice que no existe', codigoFalso.data?.ok === false, JSON.stringify(codigoFalso.data ?? codigoFalso.error?.message))
  const definitiva = await secretaria.from('actas').select('codigo_verificacion').eq('estado', 'definitiva').not('codigo_verificacion', 'is', null).limit(1).maybeSingle()
  if (definitiva.data?.codigo_verificacion) {
    const verificada = await anonimo.rpc('verificar_acta', { p_codigo: definitiva.data.codigo_verificacion })
    const claves = Object.keys(verificada.data ?? {})
    comprobar('Cualquiera verifica un acta definitiva con su código', verificada.data?.ok === true)
    comprobar(
      'La verificación pública no devuelve el texto del acta',
      !claves.some((c) => ['contenido', 'texto', 'socios', 'participantes'].includes(c)),
      claves.join(', '),
    )
  }
  const actasSinSesion = await anonimo.from('actas').select('id')
  comprobar('Sin sesión no se leen las actas', Boolean(actasSinSesion.error) || (actasSinSesion.data?.length ?? 0) === 0)
}

console.log(fallos === 0 ? '\nTodo correcto.' : `\n${fallos} comprobación(es) fallida(s).`)
process.exit(fallos === 0 ? 0 : 1)
