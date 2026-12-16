# 6. Hito 3: base de datos en Supabase

**Objetivo**: tener una base de datos en internet donde guardar asociaciones, socios, asambleas, votos y actas, con reglas de seguridad que impidan que nadie vea o toque lo que no le corresponde. Y llenarla con datos **ficticios** para probar.

**Resultado**: 10 tablas en Supabase, una asociación inventada con 20 socios, una asamblea de ejemplo, una cuenta de prueba para la secretaría y una comprobación automática de la seguridad.

![Las 10 tablas en el Table Editor](img/supabase-tablas.jpg)

## 6.1 Conceptos nuevos de este hito

| Concepto | Qué es |
| --- | --- |
| **Base de datos** | Un sitio donde se guardan datos de forma ordenada y permanente, para que no se pierdan al cerrar el navegador. |
| **PostgreSQL (Postgres)** | El programa de base de datos que usa Supabase. Muy usado y gratuito. |
| **Supabase** | Un servicio en internet que nos da un Postgres ya instalado, más inicio de sesión (Auth), tiempo real (Realtime) y una API para hablar con él desde la app. |
| **Tabla** | Como una hoja de cálculo: columnas fijas (nombre, apellidos…) y una fila por cada elemento (un socio, una asamblea…). |
| **SQL** | El lenguaje para crear tablas y leer o escribir datos. `create table` crea, `insert` añade, `select` lee, `delete` borra. |
| **Clave primaria (`primary key`)** | La columna que identifica cada fila sin repetirse (aquí, `id`). |
| **Clave foránea (`references`)** | Una columna que apunta a otra tabla. `socios.asociacion_id` dice a qué asociación pertenece cada socio. |
| **`uuid`** | Un identificador aleatorio de 36 caracteres, imposible de adivinar (`00924953-1ec8-…`). |
| **RLS (Row Level Security)** | Seguridad **por filas**: Postgres decide, fila a fila, quién puede verla o cambiarla. Es lo que hace que la clave publicable sea segura. |
| **Política (`policy`)** | Cada regla de RLS. Por ejemplo: «la secretaría ve los socios de su asociación». |
| **Disparador (`trigger`)** | Código que Postgres ejecuta solo cuando ocurre algo (por ejemplo, antes de modificar un acta). |
| **Semilla (seed)** | Datos de ejemplo para probar. |
| **Variable de entorno (`.env`)** | Un archivo con claves y direcciones que **no** se sube a GitHub. |

💡 **Por qué la seguridad va en la base de datos y no en la app**: la app se ejecuta en el navegador del usuario, y cualquiera puede abrir las herramientas del navegador (`F12`) y hablar directamente con Supabase. Si la seguridad estuviera solo en los botones de la app, bastaría con saltárselos. Con RLS, aunque alguien lo intente, Postgres no le devuelve nada.

## 6.2 Crear el proyecto en Supabase

💡 Usa **Edge** (o Chrome) para todo este capítulo. El navegador integrado en la app de Claude no tiene acceso al portapapeles de Windows y no deja copiar las claves.

### Paso 1. Entrar en Supabase

1. Abre <https://supabase.com> en Edge.
2. Pulsa **Start your project** (arriba a la derecha).
3. Pulsa **Continue with GitHub** e inicia sesión con la cuenta `crealulab`. La primera vez GitHub pide autorizar a Supabase: pulsa **Authorize**.
4. Llegarás a la página **Your organizations**, vacía.

### Paso 2. Crear la organización (solo la primera vez)

Una organización es la «carpeta» que agrupa los proyectos y la facturación.

1. Pulsa **New organization**.
2. *Name*: borra el texto que viene (`crealulab's Org`) y escribe `CreaLu`.
3. *Plan*: deja **Free - $0/month**.
4. *Who is this org for?*: **Personal**. *What are you building?* y *Do you know how to code?* son opcionales: puedes dejarlas vacías.
5. Baja y pulsa **Create organization**.

![Formulario de nueva organización](img/supabase-nueva-organizacion.jpg)

### Paso 3. Crear el proyecto

Supabase abre solo el formulario **Create a new project**.

1. *Organization*: comprueba que pone **CreaLu (FREE)**.
2. *GitHub (optional)*: no lo toques.
3. *Project name*: borra `crealulab's Project` y escribe `asamblea-en-vivo`.
4. *Database password*: pulsa el enlace **Generate a password** (debajo del campo). Pulsa el icono de copiar que aparece dentro del campo y **pégala en tu gestor de contraseñas**. Es la contraseña de Postgres: la app no la usa, pero Supabase no la vuelve a enseñar.
5. *Region*: por defecto pone «Europe», que es genérica. Pulsa el desplegable, baja hasta *Specific regions* y elige **Central EU (Frankfurt)** `eu-central-1`, para que los datos se queden en la UE (RGPD).
6. *Data access*: deja lo que viene (solo **Enable Data API** marcado; las otras dos casillas sin marcar). Por dejar sin marcar *Grant API access to new tables automatically* necesitaremos el archivo de permisos del apartado 6.5.2.
7. Pulsa **Create new project**.

