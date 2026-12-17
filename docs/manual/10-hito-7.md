# 10. Hito 7: importar el censo y generar códigos

**Objetivo**: que la secretaría suba la lista de socios desde un archivo CSV (el que exporta Excel), que la app avise de los errores línea a línea, y que genere un **código personal** para cada socio. Ese código se entrega en una tarjeta impresa y, en el hito siguiente, servirá para registrarse en la sala.

![Tabla del censo con los códigos](img/hito7-2-tabla-codigos.jpg)

## 10.1 Conceptos nuevos de este hito

| Concepto | Qué es, en llano |
| --- | --- |
| **CSV** | Un archivo de texto con una tabla: una fila por línea y las columnas separadas por comas. Excel en español usa **punto y coma** porque la coma es el separador decimal. La primera línea (la **cabecera**) dice el nombre de cada columna. |
| **PapaParse** | Librería que lee CSV. Detecta sola el separador (`,` o `;`), respeta las comillas y, con `header: true`, convierte cada fila en un objeto `{ numero_socio: '001', nombre: 'Ana', … }`. |
| **Zod** | Librería para describir cómo deben ser los datos («el nombre es obligatorio y como mucho de 80 letras») y comprobarlos. Si algo no encaja, devuelve la lista de problemas con mensajes en español. |
| **Upsert** | *Update* + *insert*: si el socio ya existe (mismo número en la misma asociación) se actualiza; si no, se crea. Evita duplicados al volver a importar. |
| **Muestreo por rechazo** | Truco para elegir letras al azar sin favorecer ninguna. Explicado en el apartado 10.4. |
| **`crypto.getRandomValues`** | El generador de números aleatorios **seguro** del navegador, pensado para contraseñas y códigos. |

### ¿Por qué no `Math.random()`?

`Math.random()` sirve para juegos, pero no está pensado para secretos: en algunos navegadores sus resultados se pueden predecir si se observan suficientes. Un código personal da derecho a votar en nombre de alguien, así que se usa `crypto.getRandomValues`, que el navegador garantiza impredecible.

## 10.2 Los archivos de este hito

```text
public/ejemplos/
├── censo-ejemplo.csv           ← 22 socios ficticios (19 con voto), separado por ;
└── censo-con-errores.csv       ← 6 filas, 5 con errores, separado por ,
src/
├── lib/
│   └── censo.ts (+ .test.ts)   ← funciones puras: leer y validar el CSV, generar códigos (10 tests)
├── paginas/admin/
│   ├── CensoAsamblea.tsx       ← página: subir CSV, vista previa de errores, importar, tabla con códigos
│   ├── TarjetasCodigos.tsx     ← página: tarjetas para imprimir
│   ├── EditarAsamblea.tsx      ← (cambia) botón «Censo y códigos personales →»
│   └── PlantillaAdmin.tsx      ← (cambia) el menú no sale al imprimir (print:hidden)
└── router.tsx                  ← (cambia) rutas …/censo y …/tarjetas
```

Las tablas `socios` y `participantes` ya existen desde el hito 3, con sus reglas RLS: no hay que tocar la base de datos.

## 10.3 Paso a paso

1. Instalar las librerías (las de tipos solo hacen falta para programar):

   ```powershell
   npm install papaparse@^5.7.2 zod@^4.6.7
   npm install -D @types/papaparse@^5.5.3
   ```

2. Crear los archivos del apartado 10.2.
3. Comprobar:

   ```powershell
   npx tsc -b
   npm run lint
   npm test
   npm run build
   ```

   Esperado: sin errores de tipos, lint sin avisos, **9 archivos y 72 tests** en verde y `✓ built`.

## 10.4 La lógica: `src/lib/censo.ts`

**Tipo**: TypeScript, **funciones puras con tests**.

### Leer el CSV

```ts
const resultado = Papa.parse<Record<string, string>>(limpio, {
  header: true,                 // la primera línea da los nombres de columna
  skipEmptyLines: 'greedy',     // ignora líneas vacías y las de solo «;;;;»
  transformHeader: (cabecera) => cabecera.trim().toLowerCase(),   // « Nombre » → «nombre»
})
```

Antes se quita la **marca BOM** (`﻿`), un carácter invisible que Excel pone a veces al principio y que haría que la primera columna se llamara «﻿numero_socio».

### Validar cada fila con Zod

```ts
const esquemaFila = z.object({
  nombre: z.string().trim().min(1, { error: 'Falta el nombre.' }).max(80, { error: 'El nombre es demasiado largo.' }),
  email: z.string().trim()
    .transform((texto) => (texto === '' ? null : texto.toLowerCase()))   // vacío → sin email
    .pipe(z.email({ error: 'El email no tiene un formato válido.' }).nullable()),
  derecho_voto: z.string().trim()
    .transform((texto) => texto.toLowerCase())
    .refine((texto) => SI.includes(texto) || NO.includes(texto), { error: 'En derecho_voto escribe «si» o «no».' })
    .transform((texto) => SI.includes(texto)),                          // «Sí» → true
  // … numero_socio y apellidos igual que nombre
})
```

