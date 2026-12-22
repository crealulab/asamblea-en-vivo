# Asamblea en vivo

App web para que las asociaciones pequeñas (clubes, AMPAs, asociaciones vecinales) celebren sus asambleas sin contar votos a mano: convocatoria por email, registro de asistentes por QR, delegaciones, quórum en tiempo real, votación desde el móvil y acta al terminar.

Proyecto de hackathon del Máster de IA, hecho con *vibe coding* por CreaLu. **Todos los datos son ficticios.**

- **App publicada**: <https://asamblea-en-vivo.netlify.app>
- **Vídeo de la demo** (2:37): ver [Vídeo](#vídeo).
- **Memoria para el jurado**: [docs/DOCUMENTACION_FINAL.md](docs/DOCUMENTACION_FINAL.md) (también en [PDF](docs/DOCUMENTACION_FINAL.pdf)).
- **Decisiones técnicas y problemas resueltos**: [DECISIONES.md](DECISIONES.md).
- **Manual paso a paso** para rehacerlo sin ayuda: [docs/manual](docs/manual/README.md).

## Qué problema resuelve

En las asambleas de las asociaciones pequeñas, la secretaría cuenta los votos a mano, calcula el quórum de memoria y tarda días en redactar el acta. Se cometen errores legales: acuerdos que no alcanzan la mayoría que exige la ley, socios sin derecho a voto que votan, delegaciones por encima del límite de los estatutos…

Asamblea en vivo hace que la base de datos aplique esas reglas (Ley Orgánica 1/2002 de asociaciones, o lo que digan los estatutos de cada una) y que el acta salga sola con lo que se ha registrado.

## Funciones

| Para | Qué hace |
| --- | --- |
| **Secretaría** | Alta autónoma de la asociación; reglas configurables (quórum, mayorías, delegaciones, plazos); censo permanente con importación CSV que compara; asambleas con orden del día; códigos personales en tarjetas imprimibles o por **email (Brevo)**; sala con registro, delegaciones en papel y votaciones; turno de palabra con cronómetro; acta automática editable, PDF, definitiva con huella SHA-256 y QR; historial; logo y temática propios; modo ensayo. |
| **Socio** (sin cuenta ni app) | Escanea el QR y escribe su código; ve si tiene voto y a quién representa; **delega su voto desde el móvil** si no puede ir; vota sí, no o abstención (secreto si el punto lo es); pide la palabra y ve su puesto. |
| **Pantalla grande** | QR de entrada, quórum en directo, votos emitidos (nunca qué votó cada uno), resultado animado y cronómetro del turno de palabra. |
| **Cualquiera** | Comprobar en `/verificar` que un acta es auténtica, sin ver datos personales. |

## Arquitectura

```mermaid
flowchart LR
  subgraph Navegador
    S[Secretaría<br/>/admin]
    P[Pantalla grande<br/>/proyectar]
    M[Móvil del socio<br/>/a/:token]
    V[Verificar acta<br/>/verificar]
  end
  subgraph Netlify
    W[Web estática<br/>React + Vite]
    F1[Función<br/>enviar-convocatoria]
    F2[Función<br/>redactar-acta · IA opcional]
  end
  subgraph Supabase UE
    A[Auth<br/>secretaría + anónimos]
    DB[(Postgres<br/>RLS + funciones SQL)]
    RT[Realtime]
  end
  B[Brevo<br/>correo]
  S & P & M & V --> W
  S -- sesión --> F1 --> B
  S -- sesión --> F2
  S & M --> A
  S & M & V -- RPC / consultas --> DB
  DB --> RT --> S & P & M
  F1 & F2 -- con la sesión de quien llama --> DB
```

- **Frontend**: React 19 + Vite + TypeScript + Tailwind CSS 4, una sola app *mobile-first* con tres zonas: `/admin` (secretaría, escritorio), `/proyectar/:id` (pantalla grande) y `/a/:token` (móvil del socio, sin cuenta). Instalable como PWA, sin guardar datos en directo en caché.
- **Motor de reglas**: TypeScript puro en `src/reglas/` (quórum, mayorías, delegaciones y plazos), sin React ni Supabase, con tests.
- **Backend**: Supabase en la UE (Frankfurt). Todas las tablas con seguridad por filas (RLS). Las operaciones críticas (registrar asistencia, delegar, votar, cerrar votaciones, finalizar, acta definitiva) son funciones SQL `security definer` con `search_path` vacío, así que no se pueden saltar desde el navegador. Realtime para que todo se vea en directo.
- **Funciones de Netlify**: `enviar-convocatoria` (Brevo) y `redactar-acta` (IA opcional). Las dos usan la sesión de quien llama, no una clave maestra. Las claves solo viven en Netlify.
- **Identidad visual**: colores CreaLu (tinta #1F1F1F, crema #F6F1E7, verde #27935F, naranja #E85D0C, ámbar #EBA000) y tipografía Inter servida desde la propia app.

## Modelo de datos

| Tabla | Qué guarda |
| --- | --- |
| `asociaciones` | Cada asociación y sus reglas (quórum, delegaciones, plazos, delegar desde el móvil), configurables según sus estatutos. |
| `perfiles_secretaria` | Qué usuarios son secretaría de qué asociación. |
| `socios` | Censo maestro: número, nombre, apellidos, correo y derecho a voto. Sin DNI, teléfono ni dirección. |
| `asambleas` | Cada asamblea: fecha, horas de primera y segunda convocatoria, estado y código del QR. |
| `puntos_orden` | Orden del día, con la mayoría que exige cada punto y su resultado al cerrar la votación. |
| `participantes` | Foto del censo para una asamblea: quién tenía derecho a voto, si está presente y su código personal. |
| `delegaciones` | Quién representa a quién en una asamblea, y si se autorizó desde el móvil o en papel. |
| `votos` | Votos emitidos. En votación secreta, al cerrar se borra la opción y solo queda constancia de que votó. |
| `actas` | Libro de actas. Un acta definitiva no se puede modificar (huella SHA-256): se rectifica con otra. |
| `registro_eventos` | Lo que ocurre durante la sesión, para justificar el acta. |
| `turnos_palabra` | Quién pide la palabra y cuándo habla. Cada turno cambia de estado (pedido, hablando, terminado, retirado, saltado); nunca se borra. |
| `aceptaciones_condiciones` | Qué versión de las condiciones aceptó cada cuenta de secretaría y cuándo. |
| `busquedas_delegacion` | Búsquedas de representante de cada móvil, para el límite de 30 cada 10 minutos. Sin acceso directo desde la app. |
| `usos_ia` | Usos de la IA por asamblea, para el límite de 10 por hora. Sin acceso directo desde la app. |

Sin sesión no se ve nada; la secretaría solo ve su asociación y cada socio solo su fila.

## Cómo ejecutarla en local

Requisitos: Node.js 20.6 o superior, Git y una cuenta gratuita de Supabase.

1. Clona el repositorio e instala las dependencias:

   ```bash
   git clone https://github.com/crealulab/asamblea-en-vivo.git
   cd asamblea-en-vivo
   npm install
   ```

2. Crea un proyecto en Supabase (región UE) y copia la plantilla de claves: `cp .env.example .env`. Rellénala con los valores de Supabase › Project Settings › API Keys (ver [Variables de entorno](#variables-de-entorno)).
3. Prepara la base de datos: aplica las 15 [migraciones en orden](#migraciones-en-orden) y el `seed.sql`.
4. En Supabase › **Authentication**:
   - **Sign In / Providers**: activa **Allow anonymous sign-ins** (los móviles de los socios) y deja **Confirm email** activado.
   - **Rate Limits**: sube **Rate limit for anonymous users** a **200** por hora (en la sala todos los móviles comparten la IP del wifi).
   - **URL Configuration**: **Site URL** = la dirección publicada; en **Redirect URLs**, esa dirección con `/**` y `http://localhost:5173/**`.
5. Crea la cuenta de prueba y comprueba la seguridad:

   ```bash
   npm run crear-cuenta-demo    # crea la secretaría de prueba
   npm run comprobar-supabase   # 35 comprobaciones de datos y reglas de seguridad
   ```

6. Arranca la app: `npm run dev` y abre <http://localhost:5173>.

Otros comandos:

```bash
npm test            # tests unitarios (Vitest)
npm run lint        # revisión del código (oxlint)
npm run build       # compila para producción en dist/
npm run capturas    # con la app arrancada, regenera las capturas del manual
npm run iconos      # regenera los iconos de la app instalable
node scripts/grabar-video.mjs grabar --reiniciar --reiniciar-al-final   # graba la demo (borra las asambleas de prueba)
node scripts/grabar-video.mjs montar                                    # monta el MP4 (sin ffmpeg)
```

Las pruebas manuales de cada hito están en [docs/PRUEBAS.md](docs/PRUEBAS.md).

**Ciclo de una asamblea**: crear (borrador) → **Censo y códigos › Marcar como convocada** → enviar la convocatoria; los socios ya pueden delegar desde el móvil → el día de la asamblea, **Sala › Abrir el registro de asistencia** → constituir, votar, finalizar → acta.

### Migraciones en orden

En Supabase › **SQL Editor** › **New query**, pega cada archivo y pulsa **Run** (debe decir «Success. No rows returned»). Si avisa de una «destructive operation», es por un cambio de política o de función: confirma con **Run query**.

| # | Archivo | Hito |
| --- | --- | --- |
| 1 | `supabase/migrations/20261216000000_esquema_inicial.sql` | 3 · tablas y RLS |
| 2 | `supabase/migrations/20261216000100_permisos.sql` | 3 · permisos de los roles de la API |
| 3 | `supabase/seed.sql` | 3 · asociación ficticia El Olivar con 20 socios |
| 4 | `supabase/migrations/20261217000000_entrada_socio.sql` | 8 · entrada del socio con código |
| 5 | `supabase/migrations/20261217010000_quorum.sql` | 9 · quórum y segunda convocatoria |
| 6 | `supabase/migrations/20261217020000_delegaciones.sql` | 10 · delegaciones con límite |
| 7 | `supabase/migrations/20261217030000_votacion.sql` | 11 · votación en vivo |
| 8 | `supabase/migrations/20261217040000_acta.sql` | 12 · finalizar y acta |
| 9 | `supabase/migrations/20261217120000_marca_asociacion.sql` | 16 · logo y temática |
| 10 | `supabase/migrations/20261218090000_privacidad_y_pulido.sql` | 15 · límite de IA, derechos RGPD, reiniciar demo |
| 11 | `supabase/migrations/20261218120000_alta_asociaciones.sql` | 17 · alta autónoma |
| 12 | `supabase/migrations/20261218130000_logos_lectura_propia.sql` | 17 · guardar el logo propio |
| 13 | `supabase/migrations/20261218140000_mejoras_hackathon.sql` | 18 · ensayo, turno de palabra, acta verificable |
| 14 | `supabase/migrations/20261222090000_delegacion_movil.sql` | 19 · delegar desde el móvil |
| 15 | `supabase/migrations/20261222110000_registro_separado.sql` | 19 · convocar sin abrir el registro |

Si vuelves a ejecutar `seed.sql`, la asociación de ejemplo pierde la marca de demostración: para dejarla como al principio usa **Configuración › Reiniciar demostración**.

### Variables de entorno

Solo los nombres; los valores nunca van al repositorio (`.env` está en `.gitignore`).

| Variable | Dónde | Para qué |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `.env` y Netlify | Dirección del proyecto de Supabase (pública) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `.env` y Netlify | Clave publicable de Supabase (pública por diseño) |
| `SUPABASE_SECRET_KEY` | solo `.env` local | Scripts de administración. Nunca con prefijo `VITE_` ni en Netlify |
| `BREVO_API_KEY` | solo Netlify (secreta) | Envío de la convocatoria por email |
| `REMITENTE_EMAIL` | solo Netlify | Remitente verificado en Brevo, escrito exactamente igual |
| `IA_API_KEY`, `IA_API_URL`, `IA_MODELO` | solo Netlify (secretas) | Redacción opcional con IA ([hito 14](docs/manual/17-hito-14.md)) |
| `VITE_IA_ACTIVA` | `.env` y Netlify | `1` para enseñar el botón de IA |

### Publicar una nueva versión

```powershell
npm run build
npx netlify-cli@latest deploy --prod --dir dist
```

La primera vez hay que iniciar sesión en Netlify y enlazar la carpeta (capítulo 8 del manual). `npm run build` solo usa las variables `VITE_`; la clave secreta nunca entra en `dist`. Si cambias una variable en Netlify, **vuelve a publicar**: las funciones solo la leen al desplegar.

### Correo: lo que hay que configurar una vez

| Correo | Lo envía | Configuración |
| --- | --- | --- |
| Convocatoria con el código de cada socio | Función de Netlify → Brevo (API) | `BREVO_API_KEY` (clave API `xkeysib-…`) y `REMITENTE_EMAIL` en Netlify. En Brevo › Seguridad › IP autorizadas, **desactivar el bloqueo para claves API**: Netlify envía desde IP que cambian |
| Confirmar el alta y recuperar la contraseña | Supabase Auth | Supabase › Authentication › SMTP Settings con el SMTP de Brevo (`smtp-relay.brevo.com:587`, clave **SMTP** `xsmtpsib-…`). El correo de serie de Supabase solo envía unos 2 por hora. En URL Configuration, «Redirect URLs» con `https://asamblea-en-vivo.netlify.app/**` |

Si Brevo rechaza una convocatoria, la app dice la causa (IP, clave, remitente o cuenta) y Brevo › Transaccional › Registros enseña el detalle. Si una clave se pega por error en un chat o en una captura, **se borra en Brevo, se genera otra y se cambia** donde corresponda. Detalle en el [capítulo 23 del manual](docs/manual/23-hito-19.md).

## Cuentas de prueba

| Rol | Correo | Contraseña | Asociación |
| --- | --- | --- | --- |
| Secretaría | secretaria@example.com | Demo-Asamblea-2026 | Asociación Vecinal El Olivar (ficticia) |

Cuenta y datos ficticios, solo para la demostración. Los socios no tienen cuenta: entran con el QR y un código personal que se genera en cada asamblea. Una asociación nueva no necesita esta cuenta: se da de alta sola en `/alta`. En la demo, el **modo ensayo** simula llegadas, delegaciones, votos y peticiones de palabra, y nunca se envían correos.

## Cumplimiento legal

- **Ley Orgánica 1/2002 de asociaciones** (art. 12): quórum de un tercio en primera convocatoria, cualquier número en segunda, mayoría simple y mayoría cualificada (más de la mitad de presentes y representados) para modificar estatutos, disolver, disponer de bienes y remunerar a la junta. Son los valores por defecto: cada asociación los adapta a sus estatutos.
- **Acta**: asistentes, quórum, convocatoria, orden del día, resultados y acuerdos. Una vez definitiva no se puede cambiar (huella SHA-256 y disparadores); se rectifica con otra. Cualquiera puede verificarla con su QR.
- **RGPD y LOPDGDD**:
  - minimización: sin DNI, teléfono ni dirección;
  - voto secreto real: la opción se borra al cerrar;
  - derechos de acceso, portabilidad y supresión (anonimizar);
  - contrato de encargado del tratamiento (art. 28) en las condiciones, con la versión aceptada guardada;
  - subencargados en la UE (Supabase, Brevo) y la IA opcional avisada como transferencia internacional;
  - información de privacidad (`/privacidad`) como plantilla para completar;
  - Inter servida desde la app, para no mandar la IP de los socios a Google.
- **Categorías especiales** (art. 9 RGPD): la app avisa de no guardarlas. Si la asociación es religiosa, política o sindical, pertenecer a ella ya lo es.

## Accesibilidad

- Diseño *mobile-first*, botones grandes y textos con contraste AA (4,5:1) en los 5 temas.
- Navegable con teclado, con «Saltar al contenido», etiquetas y avisos `aria-live`.
- Las animaciones respetan `prefers-reduced-motion`.
- **Lighthouse (móvil): Accesibilidad 100** en la portada y en la entrada del socio.

## Vídeo

Demostración de 2:37 con subtítulos, en 1920x1080, con música de fondo original generada por código (`scripts/musica-fondo.mjs`; también hay versión sin música). Cuenta:

- «Marcar como convocada» y el código personal (tarjeta y email);
- la delegación desde el móvil paso a paso;
- la entrada por QR;
- el modo ensayo;
- las delegaciones;
- la votación secreta;
- el resultado;
- el turno de palabra con cronómetro;
- el acta, que se escribe con lo registrado y no graba la sesión;
- su verificación.

El MP4 está fuera del repositorio (`../asamblea-en-vivo-video/`). La narración para ponerle voz está en [docs/video/narracion.md](docs/video/narracion.md) y el guion en [docs/guion-demo.md](docs/guion-demo.md).

## Estado

| Hito | Descripción |
| --- | --- |
| 1 | Esqueleto del proyecto e identidad visual |
| 2 | Motor de reglas (quórum y mayorías) con tests |
| 3 | Base de datos en Supabase y datos ficticios |
| 4 | Inicio de sesión de la secretaría y configuración |
| 5 | Despliegue en Netlify |
| 6 | Crear asamblea y orden del día |
| 7 | Importar censo desde CSV, códigos personales y tarjetas |
| 8 | QR de la sala y entrada del socio con código |
| 9 | Panel de quórum en tiempo real y segunda convocatoria |
| 10 | Voto delegado con límite |
| 11 | Votación en vivo |
| 12 | Acta automática y PDF |
| 13 | Historial |
| 14 | Acta redactada con IA (opcional) |
| 15 | Pulido para la demo |
| 16 | Personalización por asociación: logo y temática |
| 17 | Alta autónoma de asociaciones y app instalable |
| 18 | Modo ensayo, turno de palabra, resultados animados y acta verificable con QR |
| 19 | Delegar el voto desde el móvil, censo permanente (página Socios), convocatoria por email y «Marcar como convocada» separado de abrir el registro |

Los 19 hitos están hechos y publicados (versión `v1.0.2`).

## Próxima versión

### Grabar la sesión y redactar el acta con la transcripción

Un botón **Grabar sesión** en la sala (móvil u ordenador) grabaría solo audio, en trozos de 2 minutos, y cada trozo se transcribiría con IA mientras la asamblea sigue. Como la app sabe a qué hora empezó cada punto y cada votación, repartiría la transcripción por puntos del orden del día, y la IA rellenaría las «Deliberaciones» del borrador. Los datos exactos (asistentes, delegaciones, votos, mayorías) seguirían saliendo de la base de datos, no de la grabación.

Requisitos antes de construirlo:

- **Aviso a los asistentes**: la voz es un dato personal. Un aviso visible en la pantalla grande y en los móviles («Esta sesión se graba para redactar el acta») y una línea en la información de privacidad, con la base jurídica (interés legítimo de la asociación en documentar la asamblea, art. 6.1.f RGPD, o lo que digan sus estatutos).
- **Borrado del audio y de la transcripción** al marcar el acta como definitiva: el acta es lo que se conserva.
- **Encargado del tratamiento**: el proveedor de transcripción (por ejemplo OpenAI, Whisper o gpt-4o-transcribe) en el contrato de encargado y en la lista de subencargados de las condiciones.
- **Transferencia internacional**: si el proveedor está en EE. UU., con las garantías del art. 46 RGPD o el Marco de Privacidad de Datos UE-EE. UU.; o un proveedor con servidores en la UE.
- **Coste aproximado**: unos 0,006 € por minuto de audio, unos 0,40 € por asamblea de una hora, más la redacción del acta (céntimos).

### Correo a escala

Hoy hay **una sola cuenta de Brevo para toda la app**: la configura quien despliega la app (no cada asociación). Cada correo sale del remitente verificado (`REMITENTE_EMAIL`) con el **nombre de la asociación**, y «responder a» lleva el email de la secretaría que lo envía, así que las respuestas de los socios le llegan a ella. El plan gratuito de Brevo permite **300 correos al día entre todas las asociaciones juntas**: suficiente para empezar. Con más asociaciones hará falta un plan de pago y un **dominio propio verificado** (SPF y DKIM) como remitente, para que los correos no acaben en spam.
