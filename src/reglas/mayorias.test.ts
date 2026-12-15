import { describe, expect, it } from 'vitest'

import { mayoriaSugerida, resolverVotacion } from './mayorias'

describe('mayoriaSugerida', () => {
  it('propone mayoría cualificada para las cuatro materias de la LO 1/2002', () => {
    expect(mayoriaSugerida('estatutos')).toBe('cualificada')
    expect(mayoriaSugerida('disolucion')).toBe('cualificada')
    expect(mayoriaSugerida('bienes')).toBe('cualificada')
    expect(mayoriaSugerida('remuneracion')).toBe('cualificada')
  })

  it('propone mayoría simple para lo demás', () => {
    expect(mayoriaSugerida('ordinaria')).toBe('simple')
  })
})

describe('resolverVotacion con mayoría simple', () => {
  it('aprueba con más votos a favor que en contra', () => {
    const r = resolverVotacion({ si: 8, no: 5, abstencion: 3, presentesYRepresentados: 16, tipo: 'simple' })
    expect(r.aprobado).toBe(true)
    expect(r.votosNecesarios).toBe(6)
  })

  it('las abstenciones no cuentan: 3 a 2 con 10 abstenciones se aprueba', () => {
    const r = resolverVotacion({ si: 3, no: 2, abstencion: 10, presentesYRepresentados: 15, tipo: 'simple' })
    expect(r.aprobado).toBe(true)
  })

  it('el empate rechaza', () => {
    const r = resolverVotacion({ si: 5, no: 5, abstencion: 0, presentesYRepresentados: 10, tipo: 'simple' })
    expect(r.aprobado).toBe(false)
    expect(r.explicacion).toContain('empate')
  })

  it('cuenta quién no ha votado', () => {
    const r = resolverVotacion({ si: 5, no: 2, abstencion: 1, presentesYRepresentados: 12, tipo: 'simple' })
    expect(r.sinVotar).toBe(4)
  })
})

describe('resolverVotacion con mayoría cualificada', () => {
  it('exactamente la mitad NO basta: 10 de 20 se rechaza', () => {
    const r = resolverVotacion({ si: 10, no: 2, abstencion: 8, presentesYRepresentados: 20, tipo: 'cualificada' })
    expect(r.aprobado).toBe(false)
    expect(r.votosNecesarios).toBe(11)
  })

  it('11 de 20 se aprueba', () => {
    const r = resolverVotacion({ si: 11, no: 9, abstencion: 0, presentesYRepresentados: 20, tipo: 'cualificada' })
    expect(r.aprobado).toBe(true)
  })

  it('con número impar: 11 de 21 se aprueba y 10 no', () => {
    expect(resolverVotacion({ si: 11, no: 0, abstencion: 0, presentesYRepresentados: 21, tipo: 'cualificada' }).aprobado).toBe(true)
    expect(resolverVotacion({ si: 10, no: 0, abstencion: 0, presentesYRepresentados: 21, tipo: 'cualificada' }).aprobado).toBe(false)
  })

  it('quien no vota cuenta en contra en la práctica: 9 a 1 con 20 presentes se rechaza', () => {
    const r = resolverVotacion({ si: 9, no: 1, abstencion: 0, presentesYRepresentados: 20, tipo: 'cualificada' })
    expect(r.aprobado).toBe(false)
    expect(r.sinVotar).toBe(10)
  })
})

describe('resolverVotacion rechaza datos imposibles', () => {
  it('más votos que presentes y representados', () => {
    expect(() => resolverVotacion({ si: 5, no: 5, abstencion: 1, presentesYRepresentados: 10, tipo: 'simple' })).toThrow(RangeError)
  })

  it('votos negativos', () => {
    expect(() => resolverVotacion({ si: -1, no: 0, abstencion: 0, presentesYRepresentados: 10, tipo: 'simple' })).toThrow(RangeError)
  })
})
