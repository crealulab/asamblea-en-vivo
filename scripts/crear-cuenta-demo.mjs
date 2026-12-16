// Crea (o actualiza) la cuenta de prueba de la secretaría y la asocia a la asociación de ejemplo.
// Uso: npm run crear-cuenta-demo   (lee .env; necesita SUPABASE_SECRET_KEY)
//
// Se hace con un script y no con SQL porque las cuentas de usuario viven en el sistema de
// autenticación de Supabase, que se gestiona con su API de administración.
import { createClient } from '@supabase/supabase-js'

import { ASOCIACION_DEMO_ID, SECRETARIA_DEMO } from './datos-demo.mjs'

const url = process.env.VITE_SUPABASE_URL
const claveSecreta = process.env.SUPABASE_SECRET_KEY
if (!url || !claveSecreta) {
  console.error('Faltan VITE_SUPABASE_URL o SUPABASE_SECRET_KEY en .env')
  process.exit(1)
}

const admin = createClient(url, claveSecreta, { auth: { persistSession: false, autoRefreshToken: false } })

// 1. Buscar si la cuenta ya existe.
const { data: lista, error: errorLista } = await admin.auth.admin.listUsers({ perPage: 1000 })
if (errorLista) throw errorLista
let usuario = lista.users.find((u) => u.email === SECRETARIA_DEMO.email)

// 2. Crearla o dejarle la contraseña de prueba.
if (usuario) {
  const { error } = await admin.auth.admin.updateUserById(usuario.id, { password: SECRETARIA_DEMO.password })
  if (error) throw error
  console.log('La cuenta de prueba ya existía: contraseña restablecida.')
} else {
  const { data, error } = await admin.auth.admin.createUser({
    email: SECRETARIA_DEMO.email,
    password: SECRETARIA_DEMO.password,
    email_confirm: true,
  })
  if (error) throw error
  usuario = data.user
  console.log('Cuenta de prueba creada.')
}

// 3. Darle el rol de secretaría de la asociación de ejemplo.
const { error: errorPerfil } = await admin
  .from('perfiles_secretaria')
  .upsert({ user_id: usuario.id, asociacion_id: ASOCIACION_DEMO_ID, nombre: SECRETARIA_DEMO.nombre })
if (errorPerfil) throw errorPerfil

console.log(`Listo: ${SECRETARIA_DEMO.email} es secretaría de la asociación de ejemplo.`)
