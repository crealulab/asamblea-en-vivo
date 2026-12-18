import { describe, expect, it } from 'vitest'

import { aplicarRedaccionIA, deliberacionesPendientes } from './ia'

const PENDIENTE = '*Deliberaciones:* [Completa aquí un resumen de lo que se trató en este punto.]'

const borrador = [
  '## Datos de la sesión',
  '',
  '- **Lugar:** Local social (ficticio)',
  '- **Presidencia:** [Completa aquí quién preside]',
  '- **Secretaría:** [Completa aquí quién levanta el acta]',
  '',
  '## Deliberaciones y acuerdos',
  '',
  '### 1. Aprobación de cuentas',
  '',
  PENDIENTE,
  '',
  '**Votación** (secreta, mayoría simple): 3 votos a favor.',
  '',
  '### 2. Cuota anual',
  '',
  '*Deliberaciones:* Escrito a mano por la secretaría.',
  '',
  '### 3. Ruegos y preguntas',
  '',
  PENDIENTE,
  '',
  'Punto sin votación.',
].join('\n')

describe('deliberacionesPendientes', () => {
  it('solo cuenta las deliberaciones sin escribir, no la presidencia ni la secretaría', () => {
    expect(deliberacionesPendientes(borrador)).toEqual([
      { numero: 1, titulo: 'Aprobación de cuentas' },
      { numero: 3, titulo: 'Ruegos y preguntas' },
    ])
  })
})

describe('aplicarRedaccionIA', () => {
  const resultado = aplicarRedaccionIA(borrador, [
    { numero: 1, texto: 'Se explicó el presupuesto.' },
    { numero: 3, texto: 'No hubo ruegos.' },
  ])

  it('deja intactas las marcas de presidencia y secretaría', () => {
    expect(resultado).toContain('- **Presidencia:** [Completa aquí quién preside]')
    expect(resultado).toContain('- **Secretaría:** [Completa aquí quién levanta el acta]')
  })
  it('pone cada texto en su punto, también en los puntos sin votación', () => {
    expect(resultado).toContain('### 1. Aprobación de cuentas\n\n*Deliberaciones:* Se explicó el presupuesto.')
    expect(resultado).toContain('### 3. Ruegos y preguntas\n\n*Deliberaciones:* No hubo ruegos.\n\nPunto sin votación.')
  })
  it('respeta la deliberación escrita a mano', () => {
    expect(resultado).toContain('*Deliberaciones:* Escrito a mano por la secretaría.')
  })
  it('no toca un punto si la IA no trae texto para él', () => {
    const parcial = aplicarRedaccionIA(borrador, [{ numero: 3, texto: 'No hubo ruegos.' }])
    expect(parcial).toContain(`### 1. Aprobación de cuentas\n\n${PENDIENTE}`)
  })
  it('un texto para un punto ya escrito a mano no lo sobrescribe', () => {
    expect(aplicarRedaccionIA(borrador, [{ numero: 2, texto: 'Otro' }])).toBe(borrador)
  })
})