![Región Central EU (Frankfurt) y Data access](img/supabase-nuevo-proyecto.jpg)

⚠️ Nunca hagas una captura con la contraseña visible.

8. Espera un par de minutos. Cuando termine, la portada del proyecto muestra **STATUS: Healthy**, la dirección del proyecto con un botón **Copy** y, a la derecha, *Primary Database · Central EU (Frankfurt)*.
9. Si aparece una ventanita «Help improve Supabase», puedes pulsar **Skip**.

![Portada del proyecto: dirección, estado Healthy y región](img/supabase-portada-proyecto.jpg)

## 6.3 Las claves del proyecto

La app necesita tres datos. Así se encuentran:

1. **Project URL**: en la portada del proyecto, debajo del nombre (`https://xxxxxxxxxxxx.supabase.co`). Pulsa **Copy** para copiarla.
2. **Publishable key**: en la barra de la izquierda, abajo, pulsa el engranaje **Project Settings** y luego **API Keys**. En el apartado *Publishable key*, fila *default*, pulsa el icono de copiar que hay junto a `sb_publishable_…`.
3. **Secret key**: en la misma página, más abajo, apartado *Secret keys*, fila *default*. Pulsa el icono de copiar **sin pulsar el ojo**: así la clave no aparece en pantalla.

![Página de API Keys: publishable visible, secret sin mostrar](img/supabase-api-keys.jpg)

| Clave | Empieza por | Dónde se usa | ¿Se puede compartir? |
| --- | --- | --- | --- |
| **Publishable key** | `sb_publishable_` | En la app (navegador) | Sí. Es pública por diseño: la seguridad la pone RLS. |
| **Secret key** | `sb_secret_` | Solo en scripts de tu ordenador | **No, nunca.** Se salta todas las reglas RLS: quien la tenga puede leer y borrar todo. |

💡 Supabase avisa de que las claves antiguas (`anon` y `service_role`) se retiran en 2027. Por eso usamos ya las nuevas.

## 6.4 Instalar la librería de Supabase

```powershell
cd C:\Users\Lu\Documents\GitHub\asamblea-en-vivo
```

```powershell
npm install @supabase/supabase-js@^2.120.1
```

Y dos comandos nuevos en `package.json`:

```powershell
npm pkg set "scripts.crear-cuenta-demo=node --env-file=.env scripts/crear-cuenta-demo.mjs" "scripts.comprobar-supabase=node --env-file=.env scripts/comprobar-supabase.mjs"
```

`node --env-file=.env` hace que Node lea las variables del archivo `.env` antes de ejecutar el script (necesita Node 20.6 o superior).

## 6.5 Los archivos de este hito

```text
asamblea-en-vivo/
├── supabase/
│   ├── migrations/
│   │   ├── 20261216000000_esquema_inicial.sql  ← tablas, seguridad y tiempo real
│   │   └── 20261216000100_permisos.sql         ← permisos de tabla (GRANT)
│   └── seed.sql                                 ← datos ficticios
├── scripts/
│   ├── datos-demo.mjs          ← correo y contraseña de la cuenta de prueba
│   ├── crear-cuenta-demo.mjs   ← crea la cuenta de la secretaría de prueba
│   └── comprobar-supabase.mjs  ← comprueba datos y seguridad
├── src/
│   ├── lib/supabase.ts         ← conexión de la app con Supabase
│   └── vite-env.d.ts           ← tipos de las variables de .env
├── .env.example                ← plantilla de .env (sin valores)
└── .env                        ← valores reales (NO se sube a GitHub)
```

### 6.5.1 `supabase/migrations/20261216000000_esquema_inicial.sql`

**Tipo**: SQL (PostgreSQL). Es el archivo más largo del hito; aquí se explican sus seis partes con trozos de ejemplo. El archivo completo está en el repositorio.

💡 El nombre empieza por la fecha y la hora (`20261216000000`) para que, si más adelante hay más archivos de cambios («migraciones»), se apliquen en orden.

**1. Tipos enumerados**: listas cerradas de valores. Postgres rechaza cualquier valor que no esté en la lista.

```sql
create type public.convocatoria as enum ('primera', 'segunda');
create type public.opcion_voto as enum ('si', 'no', 'abstencion');
```

Son los mismos valores que los tipos de TypeScript del motor de reglas (`'primera' | 'segunda'`).

**2. Tablas**. Ejemplo, la tabla de socios:

```sql
create table public.socios (
  id uuid primary key default gen_random_uuid(),
  asociacion_id uuid not null references public.asociaciones (id) on delete cascade,
  numero_socio text not null,
  nombre text not null,
  apellidos text not null,
  email text,
  derecho_voto boolean not null default true,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  unique (asociacion_id, numero_socio)
);
```

