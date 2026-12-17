import { describe, expect, it } from 'vitest'

import { ALFABETO_CODIGO, codigoLegible, generarCodigos, leerCenso } from './censo'

const CABECERA = 'numero_socio;nombre;apellidos;email;derecho_voto'

describe('leerCenso', () => {
  it('lee un CSV con punto y coma (Excel en español) y convierte si/no', () => {
    const r = leerCenso(`${CABECERA}\n001;Ana;Robles Prieto;ana.robles@example.com;si\n018;Tomás;Del Pino Rojas;;no\n`)
    expect(r.errores).toEqual([])
    expect(r.socios).toEqual([
      { numero_socio: '001', nombre: 'Ana', apellidos: 'Robles Prieto', email: 'ana.robles@example.com', derecho_voto: true },
      { numero_socio: '018', nombre: 'Tomás', apellidos: 'Del Pino Rojas', email: null, derecho_voto: false },
    ])
  })

  it('lee también con comas, columnas en otro orden, mayúsculas, espacios y la marca BOM de Excel', () => {
    const r = leerCenso('﻿Nombre, Apellidos ,numero_socio,DERECHO_VOTO,email\n Ana ,Robles,001,Sí,ANA@EXAMPLE.COM\n')
    expect(r.errores).toEqual([])
    expect(r.socios[0]).toEqual({ numero_socio: '001', nombre: 'Ana', apellidos: 'Robles', email: 'ana@example.com', derecho_voto: true })
  })

  it('la columna email es opcional', () => {
    const r = leerCenso('numero_socio,nombre,apellidos,derecho_voto\n001,Ana,Robles,si\n')
    expect(r.columnasFaltan).toEqual([])
    expect(r.socios[0].email).toBeNull()
  })

  it('avisa de las columnas obligatorias que faltan', () => {
    const r = leerCenso('numero,nombre\n1,Ana\n')
    expect(r.columnasFaltan).toEqual(['numero_socio', 'apellidos', 'derecho_voto'])
    expect(r.socios).toEqual([])
  })

  it('marca cada error con su línea del archivo', () => {
    const r = leerCenso(
      `${CABECERA}\n001;Ana;Robles;ana@example.com;si\n002;;Castaño;bruno@;quizá\n001;Otra;Persona;;no\n`,
    )
    expect(r.socios).toHaveLength(1)
    expect(r.errores).toHaveLength(2)
    expect(r.errores[0].linea).toBe(3)
    expect(r.errores[0].mensajes).toEqual([
      'Falta el nombre.',
      'El email no tiene un formato válido.',
      'En derecho_voto escribe «si» o «no».',
    ])
    expect(r.errores[1]).toEqual({ linea: 4, numeroSocio: '001', mensajes: ['El número de socio 001 ya aparece en la línea 2.'] })
  })

  it('ignora las líneas vacías', () => {
    const r = leerCenso(`${CABECERA}\n\n001;Ana;Robles;;si\n;;;;\n`)
    expect(r.totalFilas).toBe(1)
    expect(r.socios).toHaveLength(1)
  })
})

describe('generarCodigos', () => {
  it('genera códigos distintos de 6 caracteres del alfabeto sin letras confusas', () => {
    const codigos = generarCodigos(200)
    expect(new Set(codigos).size).toBe(200)
    for (const codigo of codigos) {
      expect(codigo).toMatch(new RegExp(`^[${ALFABETO_CODIGO}]{6}$`))
    }
  })

  it('no repite aunque la fuente aleatoria dé el mismo código dos veces', () => {
    let llamada = 0
    const fuente = (cantidad: number) => {
      llamada += 1
      // Las dos primeras veces devuelve ceros («AAAAAA»); después, unos («BBBBBB»).
      return new Uint8Array(cantidad).fill(llamada <= 2 ? 0 : 1)
    }
    expect(generarCodigos(2, fuente)).toEqual(['AAAAAA', 'BBBBBB'])
  })

  it('descarta los bytes que darían sesgo', () => {
    // 248 en adelante se descarta (31 × 8 = 248); el 248 nunca debe convertirse en letra.
    let primera = true
    const fuente = (cantidad: number) => {
      const bytes = new Uint8Array(cantidad).fill(primera ? 248 : 2)
      primera = false
      return bytes
    }
    expect(generarCodigos(1, fuente)).toEqual(['CCCCCC'])
  })

  it('separa el código en dos grupos para leerlo', () => {
    expect(codigoLegible('ABC234')).toBe('ABC 234')
  })
})
