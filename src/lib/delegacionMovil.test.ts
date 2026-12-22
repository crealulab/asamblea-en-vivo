import { describe, expect, it } from 'vitest'

import { busquedaValida, mensajeDelegacionMovil, textoAutorizacion } from './delegacionMovil'

describe('delegar desde el móvil', () => {
  it('pide al menos 3 caracteres para buscar', () => {
    expect(busquedaValida('fe')).toBe(false)
    expect(busquedaValida('  fe  ')).toBe(false)
    expect(busquedaValida('fer')).toBe(true)
    expect(busquedaValida('006')).toBe(true)
  })

  it('escribe la autorización con el representante, la asamblea y la asociación', () => {
    expect(textoAutorizacion('Fermín Ochoa', 'Asamblea General 2027', 'Asociación El Olivar')).toBe(
      'Autorizo a Fermín Ochoa a representarme y votar en mi nombre en la «Asamblea General 2027» de Asociación El Olivar.',
    )
  })

  it('explica el límite de los estatutos con el número', () => {
    expect(mensajeDelegacionMovil('limite', 2)).toContain('2 socios')
    expect(mensajeDelegacionMovil('limite', 1)).toContain('1 socio,')
    expect(mensajeDelegacionMovil('limite')).toContain('máximo')
  })

  it('tiene mensaje para cada error de la base de datos y uno general para lo desconocido', () => {
    for (const error of [
      'delegacion_movil_desactivada', 'ya_presente', 'sin_voto', 'sin_identificar', 'texto_corto', 'demasiadas_busquedas',
      'misma_persona', 'representado_presente', 'ya_ha_delegado', 'representado_representa', 'representante_sin_voto',
      'representante_ha_delegado', 'votacion_abierta', 'estado_no_valido', 'sin_delegacion', 'ya_empezada',
    ]) {
      expect(mensajeDelegacionMovil(error)).not.toContain('Revisa la conexión')
    }
    expect(mensajeDelegacionMovil('otro')).toContain('Revisa la conexión')
  })
})