| Trozo | Significado |
| --- | --- |
| `public.socios` | La tabla `socios` dentro del esquema `public` (el que usa la app). |
| `uuid primary key default gen_random_uuid()` | Identificador aleatorio, que Postgres genera solo. |
| `references public.asociaciones (id)` | Cada socio pertenece a una asociación que tiene que existir. |
| `on delete cascade` | Si se borra la asociación, se borran sus socios. |
| `not null` | Obligatorio. `email` no lo lleva: es opcional. |
| `default true` | Valor si no se indica otro. |
| `timestamptz` / `now()` | Fecha y hora con zona horaria / el momento actual. |
| `unique (asociacion_id, numero_socio)` | No puede haber dos socios con el mismo número en la misma asociación. |
| `check (…)` | Condición que se debe cumplir (por ejemplo, que la segunda convocatoria sea después de la primera). |

Las 10 tablas:

| Tabla | Qué guarda |
| --- | --- |
| `asociaciones` | Cada asociación y sus reglas (quórum, delegaciones, plazos), con los valores de la LO 1/2002 por defecto. |
| `perfiles_secretaria` | Qué usuarios son secretaría de qué asociación. |
| `socios` | Censo maestro. Sin DNI, teléfono ni dirección (datos mínimos). |
| `asambleas` | Fecha, horas de primera y segunda convocatoria, estado y `token_qr` (el código del QR). |
| `puntos_orden` | Orden del día, mayoría de cada punto y resultado al cerrar. |
| `participantes` | **Foto del censo** para una asamblea: quién tenía derecho a voto ese día, si está presente y su código personal. |
| `delegaciones` | Quién representa a quién. `representado_id` es `unique`: cada socio delega una sola vez. |
| `votos` | Votos emitidos. En votación secreta, al cerrar se borra la opción. |
| `actas` | Libro de actas, con borrador y definitiva. |
| `registro_eventos` | Lo que pasa en la sesión, para poder justificar el acta. |

💡 **Por qué `socios` y `participantes` por separado**: el censo cambia con el tiempo (altas, bajas). Si una asamblea apuntara directamente al censo, al dar de baja a alguien cambiarían las asambleas pasadas. Copiando el censo en `participantes` al preparar cada asamblea, el pasado no cambia.

Al final de las tablas se crean **índices** (`create index`), que son como el índice de un libro: hacen rápidas las búsquedas por esas columnas.

**3. Funciones de permisos**. Ejemplo:

```sql
create function public.es_secretaria_de(p_asociacion uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles_secretaria
    where user_id = auth.uid() and asociacion_id = p_asociacion
  );
$$;
```

- Responde `true` o `false`: ¿el usuario que ha iniciado sesión es secretaría de esta asociación?
- `auth.uid()` es el identificador del usuario que hace la petición (lo pone Supabase).
- `security definer`: se ejecuta con los permisos de quien creó la función, para poder consultar `perfiles_secretaria` aunque las propias reglas RLS no lo dejaran.
- `set search_path = ''`: obliga a escribir siempre `public.tabla`, para que nadie pueda engañarla con una tabla falsa del mismo nombre.
- `$$ … $$` delimita el cuerpo de la función.

**4. Reglas de seguridad (RLS)**. Primero se activa en cada tabla:

```sql
alter table public.socios enable row level security;
```

Desde ese momento **nadie ve nada** salvo que una política lo permita. Luego, las políticas:

```sql
create policy "secretaria gestiona socios" on public.socios
  for all to authenticated
  using (public.es_secretaria_de(asociacion_id))
  with check (public.es_secretaria_de(asociacion_id));
```

| Trozo | Significado |
| --- | --- |
| `for all` | Para leer, añadir, cambiar y borrar (`select`, `insert`, `update`, `delete`). |
| `to authenticated` | Solo para quien ha iniciado sesión. |
| `using (…)` | Qué filas **existentes** puede ver o tocar. |
| `with check (…)` | Qué filas **nuevas o cambiadas** se aceptan. |

Resumen de quién ve qué:

| Quién | Qué puede hacer |
| --- | --- |
| Sin sesión | Nada. |
| Secretaría | Todo lo de **su** asociación (socios, asambleas, puntos, participantes, delegaciones, actas, registro) y leer los votos. |
| Socio con el móvil | Ver su asamblea, el orden del día, **su** fila de participante, sus delegaciones y los votos que él emitió. No puede escribir en ninguna tabla. |

**5. Disparador del acta definitiva**:

```sql
create trigger proteger_acta_definitiva
  before update or delete on public.actas
  for each row execute function public.proteger_acta_definitiva();
```

Antes de cambiar o borrar un acta, llama a una función que lanza un error si el acta ya es `definitiva`. Como en un libro de actas en papel, lo firmado no se tacha: se corrige con un acta nueva que la rectifica.

**6. Tiempo real**:

```sql
alter publication supabase_realtime add table
  public.asambleas, public.puntos_orden, public.participantes, public.delegaciones, public.votos;
```

Estas tablas avisarán a las pantallas abiertas cuando cambien (por ejemplo, el panel de quórum cuando llega alguien). Realtime respeta RLS: cada pantalla solo recibe lo que puede leer.

### 6.5.2 `supabase/migrations/20261216000100_permisos.sql`

**Tipo**: SQL (permisos). Este archivo no estaba en el plan inicial: lo añadimos para resolver un error (ver 6.13). Los ejemplos 5 a 7 del apartado 6.12 muestran cómo funciona.

