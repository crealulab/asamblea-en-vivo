import { describe, expect, it } from 'vitest'

import {
  eleccionComun,
  mensajeVotacion,
  puntoAbierto,
  resultadoDe,
  textoParticipacion,
  ultimoCerrado,
  votosParaEnviar,
  type PuntoVotacion,
  type Votante,
} from './votacion'

const punto = (orden: number, estado: PuntoVotacion['estado'], cerrado_en: string | null = null): PuntoVotacion => ({
  id: `p${orden}`,
  orden,
  titulo: `Punto ${orden}`,
  requiere_votacion: true,
  tipo_mayoria: 'simple',
  votacion_secreta: true,
  estado,
  votos_emitidos: 0,
  votos_si: null,
  votos_no: null,
  votos_abstencion: null,
  base_presentes_representados: null,
  aprobado: null,
  cerrado_en,
})

// Ana vota por ella y por dos representados; Elena ya votó.
const votantes: Votante[] = [
  { participante: 'ana', nombre: 'Ana', yo: true, ha_votado: false },
  { participante: 'elena', nombre: 'Elena', yo: false, ha_votado: true },
  { participante: 'fermin', nombre: 'Fermín', yo: false, ha_votado: false },
]

describe('voto del representante', () => {
  it('el voto común se aplica a todos los que faltan por votar', () => {
    expect(eleccionComun(votantes, 'si')).toEqual({ ana: 'si', fermin: 'si' })
  })
  it('se puede votar distinto por cada uno, y nunca se reenvía un voto ya emitido', () => {
    expect(votosParaEnviar(votantes, { ana: 'no', elena: 'si', fermin: 'abstencion' })).toEqual([
      { participante: 'ana', opcion: 'no' },
      { participante: 'fermin', opcion: 'abstencion' },
    ])
  })
  it('los que no tienen opción elegida no se envían', () => {
    expect(votosParaEnviar(votantes, { ana: 'si' })).toEqual([{ participante: 'ana', opcion: 'si' }])
  })
})

describe('puntos de la sala', () => {
  it('encuentra el punto abierto y el último cerrado por hora de cierre', () => {
    const puntos = [punto(1, 'cerrado', '2026-12-17T10:00:00Z'), punto(2, 'votando'), punto(3, 'cerrado', '2026-12-17T09:00:00Z')]
    expect(puntoAbierto(puntos)?.orden).toBe(2)
    expect(ultimoCerrado(puntos)?.orden).toBe(1)
  })
  it('sin resultado guardado no hay resultado', () => {
    expect(resultadoDe(punto(1, 'votando'))).toBeNull()
  })
  it('explica el resultado guardado con el motor de reglas', () => {
    const r = resultadoDe({ votos_si: 3, votos_no: 0, votos_abstencion: 0, base_presentes_representados: 5, tipo_mayoria: 'cualificada' })
    expect(r?.aprobado).toBe(true)
    expect(r?.votosNecesarios).toBe(3)
    const empate = resultadoDe({ votos_si: 2, votos_no: 2, votos_abstencion: 0, base_presentes_representados: 5, tipo_mayoria: 'simple' })
    expect(empate?.explicacion).toBe('Rechazado: empate a 2 entre votos a favor y en contra.')
  })
})

describe('textos', () => {
  it('participación sin pasar nunca del 100 %', () => {
    expect(textoParticipacion(3, 5)).toBe('Han votado 3 de 5')
    expect(textoParticipacion(6, 5)).toBe('Han votado 6 de 6')
  })
  it('traduce los errores de la base de datos', () => {
    expect(mensajeVotacion('ya_votado')).toBe('Ya hay un voto registrado: no se puede votar dos veces.')
    expect(mensajeVotacion('sin_derecho_voto')).toMatch(/no tienes derecho a voto/)
    expect(mensajeVotacion('raro')).toBe('No se ha podido completar. Inténtalo otra vez.')
  })
})
