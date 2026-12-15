# 4. Arrancar la app y hacer capturas

## 4.1 Arrancar el servidor de desarrollo

```powershell
cd C:\Users\Lu\Documents\GitHub\asamblea-en-vivo
```

Solo la primera vez, o después de descargar el proyecto en otro ordenador:

```powershell
npm install
```

Y para arrancar:

```powershell
npm run dev
```

Verás algo así:

```text
  VITE v8.4.3  ready in 1316 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

Abre <http://localhost:5173> en el navegador. Mientras esa ventana de PowerShell siga abierta, la app funciona. Al guardar un archivo, el navegador se actualiza solo (*hot reload*).

Para pararlo: pulsa `Ctrl + C` en esa ventana.

💡 `npm run dev -- --open` arranca y además abre el navegador.

### Probarla en el móvil

`localhost` solo existe en tu ordenador. Para abrirla desde el móvil conectado **a la misma wifi**:

```powershell
npm run dev -- --host
```

Vite mostrará una dirección `Network: http://192.168.x.x:5173`; escríbela en el navegador del móvil. Si no carga, Windows puede pedir permiso en el cortafuegos: acepta solo para **redes privadas**.

Otra opción sin móvil: en Edge pulsa `F12` y luego `Ctrl + Shift + M` para simular la pantalla de un teléfono.

## 4.2 Problemas frecuentes

| Síntoma | Solución |
| --- | --- |
| `npm : El término 'npm' no se reconoce…` | Instalar Node.js (capítulo 1) y volver a abrir PowerShell. |
| `Cannot find module …` o `vite: not found` | Falta `npm install`. |
| `Port 5173 is in use` | Ya hay otro servidor abierto. Ciérralo con `Ctrl + C` o usa la dirección que propone Vite (5174…). |
| Página en blanco | Pulsa `F12` › *Consola* para ver el error en rojo. |
| No se ven los cambios | Guarda el archivo (`Ctrl + S`) y recarga con `Ctrl + F5`. |

## 4.3 Capturas automáticas para el manual

Para no hacer las capturas a mano, el proyecto tiene un script que abre Microsoft Edge de forma invisible, visita cada pantalla en tamaño escritorio y móvil, y guarda las imágenes en `docs/manual/img/`.

Instalación (ya hecha en el proyecto): `playwright-core` es una librería para controlar navegadores; usa el **Edge que ya tienes instalado**, sin descargar otro navegador.

```powershell
npm install -D playwright-core
```

**Archivo** `scripts/capturas.mjs` · **Tipo**: JavaScript (script de Node.js)

```js
import { chromium } from 'playwright-core'

const BASE = process.env.CAPTURAS_URL ?? 'http://localhost:5173'
const CARPETA = 'docs/manual/img'

const capturas = [
  { nombre: 'portada-escritorio', ruta: '/', ancho: 1280, alto: 800 },
  { nombre: 'portada-movil', ruta: '/', ancho: 390, alto: 844, movil: true },
  // …una línea por cada pantalla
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
}
await navegador.close()
```

- `channel: 'msedge'` usa Microsoft Edge.
- `viewport` es el tamaño de la ventana: 1280 px para escritorio y 390 px para un móvil.
- `deviceScaleFactor: 2` hace la imagen al doble de resolución para que se vea nítida.
- `waitUntil: 'networkidle'` espera a que la página termine de cargar.

En `package.json` añadimos el comando:

```json
"scripts": {
  "capturas": "node scripts/capturas.mjs"
}
```

Uso, con la app arrancada en otra ventana:

```powershell
npm run capturas
```

⚠️ **Problema que tuvimos**: al principio usamos Edge en modo invisible directamente (`msedge --headless --screenshot`), pero las capturas de móvil salían cortadas por la derecha: Edge tiene un ancho mínimo de ventana y la página se dibujaba más ancha que la imagen. Con `playwright-core` el tamaño de pantalla se simula de verdad y salen bien.

💡 Para capturas a mano en Windows: `Windows + Shift + S`.