La seguridad de Postgres tiene **dos capas**, y hacen falta las dos:

| Capa | Pregunta que responde | Dónde está |
| --- | --- | --- |
| **GRANT** (permiso de tabla) | ¿Este **rol** puede tocar esta tabla? | Este archivo |
| **RLS** (seguridad por filas) | De esta tabla, ¿qué **filas** puede ver o cambiar? | El esquema inicial |

Supabase tiene tres roles para la API:

| Rol | Quién es | Qué le damos |
| --- | --- | --- |
| `anon` | Cualquiera sin sesión | Nada sobre las tablas. |
| `authenticated` | Quien ha iniciado sesión (secretaría o socio con sesión anónima) | Leer y escribir; RLS decide qué filas. |
| `service_role` | Los scripts con la secret key | Todo (se salta RLS). |

```sql
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Funciones auxiliares de permisos: solo para usuarios con sesión.
revoke execute on function public.es_secretaria_de(uuid) from public, anon;
-- … (igual para las otras dos funciones)
grant execute on function public.es_secretaria_de(uuid) to authenticated, service_role;
-- …

-- Las tablas que se creen en próximos hitos recibirán los mismos permisos.
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;
```

- `grant usage on schema` deja «entrar» en el esquema `public`.
- `grant … on all tables` da permiso sobre las tablas que **ya existen**.
- `sequences` son los contadores automáticos (como el `id` de `registro_eventos`).
- `revoke execute … from public, anon` quita a quien no tiene sesión el permiso de usar las funciones de permisos.
- `alter default privileges` hace que las tablas que creemos **en el futuro** reciban estos permisos solas.

💡 Que `authenticated` pueda «escribir en todas las tablas» no significa que cualquier usuario pueda escribir cualquier cosa: RLS sigue filtrando fila a fila. Un socio con sesión no tiene ninguna política de escritura, así que no puede escribir nada.

### 6.5.3 `supabase/seed.sql`

**Tipo**: SQL (datos de ejemplo). Crea:

- La **Asociación Vecinal El Olivar (ficticia)**.
- **20 socios inventados** (`001` a `020`). Los tres últimos no tienen derecho a voto, para probar que no cuentan para el quórum.
- Una **asamblea de ejemplo** (Asamblea General Ordinaria 2027, 20 de febrero de 2027 a las 18:00 y 18:30) con **4 puntos**; el tercero, modificar los estatutos, es de mayoría cualificada.

Empieza con un `delete` de la asociación de ejemplo: así se puede volver a ejecutar sin que se dupliquen los datos.

```sql
insert into public.socios (asociacion_id, numero_socio, nombre, apellidos, email, derecho_voto) values
  ('00000000-0000-4000-8000-000000000001', '001', 'Ana', 'Robles Prieto', 'ana.robles@example.com', true),
  -- …
  ('00000000-0000-4000-8000-000000000001', '020', 'Víctor', 'Escudero Nieto', null, false);
```

💡 Los correos usan `example.com`, un dominio reservado para ejemplos: nunca llega correo a nadie.

## 6.6 Ejecutar el SQL en Supabase

1. En el menú de la izquierda, pulsa **SQL Editor** (icono `>_`). La primera vez sale un aviso «Snippets no longer save automatically»: pulsa **Understood**.
2. Pulsa **+** (*New query*), pega el contenido **entero** de `supabase/migrations/20261216000000_esquema_inicial.sql` y pulsa **Run** (o `Ctrl + Intro`).
3. Abajo, en *Results*, debe aparecer **Success. No rows returned**.

![Esquema aplicado: Success. No rows returned](img/supabase-esquema-ok.jpg)

4. Pulsa otra vez **+**, pega `supabase/migrations/20261216000100_permisos.sql` y pulsa **Run**. También debe responder **Success. No rows returned**.

![Permisos aplicados](img/supabase-permisos-ok.jpg)

5. Pulsa otra vez **+**, pega `supabase/seed.sql` y pulsa **Run**. Supabase avisa de que la consulta tiene operaciones destructivas (por el `delete`). Es lo esperado: pulsa **Run query**.

![Aviso de operación destructiva](img/supabase-aviso-destructivo.jpg)

6. Comprueba en **Table Editor** (icono de tabla) que hay **10 tablas** y que `socios` tiene **20 records**.

![La tabla socios con 20 registros](img/supabase-tabla-socios.jpg)

⚠️ El esquema solo se puede ejecutar **una vez** sobre un proyecto vacío: si lo repites, dará errores del tipo `type "convocatoria" already exists`. El `seed.sql`, en cambio, se puede repetir.

## 6.7 El archivo `.env`

**Tipo**: configuración (variables de entorno). Copia la plantilla:

```powershell
Copy-Item .env.example .env
```

```powershell
notepad .env
```

Y rellena los tres valores:

```text
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_XXXXXXXXXXXXXXXXXXXXXX_XXXXXXX
SUPABASE_SECRET_KEY=sb_secret_XXXXXXXXXXXXXXXXXXXXXX_XXXXXXXX
```

Paso a paso:

