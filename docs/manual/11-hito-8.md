# 11. Hito 8: QR de la sala y entrada del socio

**Objetivo**: que la secretaría abra el registro y proyecte un QR en la sala, y que cada socio, con su móvil, escanee el QR y escriba el código de su tarjeta para quedar **registrado como presente**. La secretaría ve en directo quién llega, sin recargar.

![Pantalla para proyectar con el QR](img/hito8-2-proyectar.jpg)

## 11.1 Conceptos nuevos de este hito

| Concepto | Qué es, en llano |
| --- | --- |
| **Sesión anónima** | Supabase Auth puede crear un usuario «sin nombre»: no pide email ni contraseña, pero le da al móvil un identificador (`auth.uid()`) que dura mientras no se borren los datos del navegador. Así el socio no necesita cuenta y la base de datos sabe qué móvil es cada uno. |
| **Función `security definer`** | Una función SQL que se ejecuta con los permisos de quien la creó, no de quien la llama. El socio no puede tocar las tablas, pero sí llamar a la función, que hace las comprobaciones y escribe por él. Es como una ventanilla: no entras al archivo, pero el funcionario busca tu ficha. |
| **`search_path` vacío** | Postgres busca las tablas en una lista de esquemas (`search_path`). Si alguien pudiera crear una tabla falsa con el mismo nombre en otro esquema, una función `security definer` podría usarla por error. Con `set search_path = ''` y nombres completos (`public.participantes`) eso no puede pasar. |
| **RPC** | *Remote Procedure Call*: llamar a una función de la base de datos desde el navegador. En Supabase: `supabase.rpc('registrar_asistencia', { p_token, p_codigo })`. |
| **Realtime** | Supabase avisa al navegador cuando cambia una fila (`postgres_changes`). La sala y la pantalla proyectada se actualizan solas cuando alguien llega. Respeta RLS: solo recibes avisos de filas que puedes ver. |
| **QR y `qrcode.react`** | Un QR es una dirección web dibujada en cuadritos. `qrcode.react` lo dibuja como SVG (nítido a cualquier tamaño) a partir de un texto: `<QRCodeSVG value={url} />`. |
| **Limitación de intentos** | Contar los fallos y bloquear un rato al que falla mucho, para que nadie pueda probar códigos al azar. |

## 11.2 Los archivos de este hito

```text
supabase/migrations/
└── 20261217000000_entrada_socio.sql   ← SQL: tabla intentos_acceso y 3 funciones security definer
src/
├── lib/
│   ├── entrada.ts (+ .test.ts)        ← funciones puras: limpiar y comprobar el código, mensajes de error, URL del QR
│   └── asistencia.ts (+ .test.ts)     ← resumen de asistencia (puro) y hook useAsistentes con Realtime
├── paginas/
│   ├── Proyectar.tsx                  ← página: pantalla grande con QR y contador
│   ├── admin/SalaAsamblea.tsx         ← página: abrir registro, lista de asistencia, liberar códigos
│   ├── admin/EditarAsamblea.tsx       ← (cambia) botón «Sala, QR y asistencia →»
│   └── socio/EntradaSocio.tsx         ← página del móvil: formulario del código
├── router.tsx                         ← (se sustituye) rutas /admin/…/sala, /proyectar/:id, /a/:token
└── paginas/Marcador.tsx               ← (se borra) era un marcador provisional
```

## 11.3 Ajustes en Supabase (los hace la persona dueña del proyecto)

### a) Activar las sesiones anónimas

**Authentication** (menú izquierdo) › **Sign In / Providers** › en la parte de ajustes de usuario, activa **Allow anonymous sign-ins** y pulsa **Save changes**.

### b) Subir el límite de sesiones anónimas

**Authentication** › **Rate Limits**. La página muestra varias casillas: correos, SMS, refresco de tokens, verificaciones… La que hay que cambiar es **Rate limit for anonymous users** («Number of anonymous sign-ins that can be made per hour per IP address»). Viene con **30**: cámbiala a **200** y guarda al final de la página. No toques las demás.

¿Por qué? En la sala todos los móviles usan el mismo wifi y salen a internet con **la misma IP**. Con 30, el socio número 31 no podría entrar.

### c) Ejecutar la migración

