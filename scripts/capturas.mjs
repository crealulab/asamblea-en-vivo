// Hace las capturas de pantalla del manual con el Microsoft Edge instalado en el equipo.
// Uso: con la app arrancada (npm run dev), ejecuta  npm run capturas
// Las imágenes se guardan en docs/manual/img/.
import { chromium } from 'playwright-core'

const BASE = process.env.CAPTURAS_URL ?? 'http://localhost:5173'
const CARPETA = 'docs/manual/img'

const capturas = [
  { nombre: 'portada-escritorio', ruta: '/', ancho: 1280, alto: 800 },
  { nombre: 'portada-movil', ruta: '/', ancho: 390, alto: 844, movil: true },
  { nombre: 'admin', ruta: '/admin', ancho: 1280, alto: 600 },
  { nombre: 'socio-movil', ruta: '/a/demo', ancho: 390, alto: 844, movil: true },
  { nombre: 'no-encontrada', ruta: '/no-existe', ancho: 1280, alto: 500 },
]

const navegador = await chromium.launch({ channel: 'msedge' })
for (const c of capturas) {
  const pagina = await navegador.newPage({
    viewport: { width: c.ancho, height: c.alto },
    deviceScaleFactor: 2,
    isMobile: Boolean(c.movil),
    hasTouch: Boolean(c.movil),
  })
  await pagina.goto(BASE + c.ruta, { waitUntil: 'networkidle' })
  await pagina.screenshot({ path: `${CARPETA}/${c.nombre}.png` })
  await pagina.close()
  console.log(`✓ ${c.nombre}.png`)
}
await navegador.close()