1. Con el Bloc de notas abierto, ve a Edge, a Supabase › Project Settings › API Keys.
2. Copia la **publishable key** con su icono de copiar. En el Bloc de notas, haz clic justo después de `VITE_SUPABASE_PUBLISHABLE_KEY=` y pega con `Ctrl + V`.
3. Haz lo mismo con la **Project URL** (portada del proyecto, botón **Copy**) detrás de `VITE_SUPABASE_URL=`.
4. Copia la **secret key** con su icono de copiar (sin pulsar el ojo) y pégala detrás de `SUPABASE_SECRET_KEY=`.
5. Comprueba que entre el `=` y cada valor **no hay espacios** ni comillas.
6. Guarda con `Ctrl + S`. Si el título de la ventana tenía un `*`, debe desaparecer.

Los valores de arriba son **falsos**, solo para ver el formato. Nunca copies claves reales en un manual, un chat o una captura.
- Comprueba que Git lo ignora:

```powershell
& $git check-ignore -v .env
```

Debe responder `.gitignore:…:.env  .env`. Si no responde nada, **no hagas commit**: el archivo se subiría a GitHub.

⚠️ **Nunca** pongas `VITE_` delante de la secret key: Vite mete en la web publicada todas las variables que empiezan por `VITE_`, y la clave quedaría a la vista de cualquiera.

### `.env.example`

**Tipo**: configuración (plantilla, sí se sube a GitHub, sin valores):

```text
# Copia este archivo como .env y rellena los valores de tu proyecto de Supabase
# (Supabase > Project Settings > API Keys). .env está en .gitignore: nunca se sube.

# --- Para la app (llegan al navegador: solo claves públicas) ---
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=

# --- Solo para los scripts de tu ordenador (NUNCA con prefijo VITE_) ---
# La secret key se salta la seguridad por filas: no la compartas ni la pongas en la app.
SUPABASE_SECRET_KEY=
```

## 6.8 La conexión de la app: `src/lib/supabase.ts`

**Tipo**: TypeScript (módulo que crea el cliente de Supabase)

```ts
import { createClient } from '@supabase/supabase-js'

/**
 * Cliente de Supabase para el navegador.
 * Usa la clave publicable: es pública por diseño y la seguridad la ponen las reglas RLS de la base de datos.
 * Los valores salen de .env (Vite solo expone al navegador las variables que empiezan por VITE_).
 */
const url = import.meta.env.VITE_SUPABASE_URL
const clavePublicable = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabaseConfigurado = Boolean(url && clavePublicable)

if (!supabaseConfigurado) {
  console.warn('Falta configurar Supabase: copia .env.example como .env y rellena la URL y la clave publicable.')
}

export const supabase = createClient(url ?? 'http://localhost', clavePublicable ?? 'sin-configurar')
```

- `import.meta.env.VITE_…` es como Vite lee las variables de `.env` dentro de la app.
- `createClient` crea el objeto `supabase`, que usarán las pantallas de los próximos hitos (`supabase.from('socios').select()`…).
- `supabaseConfigurado` permitirá mostrar un aviso claro si falta el `.env`, en lugar de una pantalla en blanco.
- `&&` significa «y»; `??` «si no existe, usa esto otro».

### `src/vite-env.d.ts`

**Tipo**: TypeScript (archivo de declaraciones, `.d.ts`: solo describe tipos, no se ejecuta)

```ts
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
```

Le dice a TypeScript qué variables existen en `import.meta.env`. Así, si escribes mal el nombre, el editor lo marca en rojo. El `?` indica que pueden faltar.

⚠️ Después de crear o cambiar `.env`, hay que **reiniciar** `npm run dev` (`Ctrl + C` y otra vez `npm run dev`): Vite solo lee el `.env` al arrancar.

## 6.9 Cuenta de prueba de la secretaría

Los usuarios con contraseña no se guardan en nuestras tablas, sino en el sistema de autenticación de Supabase (**Auth**). Por eso la cuenta de prueba se crea con un script que usa la API de administración (y la secret key).

### `scripts/datos-demo.mjs`

**Tipo**: JavaScript (módulo de Node.js con datos)

```js
// Datos de las cuentas de prueba. Todo es ficticio: no uses nunca estas contraseñas para nada real.
export const ASOCIACION_DEMO_ID = '00000000-0000-4000-8000-000000000001'
export const SECRETARIA_DEMO = {
  email: 'secretaria@example.com',
  password: 'Demo-Asamblea-2026',
  nombre: 'Carmen Ibarra (secretaría de prueba)',
}
```

### `scripts/crear-cuenta-demo.mjs`

**Tipo**: JavaScript (script de Node.js)

