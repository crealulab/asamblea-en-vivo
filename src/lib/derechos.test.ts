import { describe, expect, it } from 'vitest'

import { estaAnonimizado, mensajeDerechos, nombreArchivoExportacion } from './derechos'

describe('nombreArchivoExportacion', () => {
  it('usa el número de socio y la fecha, nunca el nombre', () => {
    expect(nombreArchivoExportacion('007', new Date('2026-12-18T10:00:00Z'))).toBe('datos-socio-007-2026-12-18.json')
  })
  it('quita caracteres raros del número', () => {
    expect(nombreArchivoExportacion('../A 1', new Date('2026-12-18T10:00:00Z'))).toBe('datos-socio-A1-2026-12-18.json')
  })
})

describe('derechos', () => {
  it('reconoce a un socio anonimizado', () => {
    expect(estaAnonimizado('Socio anonimizado')).toBe(true)
    expect(estaAnonimizado('Ana')).toBe(false)
  })
  it('explica cada error en español', () => {
    expect(mensajeDerechos('asamblea_en_curso')).toContain('asamblea en curso')
    expect(mensajeDerechos('sin_permiso')).toContain('permiso')
    expect(mensajeDerechos(undefined)).toContain('otra vez')
  })
})