Zod hace dos cosas a la vez: **comprueba** (si falla, da el mensaje) y **limpia** (quita espacios, pasa el email a minúsculas, convierte «sí» en `true`). `safeParse` no lanza errores: devuelve `{ success, data }` o `{ success: false, error }`.

Además, se lleva la cuenta de los números de socio vistos (`Map`) para detectar **duplicados**: «El número de socio 001 ya aparece en la línea 2.». La línea se cuenta como en Excel: la 1 es la cabecera, así que la primera fila de datos es la 2.

### Generar los códigos sin sesgo

```ts
export const ALFABETO_CODIGO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'   // 31 caracteres, sin 0 O 1 I L

const limite = 256 - (256 % n)       // 256 - (256 % 31) = 248
for (const byte of aleatorio(LONGITUD_CODIGO * 2)) {
  if (byte < limite && codigo.length < LONGITUD_CODIGO) codigo += ALFABETO_CODIGO[byte % n]
}
```

Cada byte aleatorio vale de 0 a 255. Si hiciéramos siempre `byte % 31`, los valores 248–255 darían otra vuelta y las 8 primeras letras (A–H) saldrían un poco más que las demás. Por eso se **rechazan** los bytes de 248 en adelante: así cada letra tiene exactamente 8 bytes que la producen. Es el **muestreo por rechazo**.

Los códigos se guardan en un `Set`, que no admite repetidos: si saliera dos veces el mismo, se genera otro. Con 31^6 ≈ 887 millones de combinaciones casi nunca pasa, pero un test lo comprueba con una fuente aleatoria trucada.

```ts
it('descarta los bytes que darían sesgo', () => {
  // La primera tanda son todo 248 (se descartan); la segunda, todo 2 («C»).
  expect(generarCodigos(1, fuente)).toEqual(['CCCCCC'])
})
```

La función recibe la fuente aleatoria como parámetro (con la segura por defecto) precisamente para poder probarla así.

## 10.5 La página del censo: `CensoAsamblea.tsx`

**Tipo**: componente de React con estado, que lee archivos y escribe en Supabase.

### Leer el archivo elegido

```ts
async function elegirArchivo(evento: ChangeEvent<HTMLInputElement>) {
  const archivo = evento.target.files?.[0]
  setLectura(leerCenso(await archivo.text()))   // el archivo no sale del navegador hasta que pulsas Importar
  evento.target.value = ''                       // permite volver a elegir el mismo archivo ya corregido
}
```

El botón de importar solo se activa si **no hay ningún error**: mejor corregir el archivo y volver a subirlo que tener un censo a medias.

### Importar

```ts
// 1. Guardar o actualizar los socios del CSV en el censo general (upsert por nº de socio).
supabase.from('socios').upsert(filas, { onConflict: 'asociacion_id,numero_socio' }).select('id, derecho_voto')
// 2. Borrar los participantes anteriores de ESTA asamblea.
supabase.from('participantes').delete().eq('asamblea_id', asambleaId)
// 3. Crear un participante por socio, con su derecho a voto de hoy y un código nuevo.
supabase.from('participantes').insert(filas)
// 4. Dejar constancia.
supabase.from('registro_eventos').insert({ tipo: 'censo_importado', detalle: { origen, socios, con_voto, archivo } })
```

- **«Usar el censo guardado»** se salta el CSV y usa los socios activos que ya están en la base de datos.
- Si la asamblea ya tenía censo, el primer clic **no importa**: muestra un recuadro naranja en la página («las tarjetas que hayas impreso dejarán de valer») con **Sí, sustituir el censo** y **Cancelar**. Se hace en la página y no con `window.confirm` porque así se ve igual en todos los navegadores y se puede leer con lector de pantalla.
- Si la asamblea ha empezado o hay alguien registrado como presente, la sección de importar desaparece.

### Unir tablas en una consulta

```ts
.select('id, derecho_voto, codigo_acceso, presente, socios(numero_socio, nombre, apellidos)')
```

`socios(…)` le pide a Supabase que traiga también los datos del socio de cada participante, siguiendo la relación `socio_id`. Es como un `JOIN` de SQL sin escribir SQL.

## 10.6 Las tarjetas: `TarjetasCodigos.tsx`

**Tipo**: componente de React pensado para **imprimir**.

- El botón llama a `window.print()`: el navegador abre su diálogo, desde el que también se puede **guardar como PDF**.
- Las clases `print:hidden`, `print:grid-cols-2` y `break-inside-avoid` son de Tailwind y solo se aplican al imprimir: ocultan el menú y el botón, ponen dos tarjetas por fila y evitan que una tarjeta quede partida entre dos hojas.
- Cada tarjeta lleva el nombre de la asociación, la asamblea, la fecha, el nombre del socio, si vota y el código en grande. **No lleva ninguna dirección web ni enlace**, solo el código: el QR para entrar estará en la sala.

## 10.7 Probar en el navegador