```js
import { createClient } from '@supabase/supabase-js'

import { ASOCIACION_DEMO_ID, SECRETARIA_DEMO } from './datos-demo.mjs'

const url = process.env.VITE_SUPABASE_URL
const claveSecreta = process.env.SUPABASE_SECRET_KEY
if (!url || !claveSecreta) {
  console.error('Faltan VITE_SUPABASE_URL o SUPABASE_SECRET_KEY en .env')
  process.exit(1)
}

const admin = createClient(url, claveSecreta, { auth: { persistSession: false, autoRefreshToken: false } })

// 1. Buscar si la cuenta ya existe.
const { data: lista, error: errorLista } = await admin.auth.admin.listUsers({ perPage: 1000 })
if (errorLista) throw errorLista
let usuario = lista.users.find((u) => u.email === SECRETARIA_DEMO.email)

// 2. Crearla o dejarle la contraseña de prueba.
if (usuario) {
  const { error } = await admin.auth.admin.updateUserById(usuario.id, { password: SECRETARIA_DEMO.password })
  if (error) throw error
  console.log('La cuenta de prueba ya existía: contraseña restablecida.')
} else {
  const { data, error } = await admin.auth.admin.createUser({
    email: SECRETARIA_DEMO.email,
    password: SECRETARIA_DEMO.password,
    email_confirm: true,
  })
  if (error) throw error
  usuario = data.user
  console.log('Cuenta de prueba creada.')
}

// 3. Darle el rol de secretaría de la asociación de ejemplo.
const { error: errorPerfil } = await admin
  .from('perfiles_secretaria')
  .upsert({ user_id: usuario.id, asociacion_id: ASOCIACION_DEMO_ID, nombre: SECRETARIA_DEMO.nombre })
if (errorPerfil) throw errorPerfil

console.log(`Listo: ${SECRETARIA_DEMO.email} es secretaría de la asociación de ejemplo.`)
```

- `process.env.X` lee la variable `X` que `--env-file=.env` ha cargado.
- `await` espera la respuesta de Supabase antes de seguir.
- `const { data, error } = …` desestructura la respuesta: Supabase siempre devuelve `data` (el resultado) y `error` (o `null`).
- `email_confirm: true` deja la cuenta confirmada sin mandar correo (no llegaría: es `example.com`).
- `upsert` = *insert* o *update*: crea el perfil o lo actualiza si ya existía. Por eso el script se puede repetir.

```powershell
npm run crear-cuenta-demo
```

Salida esperada la **primera vez**:

```text
Cuenta de prueba creada.
Listo: secretaria@example.com es secretaría de la asociación de ejemplo.
```

Y las **siguientes veces** (se puede repetir sin problema):

```text
La cuenta de prueba ya existía: contraseña restablecida.
Listo: secretaria@example.com es secretaría de la asociación de ejemplo.
```

![Salida de npm run crear-cuenta-demo](img/supabase-crear-cuenta.png)

La cuenta aparece en Supabase › **Authentication** › **Users**:

![La cuenta de prueba en Authentication › Users](img/supabase-auth-usuarios.jpg)

## 6.10 Comprobar la seguridad: `scripts/comprobar-supabase.mjs`

**Tipo**: JavaScript (script de Node.js). Se conecta **solo con la clave publicable**, como haría el navegador de cualquiera, y prueba:

1. Que **sin sesión** no se ve ningún socio.
2. Que la secretaría de prueba **inicia sesión**.
3. Que **ve los 20 socios** y los **4 puntos** del orden del día, y que el punto de estatutos es de mayoría cualificada.
4. Que **sin sesión no se puede añadir** un socio.

Lo esencial del código (el archivo completo está en el repositorio):

```js
// Escribe ✓ o ✗ y cuenta los fallos.
function comprobar(descripcion, ok, detalle = '') {
  console.log(`${ok ? '✓' : '✗'} ${descripcion}${detalle ? ` (${detalle})` : ''}`)
  if (!ok) fallos++
}

// 1. Sin iniciar sesión no se ve nada: o Postgres niega el permiso o RLS no devuelve filas.
const anonimo = createClient(url, clavePublicable, opciones)
const sinSesion = await anonimo.from('socios').select('id')
const denegado = sinSesion.error?.code === '42501'
comprobar(
  'Sin sesión no se ve ningún socio',
  denegado || (!sinSesion.error && sinSesion.data.length === 0),
  denegado ? 'permiso denegado' : sinSesion.error?.message,
)

// 2. La secretaría de prueba inicia sesión y ve su censo.
const login = await secretaria.auth.signInWithPassword({ email: SECRETARIA_DEMO.email, password: SECRETARIA_DEMO.password })
const socios = await secretaria.from('socios').select('derecho_voto')
comprobar('Ve los 20 socios de la asociación de ejemplo', socios.data?.length === 20)

// …
process.exit(fallos === 0 ? 0 : 1)   // 0 = todo bien; 1 = algo falló
```

- `'42501'` es el código de Postgres para «permission denied».
- `?.` («encadenamiento opcional») evita un error si `error` o `data` no existen.
- `signInWithPassword` inicia sesión igual que lo hará la pantalla de la secretaría en el hito 4.
- `process.exit(1)` hace que el comando termine «con error», útil si algún día se ejecuta automáticamente.

```powershell
npm run comprobar-supabase
```

Salida esperada, literal:

