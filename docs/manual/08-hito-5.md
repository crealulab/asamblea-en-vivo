# 8. Hito 5: publicar la app en Netlify

**Objetivo**: que la app esté en internet, en una dirección que cualquiera pueda abrir desde el móvil o el ordenador: <https://asamblea-en-vivo.netlify.app>.

![La portada publicada en Netlify](img/netlify-portada-publica.jpg)

## 8.1 Conceptos nuevos de este hito

| Concepto | Qué es, en llano |
| --- | --- |
| **Desplegar (deploy)** | Copiar la versión compilada de la app a un servidor de internet para que otros la abran. |
| **Netlify** | Un servicio que guarda y sirve páginas web estáticas (HTML, CSS, JavaScript). No guarda datos de socios: esos siguen en Supabase. |
| **Compilar (build)** | `npm run build` convierte el código de `src/` en archivos listos para el navegador, en la carpeta `dist/`. Netlify solo recibe `dist/`. |
| **CLI** | *Command Line Interface*: un programa que se maneja escribiendo comandos en PowerShell. La de Netlify se usa con `npx netlify-cli@latest …`. |
| **Variables de entorno** | Valores que la app necesita al compilar (la URL de Supabase y la clave publicable). En el ordenador están en `.env`; en Netlify se guardan en su panel. |
| **SPA y redirección** | La app es una sola página (*Single Page Application*): React decide qué pantalla enseñar según la dirección. Por eso Netlify debe devolver `index.html` para cualquier ruta. |

## 8.2 Dos formas de publicar, y cuál usamos

1. **Con la CLI desde el ordenador** (la que usamos): compilas y subes `dist/` con un comando. Tú decides cuándo se publica.
2. **Conectando el repositorio de GitHub en la web de Netlify**: cada `git push` publica solo.

Usamos la CLI porque es más fácil de entender paso a paso y no hay que dar a Netlify acceso al repositorio todavía. La publicación automática queda para más adelante.

## 8.3 El archivo `netlify.toml`

**Tipo**: configuración en formato TOML. Ya estaba desde el hito 1:

