import { calcularQuorum, type Convocatoria, type ReglasAsociacion, type ResultadoQuorum } from '../reglas'
import type { Asistente, Delegacion } from './asistencia'

export interface QuorumSala extends ResultadoQuorum {
  censoConDerecho: number
  presentes: number
  representados: number
  convocatoria: Convocatoria
}

/**
 * Cuenta, a partir de la lista de la sala, lo que pide el motor de reglas:
 * - censo: participantes con derecho a voto;
 * - presentes: con derecho a voto y registrados en la sala;
 * - representados: con derecho a voto, ausentes, y que han delegado en alguien presente.
 * Es el mismo cálculo que hace la función quorum_asamblea de la base de datos.
 */
export function quorumDeLaSala(
  asistentes: Asistente[],
  delegaciones: Delegacion[],
  convocatoria: Convocatoria,
  reglas: ReglasAsociacion,
): QuorumSala {
  const porId = new Map(asistentes.map((a) => [a.id, a]))
  const censoConDerecho = asistentes.filter((a) => a.derecho_voto).length
  const presentes = asistentes.filter((a) => a.derecho_voto && a.presente).length
  const representados = delegaciones.filter((d) => {
    const representado = porId.get(d.representado_id)
    const representante = porId.get(d.representante_id)
    return representado?.derecho_voto && !representado.presente && representante?.presente
  }).length
  return {
    ...calcularQuorum({ censoConDerecho, presentes, representados, convocatoria, reglas }),
    censoConDerecho,
    presentes,
    representados,
    convocatoria,
  }
}

/** «2027-03-20» + «18:00:00» → fecha y hora locales del navegador. */
export function fechaHora(fecha: string, hora: string): Date {
  const [a, m, d] = fecha.split('-').map(Number)
  const [h, min] = hora.split(':').map(Number)
  return new Date(a, m - 1, d, h, min)
}

/**
 * Hora a partir de la cual se puede pasar a segunda convocatoria:
 * la que pone la convocatoria, pero nunca antes del margen mínimo de la asociación.
 */
export function horaSegundaEfectiva(fecha: string, horaPrimera: string, horaSegunda: string, reglas: ReglasAsociacion): Date {
  const segunda = fechaHora(fecha, horaSegunda)
  const minima = new Date(fechaHora(fecha, horaPrimera).getTime() + reglas.minutosEntreConvocatorias * 60_000)
  return segunda > minima ? segunda : minima
}

/** Texto corto del estado del quórum, para la secretaría y para la pantalla grande. */
export function textoQuorum(q: QuorumSala): string {
  const nombre = q.convocatoria === 'primera' ? 'primera' : 'segunda'
  if (q.alcanzado) return `Hay quórum en ${nombre} convocatoria`
  return `Faltan ${q.faltan} para el quórum en ${nombre} convocatoria`
}
