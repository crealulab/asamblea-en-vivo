import { describe, expect, it } from 'vitest'

import { obtenerTema, TEMAS_MARCA, validarArchivoLogo } from './marca'

describe('temas de marca', () => {
  it('conserva CreaLu como fallback', () => {
    expect(obtenerTema(null).id).toBe('crealu')
    expect(obtenerTema('desconocido').id).toBe('crealu')
  })

  it('define los cinco temas predefinidos', () => {
    expect(TEMAS_MARCA.map((tema) => tema.id)).toEqual(['crealu', 'bosque', 'oceano', 'uva', 'coral'])
  })
})

describe('validación de logos', () => {
  it('acepta PNG, JPG y WebP de hasta 2 MB', () => {
    expect(validarArchivoLogo('logo.png', 1024, 'image/png')).toBeNull()
    expect(validarArchivoLogo('logo.JPG', 2 * 1024 * 1024, 'image/jpeg')).toBeNull()
    expect(validarArchivoLogo('marca.webp', 5000, 'image/webp')).toBeNull()
  })

  it('rechaza SVG, formatos no permitidos y exceso de tamaño', () => {
    expect(validarArchivoLogo('logo.svg', 100, 'image/svg+xml')).toContain('No se permiten archivos SVG')
    expect(validarArchivoLogo('logo.gif', 100, 'image/gif')).toContain('no está permitido')
    expect(validarArchivoLogo('logo.png', 2 * 1024 * 1024 + 1, 'image/png')).toContain('2 MB')
  })
})
