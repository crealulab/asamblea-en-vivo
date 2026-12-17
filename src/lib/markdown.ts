/**
 * Lector mínimo de Markdown para el acta: títulos (#, ##, ###), listas con guion,
 * listas numeradas, párrafos, **negrita** y *cursiva*. Sin HTML: el texto nunca se
 * interpreta como código, así que no hay riesgo de inyectar nada en la página.
 */

export type Bloque =
  | { tipo: 'titulo'; nivel: 1 | 2 | 3; texto: string }
  | { tipo: 'lista'; ordenada: boolean; elementos: string[] }
  | { tipo: 'parrafo'; texto: string }

export function leerBloques(markdown: string): Bloque[] {
  const bloques: Bloque[] = []
  let parrafo: string[] = []
  const cerrarParrafo = () => {
    if (parrafo.length) bloques.push({ tipo: 'parrafo', texto: parrafo.join(' ') })
    parrafo = []
  }

  for (const linea of markdown.replace(/\r\n/g, '\n').split('\n')) {
    const limpia = linea.trim()
    const titulo = /^(#{1,3})\s+(.*)$/.exec(limpia)
    const vineta = /^[-*]\s+(.*)$/.exec(limpia)
    const numero = /^\d+[.)]\s+(.*)$/.exec(limpia)
    if (limpia === '') {
      cerrarParrafo()
    } else if (titulo) {
      cerrarParrafo()
      bloques.push({ tipo: 'titulo', nivel: titulo[1].length as 1 | 2 | 3, texto: titulo[2] })
    } else if (vineta || numero) {
      cerrarParrafo()
      const ordenada = Boolean(numero)
      const texto = (vineta ?? numero)![1]
      const ultimo = bloques.at(-1)
      if (ultimo?.tipo === 'lista' && ultimo.ordenada === ordenada) ultimo.elementos.push(texto)
      else bloques.push({ tipo: 'lista', ordenada, elementos: [texto] })
    } else {
      parrafo.push(limpia)
    }
  }
  cerrarParrafo()
  return bloques
}

export type Trozo = { texto: string; negrita?: boolean; cursiva?: boolean }

/** Separa **negrita** y *cursiva* dentro de una línea. */
export function leerTrozos(texto: string): Trozo[] {
  const trozos: Trozo[] = []
  const patron = /\*\*(.+?)\*\*|\*(.+?)\*/g
  let desde = 0
  for (const m of texto.matchAll(patron)) {
    if (m.index > desde) trozos.push({ texto: texto.slice(desde, m.index) })
    if (m[1] !== undefined) trozos.push({ texto: m[1], negrita: true })
    else trozos.push({ texto: m[2], cursiva: true })
    desde = m.index + m[0].length
  }
  if (desde < texto.length) trozos.push({ texto: texto.slice(desde) })
  return trozos
}
