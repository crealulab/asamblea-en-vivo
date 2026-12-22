import { motivoRechazoDelegacion, type ReglasAsociacion } from '../reglas'
import type { Asistente, Delegacion } from './asistencia'

/** Nombre para listas y desplegables: «003 · Carmen Ibarra Soler». */
export function nombreAsistente(a: Asistente | undefined): string {
  if (!a?.socios) return 'Socio desconocido'
  return `${a.socios.numero_socio} · ${a.socios.nombre} ${a.socios.apellidos}`
}

/** Cuántos socios representa ya cada participante. */
export function representadosPor(delegaciones: Delegacion[]): Map<string, number> {
  const cuenta = new Map<string, number>()
  for (const d of delegaciones) cuenta.set(d.representante_id, (cuenta.get(d.representante_id) ?? 0) + 1)
  return cuenta
}

/** Quién puede delegar ahora: con voto, ausente y sin delegación previa. */
export function puedenDelegar(asistentes: Asistente[], delegaciones: Delegacion[]): Asistente[] {
  const yaDelegaron = new Set(delegaciones.map((d) => d.representado_id))
  return asistentes.filter((a) => a.derecho_voto && !a.presente && !yaDelegaron.has(a.id))
}

/** Quién puede representar: con voto y presente (el límite se avisa aparte, para que se vea quién está lleno). */
export function puedenRepresentar(asistentes: Asistente[], delegaciones: Delegacion[]): Asistente[] {
  const yaDelegaron = new Set(delegaciones.map((d) => d.representado_id))
  return asistentes.filter((a) => a.derecho_voto && a.presente && !yaDelegaron.has(a.id))
}

/** Comprueba una delegación en la sala con el motor de reglas (la base de datos lo vuelve a comprobar). */
export function motivoEnSala(
  representadoId: string,
  representanteId: string,
  asistentes: Asistente[],
  delegaciones: Delegacion[],
  reglas: ReglasAsociacion,
): string | null {
  const porId = new Map(asistentes.map((a) => [a.id, a]))
  const representado = porId.get(representadoId)
  const representante = porId.get(representanteId)
  if (!representado || !representante) return 'Elige quién delega y quién le representa.'
  const yaDelegaron = new Set(delegaciones.map((d) => d.representado_id))
  return motivoRechazoDelegacion({
    representado: { presente: representado.presente, derechoVoto: representado.derecho_voto, haDelegado: yaDelegaron.has(representado.id) },
    representante: {
      presente: representante.presente,
      derechoVoto: representante.derecho_voto,
      haDelegado: yaDelegaron.has(representante.id),
      representaYa: representadosPor(delegaciones).get(representante.id) ?? 0,
    },
    mismaPersona: representadoId === representanteId,
    reglas,
  })
}

/** Mensajes para los errores de registrar_delegacion y anular_delegacion. */
export function mensajeDelegacion(error: string, max?: number): string {
  const mensajes: Record<string, string> = {
    misma_persona: 'Un socio no puede representarse a sí mismo.',
    representado_sin_voto: 'El socio que delega no tiene derecho a voto.',
    representado_presente: 'El socio que delega está presente: debe votar él mismo.',
    ya_ha_delegado: 'Ese socio ya ha delegado su voto en otra persona.',
    representante_sin_voto: 'El representante no tiene derecho a voto.',
    representante_ausente: 'El representante tiene que estar presente en la asamblea.',
    representante_ha_delegado: 'El representante ha delegado su propio voto.',
    representado_representa: 'Ese socio ya representa a otros: no puede delegar su voto.',
    limite:
      max === undefined
        ? 'El representante ya alcanza el límite de representados.'
        : `El representante ya alcanza el límite de ${max} representados.`,
    falta_autorizacion: 'Marca que has recibido la autorización por escrito del socio que delega.',
    estado_no_valido: 'Solo se pueden registrar delegaciones con la asamblea convocada o en curso.',
    no_es_de_esta_asamblea: 'Los dos socios tienen que ser de esta asamblea.',
    sin_permiso: 'Esta cuenta no puede gestionar esta asamblea.',
    votacion_abierta: 'Hay una votación abierta: cierra la votación antes de registrar o anular delegaciones.',
  }
  return mensajes[error] ?? 'No se ha podido guardar. Inténtalo otra vez.'
}