```text
✓ Sin sesión no se ve ningún socio (permiso denegado)
✓ La secretaría de prueba inicia sesión
✓ Ve los 20 socios de la asociación de ejemplo (20 socios, 17 con derecho a voto)
✓ Ve los 4 puntos del orden del día de ejemplo
✓ El punto de estatutos es de mayoría cualificada
✓ Sin sesión no se puede añadir un socio

Todo correcto.
```

![Comprobación de Supabase: todo correcto](img/supabase-comprobacion.png)

Qué significa cada línea:

| Línea | Qué demuestra |
| --- | --- |
| Sin sesión no se ve ningún socio (permiso denegado) | La capa **GRANT** funciona: quien no ha iniciado sesión no puede ni leer la tabla. |
| La secretaría de prueba inicia sesión | La cuenta de `crear-cuenta-demo` existe y su contraseña es la de `datos-demo.mjs`. |
| Ve los 20 socios… (17 con derecho a voto) | La capa **RLS** deja a la secretaría ver su censo completo. Los 3 sin voto son los socios 018 a 020. |
| Ve los 4 puntos del orden del día | El seed se cargó y la secretaría ve su asamblea de ejemplo. |
| El punto de estatutos es de mayoría cualificada | Los datos coinciden con las reglas de la LO 1/2002 del hito 2. |
| Sin sesión no se puede añadir un socio | Nadie de fuera puede escribir en la base de datos. |

Si alguna línea sale con ✗, el script termina con error y entre paréntesis dice el motivo. Busca ese mensaje en la tabla de problemas frecuentes (6.13).

## 6.11 Practicar con SQL

En el **SQL Editor** puedes hacer consultas para ver los datos. Estas solo **leen** (`select`): no cambian nada, así que puedes repetirlas cuanto quieras. Para cada una: pulsa **+**, escribe o pega la consulta y pulsa **Run**.

⚠️ El SQL Editor entra como administrador (rol `postgres`), que se salta RLS: aquí ves **todos** los datos. La app nunca entra así.

**Ejemplo 1. La lista de socios**

```sql
select numero_socio, nombre, apellidos, derecho_voto
from public.socios
order by numero_socio;
```

- `select` elige las columnas; `from` la tabla; `order by` ordena. Resultado: 20 filas.

![Lista de socios](img/sql-ejemplo-lista-socios.jpg)

**Ejemplo 2. Cuántos socios hay**

```sql
select count(*) from public.socios;
```

- `count(*)` cuenta las filas. Resultado: `20`.

![Contar socios](img/sql-ejemplo-contar.jpg)

**Ejemplo 3. Socios sin derecho a voto**

```sql
select nombre, apellidos
from public.socios
where derecho_voto = false;
```

- `where` filtra. Resultado: Tomás, Úrsula y Víctor.

![Socios sin derecho a voto](img/sql-ejemplo-sin-voto.jpg)

**Ejemplo 4. El orden del día**

```sql
select orden, titulo, tipo_mayoria
from public.puntos_orden
order by orden;
```

- Resultado: 4 puntos; el 3 (estatutos) es `cualificada`.

![Orden del día](img/sql-ejemplo-orden-dia.jpg)

💡 Prueba a cambiar los ejemplos: `where derecho_voto = true`, `order by apellidos`, `select count(*) from public.puntos_orden`…

## 6.12 Las dos capas de seguridad, en acción

```text
   Petición desde el navegador o un script
                   │
                   ▼
   ┌───────────────────────────────────┐
   │ CAPA 1 · GRANT                    │  ¿Este ROL puede tocar la tabla?
   │ anon → no                         │  Si no: «permission denied» (42501)
   │ authenticated → sí                │
   │ service_role → sí (y salta RLS)   │
   └───────────────────────────────────┘
                   │ sí
                   ▼
   ┌───────────────────────────────────┐
   │ CAPA 2 · RLS                      │  ¿Qué FILAS puede ver o cambiar?
   │ secretaría → las de su asociación │  Las demás filas, para él, no existen
   │ socio → solo su fila              │
   └───────────────────────────────────┘
                   │
                   ▼
               Resultado
```

Puedes comprobarlo tú misma en el SQL Editor, haciéndote pasar por otros roles. Los tres ejemplos empiezan con `begin` y acaban con `rollback`, así que **no cambian nada**:

- `begin` abre una transacción (un «borrador» de cambios).
- `set local role …` hace que el resto de la transacción se ejecute como ese rol.
- `rollback` descarta todo lo que se haya hecho dentro.

**Ejemplo 5. Capa GRANT: sin sesión (rol `anon`)**

```sql
begin;
set local role anon;
select count(*) from public.socios;
rollback;
```

Resultado: error `42501: permission denied for table socios`. El rol `anon` no tiene permiso sobre la tabla: Postgres lo para en la primera capa.

![GRANT: anon recibe permission denied](img/sql-grant-anon.jpg)

**Ejemplo 6. Capa RLS: con sesión, pero sin ser secretaría de nadie**

```sql
begin;
set local role authenticated;
select count(*) from public.socios;
rollback;
```

Resultado: `0`. El rol `authenticated` sí pasa la primera capa, pero como no hay ningún usuario identificado, ninguna política RLS le deja ver filas.

![RLS: con sesión anónima se ven 0 socios](img/sql-rls-sin-secretaria.jpg)

