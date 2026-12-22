/** Delegar el voto desde el móvil del socio: tipos y mensajes de las funciones de la base de datos. */

/** Delegación del propio socio, tal y como la devuelve mi_asistencia. */
export interface MiDelegacion {
  representante: string
  origen: 'papel' | 'movil'
  creada_en: string
  representante_presente: boolean
}

/** Socio que puede representar, tal y como lo devuelve buscar_representante. */
export interface Candidato {
  id: string
  nombre: string
  numero: string
}

export const MINIMO_BUSQUEDA = 3

/** Texto de la autorización que el socio acepta antes de delegar. */
export function textoAutorizacion(representante: string, asamblea: string, asociacion: string): string {
  return `Autorizo a ${representante} a representarme y votar en mi nombre en la «${asamblea}» de ${asociacion}.`
}

/** Si ya se puede buscar (mínimo 3 letras o números). */
export function busquedaValida(texto: string): boolean {
  return texto.trim().length >= MINIMO_BUSQUEDA
}

/** Mensaje claro para cada error de identificar_para_delegar, buscar_representante, delegar_mi_voto y anular_mi_delegacion. */
export function mensajeDelegacionMovil(error: string, max?: number): string {
  const mensajes: Record<string, string> = {
    delegacion_movil_desactivada: 'Esta asociación no permite delegar desde el móvil. Entrega tu autorización por escrito a la secretaría.',
    ya_presente: 'Este código ya consta como presente en la sala: si eres tú, vota desde el móvil con el que entraste.',
    sin_voto: 'Según el censo no tienes derecho a voto, así que no puedes delegarlo.',
    sin_identificar: 'Primero escribe el código de tu tarjeta.',
    texto_corto: `Escribe al menos ${MINIMO_BUSQUEDA} letras del nombre o el número de socio.`,
    demasiadas_busquedas: 'Has hecho muchas búsquedas seguidas. Espera unos minutos y vuelve a probar.',
    misma_persona: 'No puedes delegar en ti mismo.',
    representado_sin_voto: 'Según el censo no tienes derecho a voto, así que no puedes delegarlo.',
    representado_presente: 'Ya estás registrado en la sala: vota tú mismo.',
    ya_ha_delegado: 'Ya has delegado tu voto en esta asamblea.',
    representado_representa: 'Otros socios ya te han delegado su voto: no puedes delegar el tuyo.',
    representante_sin_voto: 'Esa persona no tiene derecho a voto: elige a otro socio.',
    representante_ha_delegado: 'Esa persona también ha delegado su voto: elige a otro socio.',
    limite:
      max === undefined
        ? 'Esa persona ya representa al máximo de socios que permiten los estatutos: elige a otro.'
        : `Esa persona ya representa a ${max} ${max === 1 ? 'socio' : 'socios'}, el máximo de los estatutos: elige a otro.`,
    votacion_abierta: 'Hay una votación abierta en la sala: espera a que se cierre y vuelve a probar.',
    estado_no_valido: 'Ya no se pueden registrar delegaciones en esta asamblea.',
    no_es_de_esta_asamblea: 'Esa persona no está en el censo de esta asamblea.',
    sin_delegacion: 'No tienes ninguna delegación que anular.',
    ya_empezada: 'La asamblea ya ha empezado: para anularla, ve a la sala (al registrarte, tu delegación se anula sola) o habla con la secretaría.',
    enlace_no_valido: 'Este enlace no corresponde a ninguna asamblea.',
    registro_cerrado: 'Esta asamblea no admite delegaciones ahora mismo.',
  }
  return mensajes[error] ?? 'No se ha podido completar. Revisa la conexión y vuelve a probar.'
}
