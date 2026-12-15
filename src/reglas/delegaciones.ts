import type { ReglasAsociacion } from './tipos'

export interface DatosDelegacion {
  representante: { presente: boolean; derechoVoto: boolean; representaYa: number; haDelegado: boolean }
  representado: { presente: boolean; derechoVoto: boolean; haDelegado: boolean }
  mismaPersona: boolean
  reglas: ReglasAsociacion
}

/** Devuelve null si la delegación es válida, o el motivo por el que se rechaza. */
export function motivoRechazoDelegacion(datos: DatosDelegacion): string | null {
  const { representante, representado, mismaPersona, reglas } = datos
  if (mismaPersona) return 'Un socio no puede representarse a sí mismo.'
  if (!representado.derechoVoto) return 'El socio que delega no tiene derecho a voto.'
  if (representado.presente) return 'El socio que delega está presente: debe votar él mismo.'
  if (representado.haDelegado) return 'Ese socio ya ha delegado su voto en otra persona.'
  if (!representante.derechoVoto) return 'El representante no tiene derecho a voto.'
  if (!representante.presente) return 'El representante tiene que estar presente en la asamblea.'
  if (representante.haDelegado) return 'El representante ha delegado su propio voto.'
  if (representante.representaYa >= reglas.maxDelegaciones) {
    return `El representante ya alcanza el límite de ${reglas.maxDelegaciones} representados.`
  }
  return null
}
