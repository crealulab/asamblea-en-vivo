// Convierte la salida de un comando en una captura con aspecto de terminal para el manual.
// Uso:  npm test | node scripts/captura-terminal.mjs tests-ok
// La imagen se guarda en docs/manual/img/<nombre>.png con el Microsoft Edge instalado.
import { chromium } from 'playwright-core'

const nombre = process.argv[2]
if (!nombre) {
  console.error('Indica el nombre de la imagen, por ejemplo: node scripts/captura-terminal.mjs tests-ok')
  process.exit(1)
}

// Lee todo lo que llega por la tubería (|).
let texto = ''
for await (const trozo of process.stdin) texto += trozo
// Quita los códigos de color de la terminal y escapa los caracteres especiales de HTML.
// El carácter de escape (\x1b) es justo lo que queremos quitar, por eso se desactiva el aviso.
texto = texto
  // oxlint-disable-next-line no-control-regex
  .replace(/\x1b\[[0-9;]*m/g, '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .trimEnd()
// Colorea las marcas habituales para que se lean como en la terminal.
texto = texto
  .replace(/^(\s*)(✓)/gm, '$1<b style="color:#4ade80">$2</b>')
  .replace(/^(\s*)(×|FAIL)/gm, '$1<b style="color:#f87171">$2</b>')
  .replace(/(\d+ passed)/g, '<b style="color:#4ade80">$1</b>')
  .replace(/(\d+ failed)/g, '<b style="color:#f87171">$1</b>')

const html = `<!doctype html><meta charset="utf-8">
<body style="margin:0;background:#e5e7eb;padding:16px;display:inline-block">
<div id="t" style="background:#1e1e1e;color:#e5e5e5;border-radius:8px;overflow:hidden;box-shadow:0 4px 16px #0003;display:inline-block">
<div style="background:#2d2d2d;padding:8px 12px;font:12px system-ui;color:#aaa">Windows PowerShell</div>
<pre style="margin:0;padding:14px 18px;font:13px/1.5 Consolas,monospace;white-space:pre">${texto}</pre>
</div></body>`

const navegador = await chromium.launch({ channel: 'msedge' })
const pagina = await navegador.newPage({ viewport: { width: 1400, height: 400 }, deviceScaleFactor: 2 })
await pagina.setContent(html)
await pagina.locator('#t').screenshot({ path: `docs/manual/img/${nombre}.png` })
await navegador.close()
console.log(`✓ ${nombre}.png`)
