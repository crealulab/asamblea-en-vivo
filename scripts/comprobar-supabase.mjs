// Comprueba que la base de datos está bien montada y que las reglas de seguridad funcionan.
// Uso: npm run comprobar-supabase   (lee .env; solo usa la clave publicable, como el navegador)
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

  const puntos = await secretaria.from('puntos_orden').select('orden, tipo_mayoria, votacion_secreta').order('orden')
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
}

console.log(fallos === 0 ? '\nTodo correcto.' : `\n${fallos} comprobación(es) fallida(s).`)
process.exit(fallos === 0 ? 0 : 1)
