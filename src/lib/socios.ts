import type { SocioCsv } from './censo'

/** Socio del censo permanente de la asociación (tabla «socios»). */
export interface SocioGuardado {
  id: string
  numero_socio: string
  nombre: string
  apellidos: string
  email: string | null
  derecho_voto: boolean
  activo: boolean
}

export interface CambioSocio {
  numero_socio: string
  nombre: string
  /** Qué cambia, en palabras: «email», «apellidos», «derecho a voto», «vuelve de baja»… */
  campos: string[]
  nuevo: SocioCsv
}

/** Lo que pasaría al importar un CSV sobre el censo guardado (antes de aplicar nada). */
export interface VistaPreviaImportacion {
  altas: SocioCsv[]
  cambios: CambioSocio[]
  sinCambios: number
  /** Socios activos que no aparecen en el CSV: solo se dan de baja si la secretaría lo marca. */
  noEstan: SocioGuardado[]
}

/**
 * Compara el CSV con el censo guardado, por número de socio. No sustituye: añade, actualiza
 * y señala quién falta (la baja de esos se decide aparte).
 */
export function compararConCenso(csv: SocioCsv[], guardados: SocioGuardado[]): VistaPreviaImportacion {
  const porNumero = new Map(guardados.map((s) => [s.numero_socio, s]))
  const enCsv = new Set(csv.map((s) => s.numero_socio))
  const altas: SocioCsv[] = []
  const cambios: CambioSocio[] = []
  let sinCambios = 0

  for (const nuevo of csv) {
    const actual = porNumero.get(nuevo.numero_socio)
    if (!actual) {
      altas.push(nuevo)
      continue
    }
    const campos: string[] = []
    if (actual.nombre !== nuevo.nombre) campos.push('nombre')
    if (actual.apellidos !== nuevo.apellidos) campos.push('apellidos')
    if ((actual.email ?? null) !== (nuevo.email ?? null)) campos.push('email')
    if (actual.derecho_voto !== nuevo.derecho_voto) campos.push('derecho a voto')
    if (!actual.activo) campos.push('vuelve de baja')
    if (campos.length > 0) cambios.push({ numero_socio: nuevo.numero_socio, nombre: `${nuevo.nombre} ${nuevo.apellidos}`, campos, nuevo })
    else sinCambios++
  }

  const noEstan = guardados.filter((s) => s.activo && !enCsv.has(s.numero_socio))
  return { altas, cambios, sinCambios, noEstan }
}

/** Resumen en una frase para la vista previa. */
export function resumenImportacion(v: VistaPreviaImportacion): string {
  const partes = [
    `${v.altas.length} ${v.altas.length === 1 ? 'alta' : 'altas'}`,
    `${v.cambios.length} ${v.cambios.length === 1 ? 'cambio' : 'cambios'}`,
    `${v.sinCambios} sin cambios`,
  ]
  if (v.noEstan.length > 0) partes.push(`${v.noEstan.length} ${v.noEstan.length === 1 ? 'socio activo no está' : 'socios activos no están'} en el archivo`)
  return partes.join(' · ')
}

/** Comprueba un socio escrito a mano (alta o edición). Devuelve el error o null. */
export function problemaSocio(s: { numero_socio: string; nombre: string; apellidos: string; email: string }, numerosUsados: string[]): string | null {
  const numero = s.numero_socio.trim()
  if (!numero) return 'Falta el número de socio.'
  if (numero.length > 20) return 'El número de socio es demasiado largo (máximo 20).'
  if (numerosUsados.includes(numero)) return `Ya hay un socio con el número ${numero}.`
  if (!s.nombre.trim()) return 'Falta el nombre.'
  if (!s.apellidos.trim()) return 'Faltan los apellidos.'
  const email = s.email.trim()
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'El email no tiene un formato válido.'
  return null
}

/** Ordena por número de socio como lo haría una persona: «2» antes que «10». */
export function ordenarPorNumero<T extends { numero_socio: string }>(socios: T[]): T[] {
  return [...socios].sort((a, b) => a.numero_socio.localeCompare(b.numero_socio, 'es', { numeric: true }))
}
