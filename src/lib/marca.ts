export type TemaMarca = 'crealu' | 'bosque' | 'oceano' | 'uva' | 'coral'

export interface DefinicionMarca {
  id: TemaMarca
  nombre: string
  descripcion: string
  colores: {
    tinta: string
    crema: string
    verde: string
    naranja: string
    ambar: string
  }
  /** Los colores de marca tal cual, para fondos oscuros (cabeceras y proyección). En fondo claro se usan los de «colores», más oscuros para cumplir el contraste AA. */
  vivos: {
    verde: string
    naranja: string
    ambar: string
  }
}

export const TEMAS_MARCA: readonly DefinicionMarca[] = [
  {
    id: 'crealu',
    nombre: 'CreaLu',
    descripcion: 'Verde cálido, naranja y crema',
    colores: { tinta: '#1f1f1f', crema: '#f6f1e7', verde: '#1e734a', naranja: '#ac4509', ambar: '#885d00' },
    vivos: { verde: '#27935f', naranja: '#e85d0c', ambar: '#eba000' },
  },
  {
    id: 'bosque',
    nombre: 'Bosque',
    descripcion: 'Verde profundo y ámbar',
    colores: { tinta: '#173126', crema: '#f4f1e7', verde: '#2f6b4f', naranja: '#9e4f1c', ambar: '#7f5f19' },
    vivos: { verde: '#2f6b4f', naranja: '#b85c20', ambar: '#b88a24' },
  },
  {
    id: 'oceano',
    nombre: 'Océano',
    descripcion: 'Azul sereno y coral',
    colores: { tinta: '#17313a', crema: '#eef5f4', verde: '#176b87', naranja: '#aa472e', ambar: '#816213' },
    vivos: { verde: '#176b87', naranja: '#c65335', ambar: '#b58a1b' },
  },
  {
    id: 'uva',
    nombre: 'Uva',
    descripcion: 'Morado elegante y dorado',
    colores: { tinta: '#30263a', crema: '#f5f1f6', verde: '#6d3f91', naranja: '#a34c35', ambar: '#7e6121' },
    vivos: { verde: '#6d3f91', naranja: '#ad5138', ambar: '#b48a2f' },
  },
  {
    id: 'coral',
    nombre: 'Coral',
    descripcion: 'Coral cálido y verde oliva',
    colores: { tinta: '#362927', crema: '#faf1ed', verde: '#9f3e32', naranja: '#a0501c', ambar: '#7e631a' },
    vivos: { verde: '#9f3e32', naranja: '#b85c20', ambar: '#9b7a20' },
  },
] as const

export function obtenerTema(id: string | null | undefined): DefinicionMarca {
  return TEMAS_MARCA.find((tema) => tema.id === id) ?? TEMAS_MARCA[0]
}

export function aplicarMarca(id: string | null | undefined): void {
  const tema = obtenerTema(id)
  const root = document.documentElement
  for (const [nombre, valor] of Object.entries(tema.colores)) {
    root.style.setProperty(`--color-${nombre}`, valor)
  }
  for (const [nombre, valor] of Object.entries(tema.vivos)) {
    root.style.setProperty(`--vivo-${nombre}`, valor)
  }
}

export function validarArchivoLogo(nombre: string, tamano: number, tipo: string): string | null {
  const extension = nombre.toLowerCase().split('.').pop()
  if (tipo === 'image/svg+xml') {
    return 'El logo debe ser PNG, JPG o WebP. No se permiten archivos SVG.'
  }
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(tipo)) {
    return 'El formato del archivo no está permitido.'
  }
  if (!['png', 'jpg', 'jpeg', 'webp'].includes(extension ?? '') || tipo === 'image/svg+xml') {
    return 'El logo debe ser PNG, JPG o WebP. No se permiten archivos SVG.'
  }
  if (tamano <= 0) return 'El archivo está vacío.'
  if (tamano > 2 * 1024 * 1024) return 'El logo no puede superar 2 MB.'
  return null
}