Con `npm run dev`, entra con la cuenta de prueba y abre la «Asamblea Extraordinaria de prueba (ficticia)». Pulsa **Censo y códigos personales →**.

![Enlace al censo](img/hito7-0-enlace-censo.jpg)

![Censo vacío](img/hito7-0-censo-vacio.jpg)

**1. CSV con errores.** Sube `public/ejemplos/censo-con-errores.csv`. Salen **5 líneas con errores**: la 3 sin nombre, la 4 con el email mal, la 5 con «quizá», la 6 con el nº 001 repetido y la 7 sin número. El botón de importar está gris.

![CSV con errores](img/hito7-1-csv-con-errores.jpg)

**2. CSV correcto.** Sube `public/ejemplos/censo-ejemplo.csv`: 22 filas, 22 correctas (19 con derecho a voto), 0 con errores.

![CSV correcto](img/hito7-2-csv-correcto.jpg)

Pulsa **Importar 22 socios y generar códigos**: «Censo listo: 22 socios, 19 con derecho a voto. Códigos generados.» y debajo la tabla con un código para cada socio (como en la imagen del principio).

![Censo listo](img/hito7-2-censo-listo.jpg)

**3. Volver a importar.** Sube otra vez el CSV y pulsa importar: sale el recuadro naranja de confirmación en la propia página. Pulsa **Cancelar**. Después pulsa **Usar el censo guardado** y **Sí, sustituir el censo**: todos los códigos cambian.

![Confirmación en la página](img/hito7-3-confirmacion.jpg)

**4. Tarjetas.** Pulsa **Imprimir tarjetas con los códigos**: 22 tarjetas con nombre, número, si vota y código. (Para probar no hace falta imprimir.)

![Tarjetas](img/hito7-4-tarjetas.jpg)

**5. Registro.** En Supabase, **Table Editor → registro_eventos**: hay una fila `censo_importado` por cada importación, con el origen (`csv` o `censo_guardado`), el número de socios y el nombre del archivo.

Después, publica (capítulo 8):

```powershell
npm run build
npx netlify-cli@latest deploy --prod --dir dist
```

## 10.8 Problemas frecuentes

| Síntoma | Causa | Solución |
| --- | --- | --- |
| «Le faltan estas columnas en la primera línea» | La cabecera tiene otros nombres («Nº socio», «Nombre y apellidos»…). | Renombra las columnas en Excel exactamente como `numero_socio`, `nombre`, `apellidos`, `email`, `derecho_voto`. |
| Las tildes salen raras (Ã³) | Excel guardó en una codificación antigua. | En Excel: **Guardar como → CSV UTF-8 (delimitado por comas)**. |
| Los números de socio pierden los ceros (001 → 1) | Excel trata la columna como número. | Formatea la columna como **Texto** antes de escribir, o acepta números sin ceros (siempre que no se repitan). |
| «En derecho_voto escribe «si» o «no»» | Hay otra palabra («quizá», «-»). | Vale si, sí, s, x, 1, yes, true / no, n, 0, false o vacío (= no). |
| El botón de importar no se activa | Hay alguna línea con error. | Corrige todas las líneas de la lista y vuelve a subir el archivo. |
| «No se ha podido guardar el censo» | Sin conexión o RLS lo bloquea. | Comprueba la conexión y que has entrado como secretaría de esa asociación. |
| No aparece la sección para importar | La asamblea ya ha empezado o alguien está presente. | Es lo esperado: el censo queda fijo durante la asamblea. |
| Al imprimir sale el menú | Falta `print:hidden` en `PlantillaAdmin.tsx`. | Revisa el cambio del apartado 10.2. |

## 10.9 Protección de datos

- **Minimización** (art. 5.1.c RGPD): solo número, nombre, apellidos, email opcional y derecho a voto. Nada de DNI, teléfono ni dirección.
- **Base legal**: la asociación debe llevar una relación de socios (art. 14 LO 1/2002).
- Los códigos solo los ve la secretaría y se borran al cerrar la asamblea.
- Los CSV de ejemplo usan datos ficticios y correos `@example.com`, un dominio reservado que no pertenece a nadie.

## 10.10 Lista de comprobación final

- [ ] `npx tsc -b`, `npm run lint`, `npm test` (9 archivos, 72 tests) y `npm run build` sin errores.
- [ ] El CSV con errores muestra 5 líneas y no deja importar.
- [ ] El CSV de ejemplo importa 22 socios (19 con voto) con códigos «ABC 234» sin 0, O, 1, I ni L.
- [ ] Reimportar pide confirmación en la página; Cancelar no cambia nada.
- [ ] «Usar el censo guardado» cambia los códigos.
- [ ] Las tarjetas muestran nombre, número, voto y código.
- [ ] `registro_eventos` tiene filas `censo_importado`.
- [ ] Publicado en Netlify.
- [ ] `git status` no muestra `.env` ni `.netlify/`.

## 10.11 Guardar en GitHub

```powershell
git status
git add .
git commit -m "Hito 7: importar censo desde CSV y generar códigos"
git push origin main
```