**SQL Editor** › **New query**. Abre `supabase/migrations/20261217000000_entrada_socio.sql` en el Bloc de notas, **Ctrl+A** y **Ctrl+C**, pega en el editor con **Ctrl+V** y pulsa **Run**.

![Migración ejecutada](img/hito8-supabase-migracion-ok.png)

Debe salir **«Success. No rows returned»**. Comprueba que la primera línea empieza por **dos** guiones (`-- ====`): si al pegar se pierde uno, sale `syntax error at or near "-"`. No se ha ejecutado nada; añade el guion y vuelve a pulsar Run.

## 11.4 La base de datos: `20261217000000_entrada_socio.sql`

**Tipo**: SQL (PL/pgSQL).

### La tabla de intentos

```sql
create table public.intentos_acceso (
  asamblea_id uuid not null references public.asambleas (id) on delete cascade,
  auth_uid uuid not null,
  fallos integer not null default 0,
  bloqueado_hasta timestamptz,
  primary key (asamblea_id, auth_uid)
);
alter table public.intentos_acceso enable row level security;
revoke all on public.intentos_acceso from anon, authenticated;   -- nadie la toca desde fuera
```

### `registrar_asistencia`: la ventanilla

```sql
create function public.registrar_asistencia(p_token text, p_codigo text)
returns jsonb
language plpgsql
security definer          -- se ejecuta con permisos del propietario
set search_path = ''      -- nombres siempre completos: public.tabla
```

Por orden, comprueba:

1. Que hay sesión (`auth.uid()` no es nulo).
2. Que el token del QR es de una asamblea, y que está **convocada** o **en curso**.
3. Si este móvil ya estaba registrado, lo devuelve sin pedir el código otra vez.
4. Si el móvil está bloqueado por fallos, responde `demasiados_intentos`.
5. Limpia el código (`upper` y quita lo que no sea letra o número) y lo busca.
6. Si no existe, suma un fallo. Al 5.º, bloquea 15 minutos.
7. Si existe pero ya lo usó otro móvil, responde `codigo_ya_usado`.
8. Si todo está bien, marca al participante como presente, guarda su móvil (`auth_uid`) y la hora, borra los fallos y anota `asistencia_registrada` en el registro.

Devuelve siempre un JSON (`{ ok: true, nombre, derecho_voto }` o `{ ok: false, error }`) en vez de lanzar errores, porque si la función fallara con una excepción, Postgres desharía también el contador de fallos.

### Permisos

```sql
grant execute on function public.info_asamblea_por_token(text) to anon, authenticated, service_role;
grant execute on function public.registrar_asistencia(text, text) to authenticated, service_role;
```

`info_asamblea_por_token` (título, fecha, lugar, asociación y estado; nada de socios) la puede llamar cualquiera, porque se muestra antes de escribir el código. Registrarse exige sesión, aunque sea anónima.

## 11.5 El código de la app

### `src/lib/entrada.ts` — funciones puras con tests

```ts
export function problemaCodigo(texto: string): string | null {
  const codigo = normalizarCodigo(texto)            // «abc 234» → «ABC234»
  if (codigo.length === 0) return 'Escribe el código de tu tarjeta.'
  if (codigo.length !== LONGITUD_CODIGO) return `El código tiene ${LONGITUD_CODIGO} caracteres (letras y números).`
  const raro = [...codigo].find((c) => !ALFABETO_CODIGO.includes(c))
  if (raro) return `El código no lleva «${raro}». …`
  return null
}
```

Se comprueba en el móvil **antes** de enviar: si alguien escribe un 0 en vez de una O, no gasta un intento.

`mensajeRegistro` traduce cada error de la base de datos a una frase clara («Te quedan 4 intentos», «Espera 15 minutos…»).

### `src/lib/asistencia.ts` — hook con Realtime

```ts
const canal = supabase
  .channel(`asistencia-${asambleaId}`)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'participantes', filter: `asamblea_id=eq.${asambleaId}` }, () => {
    void recargar()          // cambia algo → vuelve a leer la lista
  })
  .subscribe()
return () => { void supabase.removeChannel(canal) }   // al salir de la página, se da de baja
```

Lo usan la sala y la pantalla proyectada: las dos se actualizan solas.

### `EntradaSocio.tsx` — la página del móvil