```toml
[build]
  command = "npm run build"   # cómo se compila
  publish = "dist"            # qué carpeta se publica

# La app es una SPA: todas las rutas sirven index.html
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

Sin la redirección, al pulsar F5 en `/admin/configuracion` Netlify buscaría un archivo con ese nombre y daría un error 404.

## 8.4 Paso 1: la cuenta de Netlify

Si no tienes cuenta, entra en <https://app.netlify.com> y pulsa **Sign up** con **GitHub** (cuenta `crealulab`) y el plan gratuito. Si ya la tienes, verás esta pantalla para entrar:

![Pantalla de entrada de Netlify](img/netlify-iniciar-sesion.jpg)

## 8.5 Paso 2: iniciar sesión en la CLI

En PowerShell, dentro de la carpeta del proyecto:

```powershell
npx netlify-cli@latest --version
```

La primera vez descarga la herramienta. Salida esperada (el número puede cambiar):

```text
netlify-cli/27.29.0 win32-x64 node-v24.11.1
```

Ahora el inicio de sesión. Si lo haces tú, basta con:

```powershell
npx netlify-cli@latest login
```

Se abre Edge con la pantalla **Authorize Application**: pulsa **Authorize**. En PowerShell sale «You are now logged into your Netlify account!».

Cuando lo hace un agente de IA (como hicimos nosotros), usa otro método porque no puede esperar al navegador:

```powershell
npx netlify-cli@latest login --request "Configurar Netlify para asamblea-en-vivo"
```

Imprime un **Ticket ID** y un **Authorize URL**. Abres esa dirección en Edge, pulsas **Authorize** y luego se comprueba:

```powershell
npx netlify-cli@latest login --check NUMERO_DEL_TICKET
```

Mientras no se autorice, responde `Status: pending`. Después: `Status: authorized`, con tu nombre y email.

💡 Tras pulsar **Authorize**, Netlify muestra una página de bienvenida «Construye con tu agente de IA favorito» con un texto para copiar. **No hace falta seguirla**: el login ya está hecho.

Comprueba con qué cuenta has entrado:

```powershell
npx netlify-cli@latest status
```

```text
Name:   Nombre Apellido
Email:  tu-email@ejemplo.com
Teams:  - Nombre Apellido’s team
```

ℹ️ La CLI guarda su permiso en `C:\Users\Lu\AppData\Roaming\netlify\Config\config.json`, fuera del proyecto (nunca llega a GitHub). Para retirarlo: `npx netlify-cli@latest logout`.

## 8.6 Paso 3: crear el sitio y enlazar la carpeta

Primero, que Git ignore la carpeta `.netlify/` que crea la CLI. Al final de `.gitignore`:

```text
# Enlace local con el sitio de Netlify (lo crea la CLI)
.netlify/
```

Después:

```powershell
npx netlify-cli@latest teams:list
npx netlify-cli@latest sites:create --name asamblea-en-vivo --account-slug lucia-galan
```

- `--name` es el nombre del sitio y será la dirección: `asamblea-en-vivo.netlify.app`.
- `--account-slug` es el identificador del equipo (lo da `teams:list`).

Salida esperada:

```text
Project Created
Admin URL:  https://app.netlify.com/projects/asamblea-en-vivo
URL:        https://asamblea-en-vivo.netlify.app
✔ Linked to asamblea-en-vivo
```

«Linked» significa que la carpeta ya está enlazada con el sitio. Si no saliera, se enlaza con `npx netlify-cli@latest link --name asamblea-en-vivo`.

## 8.7 Paso 4: las variables de entorno

Netlify necesita **solo dos** variables, las que empiezan por `VITE_`:

```powershell
npx netlify-cli@latest env:set VITE_SUPABASE_URL https://xxxxxxxxxxxx.supabase.co
npx netlify-cli@latest env:set VITE_SUPABASE_PUBLISHABLE_KEY sb_publishable_XXXXXXXXXXXXXXXXXXXXXX_XXXXXXX
```

(Los valores de arriba son falsos: copia los tuyos del `.env`.)

⚠️ **Nunca** subas `SUPABASE_SECRET_KEY` a Netlify. Esa clave se salta todas las reglas RLS y solo la usan los scripts de tu ordenador. Las dos de arriba son públicas por diseño: van dentro de la app que descarga cualquier navegador.

Comprueba que solo están esas dos:

```powershell
npx netlify-cli@latest env:list
```

💡 Nosotros las subimos con un pequeño script que las leía del `.env` sin mostrarlas en pantalla, para que no aparecieran en ninguna captura.

## 8.8 Paso 5: compilar y publicar

```powershell
npm run build
npx netlify-cli@latest deploy --prod --dir dist
```

- `npm run build` crea `dist/` usando las variables `VITE_` del `.env`. El aviso «chunks larger than 500 kB» es normal.
- `deploy --prod` publica en la dirección principal (sin `--prod` crea una versión de prueba con otra dirección).
- `--dir dist` sube solo la carpeta compilada.

Salida esperada:

```text
✔ Deploying 12 files
✔ Deploy is live!
🚀 Deploy complete
Production URL: https://asamblea-en-vivo.netlify.app
```

Para publicar una versión nueva más adelante, se repiten estos dos comandos.

## 8.9 Paso 6: hacer público el sitio

Desde julio de 2026, los equipos nuevos de Netlify crean los proyectos **privados**. Al abrir la dirección sale esto (error 401):

![El sitio recién creado es privado](img/netlify-sitio-privado.jpg)

Para hacerlo público:

1. En Edge, abre <https://app.netlify.com/projects/asamblea-en-vivo/configuration/general#project-visibility> (o: el proyecto › **Project configuration** › **General**).
2. Baja hasta **Visitor access** › **Project visibility**.
3. Pulsa **Edit visibility**.
4. Elige **Public** para producción. Las *previews* pueden quedarse privadas.
5. Pulsa **Save**.

No hace falta cambiar el valor por defecto del equipo (Team settings › General › Visitor access › Default project visibility).

💡 La app tiene que ser pública para que los socios entren con el QR. Los datos siguen protegidos: están en Supabase, detrás de RLS.

## 8.10 Probar la app publicada

**1. Portada.** Abre <https://asamblea-en-vivo.netlify.app>: carga con los colores de CreaLu y, abajo a la derecha, la etiqueta «Powered by Netlify» (captura del principio del capítulo).

**2. `/admin` sin sesión.** Abre `https://asamblea-en-vivo.netlify.app/admin`: te lleva a `/admin/entrar`. Fíjate en que **ya no sale** la pista «Solo en desarrollo» (solo aparece con `npm run dev`) ni el aviso ámbar «Falta configurar Supabase» (las variables están bien).