**Ejemplo 7. Capa RLS: con la sesión de la secretaría de prueba**

```sql
begin;
select set_config(
  'request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'secretaria@example.com'), 'role', 'authenticated')::text,
  true
);
set local role authenticated;
select count(*) from public.socios;
rollback;
```

- `set_config('request.jwt.claims', …)` simula lo que hace Supabase cuando alguien inicia sesión: guarda quién es (`sub`, su identificador). `auth.uid()` lee ese valor.

Resultado: `20`. Misma consulta y mismo rol que en el ejemplo 6, pero ahora RLS reconoce a la secretaría de la asociación y le deja ver su censo.

![RLS: la secretaría ve sus 20 socios](img/sql-rls-secretaria.jpg)

## 6.13 Problemas frecuentes

| Síntoma | Causa y solución |
| --- | --- |
| `permission denied for table socios` (código `42501`) en la comprobación, o `permission denied for table perfiles_secretaria` al crear la cuenta de prueba | **Nos pasó.** Faltan los permisos de tabla: en los proyectos nuevos, la casilla *Grant API access to new tables automatically* viene desmarcada y las tablas creadas con SQL no dan permiso a los roles de la API. Postgres rechaza la consulta antes de llegar a RLS. Solución: ejecutar `20261216000100_permisos.sql` en el SQL Editor y repetir `npm run crear-cuenta-demo` y `npm run comprobar-supabase`. |
| Al copiar la secret key en el navegador de la app de Claude sale «Unable to copy» | **Nos pasó.** Ese navegador integrado no tiene acceso al portapapeles de Windows. Abre la misma página de Supabase en Edge y copia desde allí. |
| La secret key está pegada pero los scripts dicen `Invalid API key` | **Nos pasó.** Se coló un espacio delante del valor. Tiene que quedar `SUPABASE_SECRET_KEY=sb_secret_…` sin nada entre el `=` y la clave. |
| La clave está pegada en el Bloc de notas pero el script dice que falta | **Nos pasó.** No se guardó: pulsa `Ctrl + S`. Si el título tiene un `*`, hay cambios sin guardar. |
| El archivo se llama `.env.txt` | El Bloc de notas añade `.txt` si al guardar el tipo es «Documentos de texto». Guarda con *Tipo: Todos los archivos* y nombre `.env`, o renómbralo: `Rename-Item .env.txt .env`. Compruébalo con `Get-ChildItem -Force .env*`. |
| `type "convocatoria" already exists` al ejecutar el esquema | Ya se había ejecutado. El esquema va una sola vez por proyecto. |
| `relation "public.asociaciones" does not exist` al ejecutar el seed | Falta ejecutar antes el esquema. |
| `Faltan VITE_SUPABASE_URL o SUPABASE_SECRET_KEY en .env` | El `.env` no existe, está en otra carpeta o tiene espacios o comillas. |
| `node: bad option: --env-file` | Node es anterior a la 20.6. Actualízalo (capítulo 1). |
| `Invalid API key` | Clave mal copiada (le falta un trozo) o es de otro proyecto. |
| La comprobación dice que se ven 0 socios con la secretaría | No se ejecutó `crear-cuenta-demo`, o el seed se ejecutó después y borró el perfil (repite `npm run crear-cuenta-demo`). |
| La app no ve los cambios del `.env` | Reinicia `npm run dev`. |
| Al pegar con `Ctrl + V` en el SQL Editor no aparece nada | Nos pasó en el navegador integrado de la app de Claude, que no recibe el portapapeles de Windows. En Edge o Chrome normal funciona sin problema. |

## 6.14 Lista de comprobación final

El hito 3 está bien si se cumple todo esto:

- [ ] La portada del proyecto en Supabase muestra **Healthy** y **Central EU (Frankfurt)**.
- [ ] El esquema, los permisos y el seed se ejecutaron en ese orden, cada uno con **Success**.
- [ ] **Table Editor** muestra 10 tablas y `socios` tiene **20 records**.
- [ ] **Authentication › Users** tiene la cuenta `secretaria@example.com`.
- [ ] `.env` existe (no `.env.txt`), tiene los tres valores sin espacios y `git check-ignore -v .env` responde.
- [ ] `npm run crear-cuenta-demo` termina con «Listo: secretaria@example.com es secretaría de la asociación de ejemplo.».
- [ ] `npm run comprobar-supabase` muestra 6 ✓ y **Todo correcto.**
- [ ] El ejemplo 5 da `permission denied`, el 6 da `0` y el 7 da `20`.
- [ ] `npm test` (31 tests), `npm run build` y `npm run lint` pasan.
- [ ] `git status` no muestra `.env`.
- [ ] Después de crear el `.env`, `npm run dev` se ha reiniciado.

## 6.15 Guardar en GitHub

Antes del commit, siempre:

```powershell
npm test
```

```powershell
npm run build
```

```powershell
npm run lint
```

```powershell
& $git status --short
```

En la lista **no** debe aparecer `.env` (sí `.env.example`). Después, `add`, `commit` y `push` como en el capítulo 3.
