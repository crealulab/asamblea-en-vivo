// Genera los iconos PNG de la app instalable a partir de los SVG de public/iconos/.
// Uso: npm run iconos   (usa el Microsoft Edge instalado, como las capturas del manual)
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const CARPETA = 'public/iconos'
const iconos = [
  { svg: 'icono.svg', png: 'icono-192.png', lado: 192 },
  { svg: 'icono.svg', png: 'icono-512.png', lado: 512 },
  { svg: 'icono.svg', png: 'apple-touch-icon.png', lado: 180 },
  { svg: 'icono-maskable.svg', png: 'icono-maskable-512.png', lado: 512 },
]

const navegador = await chromium.launch({ channel: 'msedge' })
for (const i of iconos) {
  const svg = await readFile(`${CARPETA}/${i.svg}`, 'utf8')
  const pagina = await navegador.newPage({ viewport: { width: i.lado, height: i.lado } })
  await pagina.setContent(
    `<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${i.lado}" height="${i.lado}" `)}</body></html>`,
  )
  await pagina.screenshot({ path: `${CARPETA}/${i.png}`, omitBackground: true })
  await pagina.close()
  console.log(`✓ ${i.png}`)
}
await navegador.close()
