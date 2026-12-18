import { describe, expect, it } from 'vitest'

import { resumirAsistencia, type Asistente } from './asistencia'

const persona = (derecho_voto: boolean, presente: boolean): Asistente => ({
  id: crypto.randomUUID(),
  derecho_voto,
  presente,
  llegada_en: null,
  auth_uid: null,
  simulado: false,
  socios: null,
})

describe('resumirAsistencia', () => {
  it('cuenta presentes con y sin voto', () => {
    expect(resumirAsistencia([persona(true, true), persona(true, false), persona(false, true), persona(true, true)])).toEqual({
      total: 4,
      conVoto: 3,
      presentes: 3,
      presentesConVoto: 2,
    })
  })
  it('funciona con la lista vacía', () => {
    expect(resumirAsistencia([])).toEqual({ total: 0, conVoto: 0, presentes: 0, presentesConVoto: 0 })
  })
})