```ts
if (!sesionAnonima) {
  const { error } = await supabase.auth.signInAnonymously()   // crea la sesión anónima solo al enviar
}
const { data } = await supabase.rpc('registrar_asistencia', { p_token: token, p_codigo: codigo })
```

- Al abrir la página, `info_asamblea_por_token` muestra de qué asamblea se trata, sin necesidad de sesión.
- Si el móvil ya tiene sesión anónima, `mi_asistencia` comprueba si ya estaba registrado y no vuelve a pedir el código.
- Si el navegador tiene una sesión de **secretaría**, avisa en vez de mezclarla con la del socio.

### `SalaAsamblea.tsx` y `Proyectar.tsx`

- **Abrir el registro** cambia la asamblea de `borrador` a `convocada` y lo anota en `registro_eventos`.
- **Liberar código** pide confirmación en la misma fila («¿Seguro? Pulsa otra vez») y luego borra el `auth_uid` del participante: el socio puede volver a entrar con el mismo código desde otro móvil.
- `Proyectar` dibuja el QR con `<QRCodeSVG value={url} size={380} level="M" />`. La URL es `origen/a/TOKEN`: la dirección desde la que se abre la pantalla, más el token de la asamblea.

## 11.6 Paso a paso

```powershell
npm install qrcode.react@^4.2.0
```

Crea los archivos del apartado 11.2, borra `src/paginas/Marcador.tsx` y comprueba:

```powershell
npx tsc -b
npm run lint
npm test
npm run build
```

Esperado: **11 archivos y 83 tests** en verde y `✓ built`. Después haz los tres ajustes de Supabase (apartado 11.3) y publica:

```powershell
npx netlify-cli@latest deploy --prod --dir dist
```

## 11.7 Probar con dos «dispositivos» en el mismo ordenador

```powershell
npm run dev -- --host
```

- **http://localhost:5173** hace de ordenador de la secretaría (con su sesión).
- **http://127.0.0.1:5173** hace de **móvil del socio**. Para el navegador es otro sitio, así que no comparte la sesión de secretaría.

**1. Abrir el registro.** Abre la «Asamblea Extraordinaria de prueba (ficticia)» y pulsa **Sala, QR y asistencia →**.

![Enlace a la sala](img/hito8-0-enlace-sala.jpg)

Sale en **Borrador** con 0 de 22. Pulsa **Abrir el registro de asistencia**: pasa a **Convocada**.

![Sala en borrador](img/hito8-1-sala-borrador.jpg)

![Registro abierto](img/hito8-1-registro-abierto.jpg)

**2. Pantalla para proyectar.** **Abrir la pantalla para proyectar ↗**: QR grande, los pasos 1-2-3, «0 de 22 registrados» y la dirección `/a/TOKEN` debajo (captura del principio del capítulo). Apunta el token.

**3. Navegador con sesión de secretaría.** Abre `http://localhost:5173/a/TOKEN`: avisa de que hay una sesión de secretaría. No pulses cerrar sesión.

![Aviso de sesión de secretaría](img/hito8-3-aviso-secretaria.jpg)

**4. El móvil del socio.** Abre `http://127.0.0.1:5173/a/TOKEN`: título de la asamblea y formulario.

![Formulario del socio](img/hito8-4-movil-formulario.jpg)

Escribe `ABC230`: «El código no lleva «0»…» (no gasta intento). Escribe `AAAAAA`: «Ese código no es de esta asamblea… Te quedan 4 intentos.»

![Código con un cero](img/hito8-4-codigo-con-cero.jpg)

![Código falso](img/hito8-4-codigo-falso.jpg)

**5. Registrarse.** Copia el código del socio 001 de la tabla de **Censo y códigos** y escríbelo en minúsculas y con espacio: «Asistencia registrada · Hola, Ana Robles Prieto · Tienes derecho a voto». Recarga: sigue registrada sin pedir el código.

![Asistencia registrada](img/hito8-5-registrada.jpg)

**6. Tiempo real.** Sin recargar, la sala y la pantalla proyectada ya ponen **1 de 22**. La sala muestra a Ana con su hora de llegada.

![Sala en tiempo real](img/hito8-6-sala-tiempo-real.jpg)

**7. Código usado y bloqueo.** Desde otra sesión anónima (otro navegador, una ventana privada o un script):

