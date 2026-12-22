import { avisoAntelacion, mayoriaSugerida, type Materia, type ReglasAsociacion, type TipoMayoria } from '../reglas'

export type EstadoAsamblea = 'borrador' | 'convocada' | 'en_curso' | 'finalizada'

/** Fila de «asambleas» tal y como llega de Supabase. */
export interface FilaAsamblea {
  id: string
  titulo: string
  tipo: 'ordinaria' | 'extraordinaria'
  lugar: string | null
  fecha: string
  hora_primera: string
  hora_segunda: string
  convocada_en: string | null
  presidente: string | null
  secretario: string | null
  estado: EstadoAsamblea
}

export const COLUMNAS_ASAMBLEA = 'id, titulo, tipo, lugar, fecha, hora_primera, hora_segunda, convocada_en, presidente, secretario, estado'

export interface FilaPunto {
  orden: number
  titulo: string
  descripcion: string | null
  requiere_votacion: boolean
  materia: Materia
  tipo_mayoria: TipoMayoria
  votacion_secreta: boolean
}

/** Lo que se escribe en el formulario (todo texto, tal y como lo teclea la persona). */
export interface BorradorAsamblea {
  titulo: string
  tipo: 'ordinaria' | 'extraordinaria'
  lugar: string
  fecha: string
  horaPrimera: string
  horaSegunda: string
  convocadaEn: string
  presidente: string
  secretario: string
}

export interface BorradorPunto {
  /** Identificador solo para React (no se guarda). */
  clave: string
  titulo: string
  descripcion: string
  requiereVotacion: boolean
  materia: Materia
  tipoMayoria: TipoMayoria
  votacionSecreta: boolean
}

export const NOMBRE_MATERIA: Record<Materia, string> = {
  ordinaria: 'Asunto ordinario',
  estatutos: 'Modificación de estatutos',
  disolucion: 'Disolución de la asociación',
  bienes: 'Disposición o venta de bienes',
  remuneracion: 'Remuneración de la junta directiva',
}

export const NOMBRE_ESTADO: Record<EstadoAsamblea, string> = {
  borrador: 'Borrador',
  convocada: 'Convocada',
  en_curso: 'En curso',
  finalizada: 'Finalizada',
}

/** Solo se puede cambiar el orden del día antes de empezar la asamblea. */
/**
 * El registro de asistencia está abierto cuando la secretaría lo ha abierto en la sala (o la asamblea ya ha empezado).
 * Estar convocada no basta: así se puede enviar la convocatoria y delegar desde el móvil sin que nadie se registre
 * como presente desde casa.
 */
export function registroAbierto(a: { estado: EstadoAsamblea; registro_abierto_en: string | null }): boolean {
  return a.estado === 'en_curso' || (a.estado === 'convocada' && a.registro_abierto_en !== null)
}

/** Fecha de hoy en España (AAAA-MM-DD), para las columnas de tipo fecha. */
export function hoyEnMadrid(ahora: Date = new Date()): string {
  return ahora.toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' })
}

export function sePuedeEditar(estado: EstadoAsamblea): boolean {
  return estado === 'borrador' || estado === 'convocada'
}

let contador = 0
function nuevaClave(): string {
  contador += 1
  return `p${contador}`
}

export function borradorVacio(): BorradorAsamblea {
  return {
    titulo: '',
    tipo: 'ordinaria',
    lugar: '',
    fecha: '',
    horaPrimera: '18:00',
    horaSegunda: '18:30',
    convocadaEn: '',
    presidente: '',
    secretario: '',
  }
}

export function puntoVacio(): BorradorPunto {
  return { clave: nuevaClave(), titulo: '', descripcion: '', requiereVotacion: true, materia: 'ordinaria', tipoMayoria: 'simple', votacionSecreta: true }
}

/** Al cambiar la materia, la app propone la mayoría que pide la ley (la secretaría puede cambiarla). */
export function cambiarMateria(punto: BorradorPunto, materia: Materia): BorradorPunto {
  return { ...punto, materia, tipoMayoria: mayoriaSugerida(materia) }
}

/** Mueve un punto arriba (-1) o abajo (+1). Si no puede moverse, devuelve la lista igual. */
export function moverPunto(puntos: BorradorPunto[], indice: number, direccion: -1 | 1): BorradorPunto[] {
  const destino = indice + direccion
  if (destino < 0 || destino >= puntos.length) return puntos
  const copia = [...puntos]
  ;[copia[indice], copia[destino]] = [copia[destino], copia[indice]]
  return copia
}

/** Postgres devuelve las horas como «18:00:00»: nos quedamos con «18:00». */
export function horaCorta(hora: string): string {
  return hora.slice(0, 5)
}

function minutosDelDia(hora: string): number | null {
  const coincide = /^(\d{2}):(\d{2})$/.exec(hora)
  if (!coincide) return null
  const h = Number(coincide[1])
  const m = Number(coincide[2])
  if (h > 23 || m > 59) return null
  return h * 60 + m
}

/** «2027-02-20» → fecha local (sin líos de zona horaria). null si no es una fecha válida. */
export function leerFecha(texto: string): Date | null {
  const coincide = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto)
  if (!coincide) return null
  const fecha = new Date(Number(coincide[1]), Number(coincide[2]) - 1, Number(coincide[3]))
  return fecha.getMonth() === Number(coincide[2]) - 1 ? fecha : null
}

export type CampoAsamblea = 'titulo' | 'fecha' | 'horaPrimera' | 'horaSegunda' | 'convocadaEn' | 'puntos'

export interface ValidacionAsamblea {
  errores: Partial<Record<CampoAsamblea, string>>
  /** Errores por punto: la clave es la «clave» del punto. */
  erroresPuntos: Record<string, string>
  avisos: string[]
  valido: boolean
}

