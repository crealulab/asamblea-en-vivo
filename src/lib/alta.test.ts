import { describe, expect, it } from 'vitest'

import {
  fuerzaContrasena,
  limpiarNombreAsociacion,
  mensajeCrearAsociacion,
  mensajeErrorRegistro,
  pasosPrimerosPasos,
  quedanPasos,
  validarAlta,
  validarContrasenaNueva,
  validarNombreAsociacion,
  type DatosPrimerosPasos,
} from './alta'

const bien = { nombre: 'Carmen', email: 'carmen@example.com', contrasena: 'Olivo-2026-largo', repetir: 'Olivo-2026-largo', acepta: true }

describe('validarAlta', () => {
  it('acepta un formulario correcto', () => {
    expect(validarAlta(bien)).toEqual({})
  })
  it('exige contraseña de 10 caracteres, que coincidan y aceptar las condiciones', () => {
    const e = validarAlta({ ...bien, contrasena: 'corta', repetir: 'otra', acepta: false })
    expect(e.contrasena).toContain('10')
    expect(e.repetir).toBeDefined()
    expect(e.acepta).toBeDefined()
  })
  it('rechaza un email mal escrito', () => {
    expect(validarAlta({ ...bien, email: 'carmen@' }).email).toBeDefined()
  })
})

describe('validarContrasenaNueva', () => {
  it('pide longitud y que coincidan', () => {
    expect(validarContrasenaNueva('123', '123')).toContain('10')
    expect(validarContrasenaNueva('abcdefghijk', 'abcdefghijX')).toContain('coinciden')
    expect(validarContrasenaNueva('abcdefghijk', 'abcdefghijk')).toBeNull()
  })
})

describe('fuerzaContrasena', () => {
  it('vacía, corta, aceptable y muy buena', () => {
    expect(fuerzaContrasena('').nivel).toBe(0)
    expect(fuerzaContrasena('abc').texto).toBe('Demasiado corta')
    expect(fuerzaContrasena('olivoolivo1').nivel).toBe(2)
    expect(fuerzaContrasena('Olivo-Verde-2026-Asamblea').nivel).toBe(4)
  })
})

describe('nombre de la asociación', () => {
  it('quita espacios sobrantes como la base de datos', () => {
    expect(limpiarNombreAsociacion('  Asociación   Vecinal  ')).toBe('Asociación Vecinal')
  })
  it('entre 3 y 120 caracteres', () => {
    expect(validarNombreAsociacion(' ab ')).toContain('3')
    expect(validarNombreAsociacion('x'.repeat(121))).toContain('120')
    expect(validarNombreAsociacion('Club de Lectura (ficticio)')).toBeNull()
  })
})

describe('mensajes', () => {
  it('no revela si el email ya existe y traduce los límites', () => {
    expect(mensajeErrorRegistro('Email rate limit exceeded')).toContain('demasiados correos')
    expect(mensajeErrorRegistro('User already registered')).toBe('No se ha podido completar el alta. Inténtalo de nuevo.')
  })
  it('explica cada error de crear_mi_asociacion', () => {
    expect(mensajeCrearAsociacion('email_sin_confirmar')).toContain('confirmar')
    expect(mensajeCrearAsociacion('ya_tiene_asociacion')).toContain('ya es secretaría')
  })
})

describe('pasosPrimerosPasos', () => {
  const nueva: DatosPrimerosPasos = {
    asociacionId: 'a1', tema: 'crealu', logoUrl: null, reglasRevisadas: false, primeraAsambleaId: null, socios: 0,
  }
  it('una asociación recién creada tiene los cuatro pasos pendientes', () => {
    const pasos = pasosPrimerosPasos(nueva)
    expect(pasos.map((p) => p.clave)).toEqual(['identidad', 'reglas', 'asamblea', 'censo'])
    expect(quedanPasos(pasos)).toBe(4)
  })
  it('se marcan solos con los datos y el censo enlaza a la primera asamblea', () => {
    const pasos = pasosPrimerosPasos({ ...nueva, tema: 'bosque', reglasRevisadas: true, primeraAsambleaId: 'x9', socios: 12 })
    expect(quedanPasos(pasos)).toBe(0)
    expect(pasos.find((p) => p.clave === 'censo')?.enlace).toBe('/admin/asambleas/x9/censo')
  })
  it('un logo cuenta como identidad aunque el tema siga siendo CreaLu', () => {
    expect(pasosPrimerosPasos({ ...nueva, logoUrl: 'https://x.supabase.co/storage/v1/object/public/logos/a1/l.png' })[0].hecho).toBe(true)
  })
})