- El código de Ana responde `codigo_ya_usado` («Este código ya se ha usado en otro móvil…»).
- Cinco códigos falsos seguidos: el 5.º responde `demasiados_intentos` (15 minutos).
- Registra al socio 018 (sin voto): la sala pasa a **2 de 22** y «1 de 19 con derecho a voto».

![Proyección con 2 registrados](img/hito8-7-proyectar-2.jpg)

**8. Liberar un código.** En la sala, **Liberar código** de Ana: pide «¿Seguro? Pulsa otra vez». Al pulsar otra vez, Ana vuelve a «No ha llegado». En 127.0.0.1, al recargar vuelve a pedir el código. Escríbelo y entra de nuevo.

![Confirmación en la fila](img/hito8-8-liberar-confirmar.png)

![Ana registrada de nuevo](img/hito8-8-ana-de-nuevo.jpg)

**9. Registro.** En `registro_eventos` hay filas `registro_abierto`, `asistencia_registrada` y `asistencia_anulada`.

**10. Web pública.** En `https://asamblea-en-vivo.netlify.app/a/TOKEN`, sin iniciar sesión, salen el título y el formulario.

## 11.8 Problemas frecuentes

| Síntoma | Causa | Solución |
| --- | --- | --- |
| «El acceso de socios no está activado todavía» (`Anonymous sign-ins are disabled`) | No se activaron las sesiones anónimas. | Apartado 11.3 a). |
| `Could not find the function public.info_asamblea_por_token` | La migración no se ha ejecutado (o falló). | Apartado 11.3 c). Si acabas de ejecutarla, espera un minuto. |
| `syntax error at or near "-"` en la línea 1 | Al pegar se perdió un guion del comentario. | Que la línea 1 empiece por `--`. Vuelve a pulsar Run. |
| `permission denied for function registrar_asistencia` | Se llama sin sesión (rol `anon`). | La app abre la sesión anónima antes de llamar. Si lo pruebas a mano, llama antes a `signInAnonymously()`. |
| «En este navegador hay abierta una sesión de secretaría» | Abres el enlace del socio en el mismo navegador donde está la secretaría. | Usa otro navegador, una ventana privada o, en pruebas, `127.0.0.1` en vez de `localhost`. |
| El QR de `localhost` no abre nada en el móvil | `localhost` es «este mismo aparato»: en el móvil apunta al propio móvil. | Proyecta desde la web publicada (Netlify). En pruebas con el móvil real usa `npm run dev -- --host` y la IP de red que muestra Vite. |
| A partir del socio 31 nadie más puede entrar | Límite de 30 sesiones anónimas por hora y por IP. | Apartado 11.3 b): súbelo a 200. |
| «Demasiados códigos incorrectos» | 5 fallos seguidos en ese móvil. | Esperar 15 minutos, o que la secretaría compruebe la tarjeta. |
| La sala no se actualiza sola | La tabla no está en la publicación de Realtime, o se perdió la conexión. | La migración del hito 3 añade las tablas a `supabase_realtime`. Recarga la página. |

## 11.9 Lista de comprobación final

- [ ] `npx tsc -b`, `npm run lint`, `npm test` (11 archivos, 83 tests) y `npm run build` sin errores.
- [ ] Sesiones anónimas activadas y límite a 200 por hora.
- [ ] Migración ejecutada («Success. No rows returned»).
- [ ] Abrir el registro pasa la asamblea a Convocada.
- [ ] La pantalla para proyectar muestra el QR y el contador.
- [ ] El móvil rechaza «0» sin gastar intento y cuenta los intentos con códigos falsos.
- [ ] El código correcto registra al socio, y al recargar sigue registrado.
- [ ] La sala y la proyección se actualizan sin recargar.
- [ ] Código usado en otro móvil → `codigo_ya_usado`; 5 fallos → bloqueo.
- [ ] Liberar código funciona y el socio puede volver a entrar.
- [ ] Publicado en Netlify; `/a/TOKEN` muestra el formulario sin sesión.
- [ ] `git status` no muestra `.env` ni `.netlify/`.

## 11.10 Guardar en GitHub

```powershell
git status
git add .
git commit -m "Hito 8: QR de la sala y entrada del socio con código"
git push origin main
```