/**
 * Comprueba la asamblea antes de guardarla.
 * Errores: impiden guardar. Avisos: se puede guardar, pero conviene revisarlo (plazos legales, mayorías).
 */
export function validarAsamblea(
  datos: BorradorAsamblea,
  puntos: BorradorPunto[],
  reglas: ReglasAsociacion,
  hoy: Date,
): ValidacionAsamblea {
  const errores: ValidacionAsamblea['errores'] = {}
  const erroresPuntos: Record<string, string> = {}
  const avisos: string[] = []

  if (datos.titulo.trim() === '') errores.titulo = 'Escribe un título, por ejemplo «Asamblea General Ordinaria 2027».'

  const fecha = leerFecha(datos.fecha)
  if (!fecha) errores.fecha = 'Elige la fecha de la reunión.'

  const primera = minutosDelDia(datos.horaPrimera)
  const segunda = minutosDelDia(datos.horaSegunda)
  if (primera === null) errores.horaPrimera = 'Pon la hora de la primera convocatoria (por ejemplo 18:00).'
  if (segunda === null) {
    errores.horaSegunda = 'Pon la hora de la segunda convocatoria (por ejemplo 18:30).'
  } else if (primera !== null && segunda - primera < Math.max(reglas.minutosEntreConvocatorias, 1)) {
    errores.horaSegunda = `La segunda convocatoria debe ser al menos ${Math.max(reglas.minutosEntreConvocatorias, 1)} minutos después de la primera.`
  }

  let envio: Date | null = null
  if (datos.convocadaEn !== '') {
    envio = leerFecha(datos.convocadaEn)
    if (!envio) errores.convocadaEn = 'La fecha de envío no es válida.'
    else if (fecha && envio > fecha) errores.convocadaEn = 'La convocatoria no puede enviarse después de la reunión.'
  }

  if (puntos.length === 0) errores.puntos = 'Añade al menos un punto al orden del día.'
  puntos.forEach((punto, i) => {
    if (punto.titulo.trim() === '') erroresPuntos[punto.clave] = `Escribe el título del punto ${i + 1}.`
  })

  const valido = Object.keys(errores).length === 0 && Object.keys(erroresPuntos).length === 0

  if (fecha) {
    const hoySinHora = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
    if (fecha < hoySinHora) avisos.push('La fecha de la reunión ya ha pasado.')
  }
  if (fecha && envio && !errores.convocadaEn) {
    const aviso = avisoAntelacion(envio, fecha, reglas)
    if (aviso) avisos.push(aviso)
  }
  if (fecha && datos.convocadaEn === '') {
    avisos.push(
      `Cuando envíes la convocatoria, anota la fecha de envío: la app comprobará los ${reglas.diasAntelacionConvocatoria} días de antelación.`,
    )
  }
  puntos.forEach((punto, i) => {
    if (punto.requiereVotacion && punto.tipoMayoria === 'simple' && mayoriaSugerida(punto.materia) === 'cualificada') {
      avisos.push(
        `Punto ${i + 1}: la ley pide mayoría cualificada para «${NOMBRE_MATERIA[punto.materia]}». Usa mayoría simple solo si vuestros estatutos lo dicen.`,
      )
    }
  })

  return { errores, erroresPuntos, avisos, valido }
}

/** Del formulario a las columnas de «asambleas». Los textos vacíos se guardan como null. */
export function borradorAFila(datos: BorradorAsamblea) {
  const opcional = (texto: string) => (texto.trim() === '' ? null : texto.trim())
  return {
    titulo: datos.titulo.trim(),
    tipo: datos.tipo,
    lugar: opcional(datos.lugar),
    fecha: datos.fecha,
    hora_primera: datos.horaPrimera,
    hora_segunda: datos.horaSegunda,
    convocada_en: opcional(datos.convocadaEn),
    presidente: opcional(datos.presidente),
    secretario: opcional(datos.secretario),
  }
}

export function filaABorrador(fila: FilaAsamblea): BorradorAsamblea {
  return {
    titulo: fila.titulo,
    tipo: fila.tipo,
    lugar: fila.lugar ?? '',
    fecha: fila.fecha,
    horaPrimera: horaCorta(fila.hora_primera),
    horaSegunda: horaCorta(fila.hora_segunda),
    convocadaEn: fila.convocada_en ?? '',
    presidente: fila.presidente ?? '',
    secretario: fila.secretario ?? '',
  }
}

/** Los puntos se numeran según su posición en la lista (1, 2, 3…). */
export function puntosAFilas(asambleaId: string, puntos: BorradorPunto[]) {
  return puntos.map((p, i) => ({
    asamblea_id: asambleaId,
    orden: i + 1,
    titulo: p.titulo.trim(),
    descripcion: p.descripcion.trim() === '' ? null : p.descripcion.trim(),
    requiere_votacion: p.requiereVotacion,
    materia: p.materia,
    // Si no se vota, la mayoría no importa: se guarda la simple.
    tipo_mayoria: p.requiereVotacion ? p.tipoMayoria : ('simple' as TipoMayoria),
    votacion_secreta: p.requiereVotacion ? p.votacionSecreta : true,
  }))
}

export function filaAPunto(fila: FilaPunto): BorradorPunto {
  return {
    clave: nuevaClave(),
    titulo: fila.titulo,
    descripcion: fila.descripcion ?? '',
    requiereVotacion: fila.requiere_votacion,
    materia: fila.materia,
    tipoMayoria: fila.tipo_mayoria,
    votacionSecreta: fila.votacion_secreta,
  }
}

/** «2027-02-20» → «sábado, 20 de febrero de 2027». */
export function fechaLarga(texto: string): string {
  const fecha = leerFecha(texto)
  if (!fecha) return texto
  return fecha.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}
