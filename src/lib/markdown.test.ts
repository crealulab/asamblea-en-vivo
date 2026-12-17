import { describe, expect, it } from 'vitest'

import { leerBloques, leerTrozos } from './markdown'

describe('leerBloques', () => {
  it('reconoce títulos, listas y párrafos', () => {
    const md = '# Acta\n\n## Datos\n\n- Lugar: sede\n- Fecha: hoy\n\n1. Primero\n2. Segundo\n\nUna línea\ny su continuación.'
    expect(leerBloques(md)).toEqual([
      { tipo: 'titulo', nivel: 1, texto: 'Acta' },
      { tipo: 'titulo', nivel: 2, texto: 'Datos' },
      { tipo: 'lista', ordenada: false, elementos: ['Lugar: sede', 'Fecha: hoy'] },
      { tipo: 'lista', ordenada: true, elementos: ['Primero', 'Segundo'] },
      { tipo: 'parrafo', texto: 'Una línea y su continuación.' },
    ])
  })
  it('no interpreta HTML: el texto queda tal cual', () => {
    expect(leerBloques('<script>alert(1)</script>')).toEqual([{ tipo: 'parrafo', texto: '<script>alert(1)</script>' }])
  })
})

describe('leerTrozos', () => {
  it('separa negrita y cursiva', () => {
    expect(leerTrozos('**Acuerdo:** aprobado *por unanimidad*.')).toEqual([
      { texto: 'Acuerdo:', negrita: true },
      { texto: ' aprobado ' },
      { texto: 'por unanimidad', cursiva: true },
      { texto: '.' },
    ])
  })
})
