import { describe, expect, it } from 'vitest'

import { codigoEnCorreo, construirCorreo, escaparHtml, MARCA_CODIGO, MARCA_NOMBRE, type DatosConvocatoria } from './convocatoria'

const datos: DatosConvocatoria = {
  asociacion: 'Asociación Vecinal El Olivar (ficticia)',
  titulo: 'Asamblea General Ordinaria 2027',
  tipo: 'ordinaria',
  fecha: '2027-02-20',
  horaPrimera: '18:00:00',
  horaSegunda: '18:30:00',
  lugar: 'Local social',
  puntos: [
    { orden: 2, titulo: 'Cuentas', descripcion: 'Ingresos y gastos' },
    { orden: 1, titulo: 'Acta anterior', descripcion: null },
  ],
  enlace: 'https://asamblea-en-vivo.netlify.app/a/abc',
  delegacionMovil: true,
}

describe('correo de convocatoria', () => {
  it('lleva el nombre, el código como en la tarjeta, el enlace y el orden del día en orden', () => {
    const c = construirCorreo(datos, { nombre: 'Ana Robles', codigo: 'ABC234' })
    expect(c.asunto).toBe('Convocatoria: Asamblea General Ordinaria 2027 · Asociación Vecinal El Olivar (ficticia)')
    expect(c.texto).toContain('Hola, Ana Robles:')
    expect(c.texto).toContain('ABC 234')
    expect(c.texto).toContain(datos.enlace)
    expect(c.texto.indexOf('1. Acta anterior')).toBeLessThan(c.texto.indexOf('2. Cuentas — Ingresos y gastos'))
    expect(c.texto).toContain('18:00 h')
    expect(c.html).toContain('ABC 234')
  })

  it('explica cómo delegar según la configuración', () => {
    expect(construirCorreo(datos).texto).toContain('No puedo ir: delegar mi voto')
    expect(construirCorreo({ ...datos, delegacionMovil: false }).texto).toContain('autorización por escrito')
  })

  it('sin destinatario deja las marcas para el envío masivo', () => {
    const c = construirCorreo(datos)
    expect(c.texto).toContain(MARCA_NOMBRE)
    expect(c.html).toContain(MARCA_CODIGO)
  })

  it('escapa el HTML de los datos', () => {
    expect(escaparHtml('<b>"A&B"</b>')).toBe('&lt;b&gt;&quot;A&amp;B&quot;&lt;/b&gt;')
    const c = construirCorreo({ ...datos, titulo: '<script>' }, { nombre: '<i>Ana</i>', codigo: 'ABC234' })
    expect(c.html).not.toContain('<script>')
    expect(c.html).not.toContain('<i>Ana</i>')
  })

  it('separa el código en dos grupos de 3', () => {
    expect(codigoEnCorreo('ABC234')).toBe('ABC 234')
    expect(codigoEnCorreo('ABCD')).toBe('ABCD')
  })
})

describe('mensajes del envío', async () => {
  const { mensajeEnvio } = await import('./envioConvocatoria')
  it('en la demostración avisa de que no se envía', () => {
    expect(mensajeEnvio({ ok: true, enviado: false, motivo: 'demostracion', destinatarios: 17 }, false)).toContain('Modo demostración: no se envía')
  })
  it('sin clave explica qué falta', () => {
    expect(mensajeEnvio({ ok: true, enviado: false, motivo: 'sin_configurar', destinatarios: 3 }, false)).toContain('Brevo')
  })
  it('cuenta los enviados y distingue el reenvío', () => {
    expect(mensajeEnvio({ ok: true, enviado: true, destinatarios: 1 }, false)).toBe('Convocatoria enviada a 1 socio.')
    expect(mensajeEnvio({ ok: true, enviado: true, destinatarios: 1 }, true)).toBe('Código reenviado por email.')
    expect(mensajeEnvio({ ok: false, error: 'X' }, false)).toBe('X')
  })
})
