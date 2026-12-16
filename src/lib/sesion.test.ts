import { describe, expect, it } from 'vitest'

import { mensajeErrorEntrada } from './sesion'

describe('mensajeErrorEntrada', () => {
  it('traduce credenciales incorrectas sin decir cuál de las dos falla', () => {
    expect(mensajeErrorEntrada('Invalid login credentials')).toBe('El email o la contraseña no son correctos.')
  })
  it('explica los fallos de red', () => {
    expect(mensajeErrorEntrada('Failed to fetch')).toContain('conexión')
  })
  it('da un mensaje genérico para lo desconocido', () => {
    expect(mensajeErrorEntrada('algo raro')).toBe('No se ha podido iniciar sesión. Inténtalo de nuevo.')
  })
})
