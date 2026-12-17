import Papa from 'papaparse'
import { z } from 'zod'

/** Columnas que debe tener el CSV del censo (en cualquier orden). */
export const COLUMNAS_CENSO = ['numero_socio', 'nombre', 'apellidos', 'email', 'derecho_voto'] as const

/** Un socio leído del CSV y ya validado. */
export interface SocioCsv {
  numero_socio: string
  nombre: string
  apellidos: string
  email: string | null
  derecho_voto: boolean
}

export interface ErrorFila {
  /** Línea del archivo (la 1 es la cabecera), para que la persona la encuentre en Excel. */
  linea: number
  numeroSocio: string
  mensajes: string[]
}

export interface ResultadoCenso {
  /** Columnas obligatorias que faltan en la cabecera. Si hay alguna, no se valida nada más. */
  columnasFaltan: string[]
  socios: SocioCsv[]
  errores: ErrorFila[]
  /** Filas leídas (sin contar la cabecera ni las líneas vacías). */
  totalFilas: number
}

const SI = ['si', 'sí', 's', 'yes', 'true', '1', 'x']
const NO = ['no', 'n', 'false', '0', '']

/**
 * Regla de cada fila (Zod): qué es obligatorio y cómo se limpia.
 * Minimización de datos (RGPD): solo número, nombre, apellidos, email opcional y derecho a voto.
 */
const esquemaFila = z.object({
  numero_socio: z.string().trim().min(1, { error: 'Falta el número de socio.' }).max(20, { error: 'El número de socio es demasiado largo (máximo 20).' }),
  nombre: z.string().trim().min(1, { error: 'Falta el nombre.' }).max(80, { error: 'El nombre es demasiado largo.' }),
  apellidos: z.string().trim().min(1, { error: 'Faltan los apellidos.' }).max(120, { error: 'Los apellidos son demasiado largos.' }),
  email: z
    .string()
    .trim()
    .transform((texto) => (texto === '' ? null : texto.toLowerCase()))
    .pipe(z.email({ error: 'El email no tiene un formato válido.' }).nullable()),
  derecho_voto: z
    .string()
    .trim()
    .transform((texto) => texto.toLowerCase())
    .refine((texto) => SI.includes(texto) || NO.includes(texto), { error: 'En derecho_voto escribe «si» o «no».' })
    .transform((texto) => SI.includes(texto)),
})

/** Lee el texto de un CSV (separado por comas o por punto y coma, como lo guarda Excel en español) y lo valida. */
export function leerCenso(texto: string): ResultadoCenso {
  const limpio = texto.replace(/^﻿/, '') // Excel a veces añade una marca invisible (BOM) al principio.
  const resultado = Papa.parse<Record<string, string>>(limpio, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (cabecera) => cabecera.trim().toLowerCase(),
  })

  const cabeceras = resultado.meta.fields ?? []
  const columnasFaltan = COLUMNAS_CENSO.filter((c) => c !== 'email' && !cabeceras.includes(c))
  if (columnasFaltan.length > 0) {
    return { columnasFaltan, socios: [], errores: [], totalFilas: resultado.data.length }
  }

  const socios: SocioCsv[] = []
  const errores: ErrorFila[] = []
  const vistos = new Map<string, number>()

  resultado.data.forEach((fila, i) => {
    const linea = i + 2
    const crudo = {
      numero_socio: fila.numero_socio ?? '',
      nombre: fila.nombre ?? '',
      apellidos: fila.apellidos ?? '',
      email: fila.email ?? '',
      derecho_voto: fila.derecho_voto ?? '',
    }
    const comprobado = esquemaFila.safeParse(crudo)
    const mensajes = comprobado.success ? [] : comprobado.error.issues.map((problema) => problema.message)

    const numero = crudo.numero_socio.trim()
    if (numero !== '') {
      const anterior = vistos.get(numero)
      if (anterior !== undefined) mensajes.push(`El número de socio ${numero} ya aparece en la línea ${anterior}.`)
      else vistos.set(numero, linea)
    }

    if (mensajes.length > 0) errores.push({ linea, numeroSocio: numero, mensajes })
    else if (comprobado.success) socios.push(comprobado.data)
  })

  return { columnasFaltan: [], socios, errores, totalFilas: resultado.data.length }
}

/** Letras y números sin los que se confunden al leerlos (0/O, 1/I/L). */
export const ALFABETO_CODIGO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const LONGITUD_CODIGO = 6

/** Bytes aleatorios seguros del navegador. En los tests se sustituye por una función fija. */
export type FuenteAleatoria = (cantidad: number) => Uint8Array

const aleatorioSeguro: FuenteAleatoria = (cantidad) => crypto.getRandomValues(new Uint8Array(cantidad))

/**
 * Genera «cantidad» códigos personales distintos de 6 caracteres.
 * Se descartan los bytes que darían más probabilidad a unas letras que a otras (sesgo de módulo).
 */
export function generarCodigos(cantidad: number, aleatorio: FuenteAleatoria = aleatorioSeguro): string[] {
  const n = ALFABETO_CODIGO.length
  const limite = 256 - (256 % n)
  const codigos = new Set<string>()
  while (codigos.size < cantidad) {
    let codigo = ''
    while (codigo.length < LONGITUD_CODIGO) {
      for (const byte of aleatorio(LONGITUD_CODIGO * 2)) {
        if (byte < limite && codigo.length < LONGITUD_CODIGO) codigo += ALFABETO_CODIGO[byte % n]
      }
    }
    codigos.add(codigo)
  }
  return [...codigos]
}

/** «ABC234» → «ABC 234», más fácil de leer en voz alta y de teclear. */
export function codigoLegible(codigo: string): string {
  return `${codigo.slice(0, 3)} ${codigo.slice(3)}`
}
