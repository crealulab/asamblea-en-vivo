import { createClient } from '@supabase/supabase-js'

/**
 * Cliente de Supabase para el navegador.
 * Usa la clave publicable: es pública por diseño y la seguridad la ponen las reglas RLS de la base de datos.
 * Los valores salen de .env (Vite solo expone al navegador las variables que empiezan por VITE_).
 */
const url = import.meta.env.VITE_SUPABASE_URL
const clavePublicable = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabaseConfigurado = Boolean(url && clavePublicable)

if (!supabaseConfigurado) {
  console.warn('Falta configurar Supabase: copia .env.example como .env y rellena la URL y la clave publicable.')
}

export const supabase = createClient(url ?? 'http://localhost', clavePublicable ?? 'sin-configurar')