![Entrada de la secretaría en la app publicada](img/netlify-admin-entrar.jpg)

**3. Entrar.** Con la cuenta de prueba (README, «Cuentas de prueba») ves «Hola, Carmen Ibarra (secretaría de prueba)».

**4. F5 en Configuración.** Ve a **Configuración** y pulsa `F5`. La página vuelve a cargar bien: lo hace posible la redirección de `netlify.toml`. No cambies ninguna regla.

**5. Cerrar sesión.** Te devuelve a `/admin/entrar`.

**6. Una dirección inventada.** `https://asamblea-en-vivo.netlify.app/ruta-inexistente` muestra la página «Página no encontrada» de la propia app (no un error de Netlify).

![Página no encontrada de la app](img/netlify-no-encontrada.jpg)

ℹ️ Las pruebas 1, 2 y 6 las hizo Claude. Las 3, 4 y 5 (con la contraseña) las hizo Lucía, porque un agente no escribe contraseñas en un sitio publicado: todas salieron bien.

## 8.11 Problemas frecuentes

| Síntoma | Causa | Solución |
| --- | --- | --- |
| «This site is private. Sign in with an invited Netlify account» (401) | **Nos pasó.** Netlify crea los proyectos privados por defecto. | Apartado 8.9: Project visibility › **Public**. |
| El login de la CLI se queda en `Status: pending` | **Nos pasó.** No se ha pulsado **Authorize** en el enlace de ese ticket (por ejemplo, se autorizó otro intento). | Abre otra vez el *Authorize URL* exacto de ese ticket y pulsa **Authorize**. |
| Tras autorizar sale «Construye con tu agente de IA favorito» | Es la bienvenida de Netlify. | Ignórala: vuelve a PowerShell y comprueba con `login --check` o `status`. |
| Pantalla en blanco, o aviso ámbar «Falta configurar Supabase» en la app publicada | `dist/` se compiló sin las variables `VITE_`. | Comprueba el `.env` (y `env:list` en Netlify), vuelve a hacer `npm run build` y `deploy --prod --dir dist`. |
| Al pulsar F5 en `/admin/configuracion` sale «Page not found» de Netlify (404) | Falta la redirección SPA. | Comprueba `netlify.toml` (apartado 8.3) y vuelve a publicar. |
| `sites:create` dice que el nombre ya existe | Los nombres de `netlify.app` son únicos en todo Netlify. | Usa otro, por ejemplo `--name asamblea-en-vivo-crealu`. |
| `You don't appear to be in a folder that is linked to a project` | La carpeta no está enlazada. | `npx netlify-cli@latest link --name asamblea-en-vivo`. |
| `deploy` publica una dirección rara con guiones | Faltó `--prod`. | Repite con `--prod`. |

## 8.12 Lista de comprobación final

- [ ] `npx netlify-cli@latest status` muestra la cuenta y el equipo correctos.
- [ ] El sitio `asamblea-en-vivo` existe y la carpeta está enlazada.
- [ ] `.netlify/` está en `.gitignore`.
- [ ] `env:list` muestra solo `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`.
- [ ] `deploy --prod --dir dist` termina con «Deploy is live!».
- [ ] El proyecto está en **Public** (producción).
- [ ] La portada carga y `/admin` lleva a `/admin/entrar`, sin la pista de desarrollo.
- [ ] Se entra con la cuenta de prueba y F5 en Configuración funciona.
- [ ] **Cerrar sesión** devuelve a la entrada.
- [ ] `git status` no muestra `.env` ni `.netlify/`.

## 8.13 Guardar en GitHub

```powershell
git status
git add .
git commit -m "Hito 5: publicación en Netlify"
git push origin main
```
