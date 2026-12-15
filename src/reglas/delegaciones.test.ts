import { describe, expect, it } from 'vitest'

import { motivoRechazoDelegacion, type DatosDelegacion } from './delegaciones'
import { REGLAS_LO_1_2002 } from './tipos'

function datos(cambios: Partial<{ [K in keyof DatosDelegacion]: Partial<DatosDelegacion[K]> }> = {}): DatosDelegacion {
  return {
    representante: { presente: true, derechoVoto: true, representaYa: 0, haDelegado: false, ...cambios.representante },
    representado: { presente: false, derechoVoto: true, haDelegado: false, ...cambios.representado },
    mismaPersona: (cambios.mismaPersona as boolean | undefined) ?? false,
    reglas: { ...REGLAS_LO_1_2002, ...cambios.reglas },
  }
}

describe('motivoRechazoDelegacion', () => {
  it('acepta una delegación normal', () => {
    expect(motivoRechazoDelegacion(datos())).toBeNull()
  })

  it('acepta hasta el límite y rechaza la siguiente', () => {
    expect(motivoRechazoDelegacion(datos({ representante: { representaYa: 1 } }))).toBeNull()
    expect(motivoRechazoDelegacion(datos({ representante: { representaYa: 2 } }))).toContain('límite de 2')
  })

  it('respeta un límite distinto configurado por la asociación', () => {
    expect(motivoRechazoDelegacion(datos({ representante: { representaYa: 2 }, reglas: { maxDelegaciones: 3 } }))).toBeNull()
  })

  it('rechaza los casos que no tienen sentido legal', () => {
    expect(motivoRechazoDelegacion(datos({ mismaPersona: true }))).not.toBeNull()
    expect(motivoRechazoDelegacion(datos({ representado: { derechoVoto: false } }))).not.toBeNull()
    expect(motivoRechazoDelegacion(datos({ representado: { presente: true } }))).not.toBeNull()
    expect(motivoRechazoDelegacion(datos({ representado: { haDelegado: true } }))).not.toBeNull()
    expect(motivoRechazoDelegacion(datos({ representante: { presente: false } }))).not.toBeNull()
    expect(motivoRechazoDelegacion(datos({ representante: { derechoVoto: false } }))).not.toBeNull()
    expect(motivoRechazoDelegacion(datos({ representante: { haDelegado: true } }))).not.toBeNull()
  })
})
