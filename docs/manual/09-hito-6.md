# 9. Hito 6: crear asamblea y orden del día

**Objetivo**: que la secretaría pueda crear una asamblea (fecha, horas, lugar) con su orden del día, y que la app le proponga la mayoría que pide la ley para cada punto.

![Mis asambleas con dos asambleas](img/hito6-e-dos-asambleas.jpg)

## 9.1 Conceptos nuevos de este hito

| Concepto | Qué es, en llano |
| --- | --- |
| **Orden del día** | La lista de asuntos que se tratan en la asamblea. Solo se puede votar lo que está en él. |
| **Mayoría simple** | Más síes que noes entre los presentes y representados. Es la regla general (art. 12 LO 1/2002). |
| **Mayoría cualificada** | Los síes superan la mitad de las personas presentes o representadas. La ley la pide para modificar estatutos, disolver la asociación, disponer o vender bienes y remunerar a la junta directiva. |
| **Formulario controlado** | En React, cada casilla muestra un valor guardado en el estado (`useState`) y cada tecla lo actualiza. Así la app siempre sabe lo que hay escrito y puede validarlo. |
| **Parámetro de ruta** | La parte variable de una dirección: en `/admin/asambleas/:asambleaId`, `:asambleaId` es el identificador de la asamblea. Se lee con `useParams()`. |
| **`Promise.all`** | Lanza varias peticiones a la vez y espera a que terminen todas. Más rápido que una detrás de otra. |

## 9.2 Los archivos de este hito

```text
src/
├── lib/
│   ├── asamblea.ts (+ .test.ts)      ← funciones puras: validar, convertir, mover puntos (15 tests)
├── componentes/
│   └── ListaAsambleas.tsx            ← componente: «Mis asambleas» en Inicio
├── paginas/admin/
│   ├── EditarAsamblea.tsx            ← formulario de crear y editar asamblea
│   └── InicioAdmin.tsx               ← (cambia) muestra ListaAsambleas
└── router.tsx                        ← (cambia) rutas asambleas/nueva y asambleas/:asambleaId
```

No hace falta tocar la base de datos: las tablas `asambleas`, `puntos_orden` y `registro_eventos` y sus reglas RLS ya se crearon en el hito 3.

## 9.3 La lógica: `src/lib/asamblea.ts`

**Tipo**: TypeScript, **funciones puras con tests**.

### Proponer la mayoría según la materia

```ts
export function cambiarMateria(punto: BorradorPunto, materia: Materia): BorradorPunto {
  return { ...punto, materia, tipoMayoria: mayoriaSugerida(materia) }
}
```

- `{ ...punto, … }` copia el punto y cambia solo dos campos (no se modifica el original: React detecta el cambio porque es un objeto nuevo).
- `mayoriaSugerida` viene del motor de reglas del hito 2: devuelve `'cualificada'` para estatutos, disolución, bienes y remuneración.

### Validar antes de guardar

`validarAsamblea(datos, puntos, reglas, hoy)` devuelve **errores** (no dejan guardar) y **avisos** (se puede guardar). Lo más interesante:

```ts
// ERROR: la segunda convocatoria debe dejar el margen que fija la asociación.
if (primera !== null && segunda - primera < Math.max(reglas.minutosEntreConvocatorias, 1)) {
  errores.horaSegunda = `La segunda convocatoria debe ser al menos ${…} minutos después de la primera.`
}

// AVISO: antelación de la convocatoria (función del hito 2).
if (fecha && envio && !errores.convocadaEn) {
  const aviso = avisoAntelacion(envio, fecha, reglas)
  if (aviso) avisos.push(aviso)
}

// AVISO: mayoría simple en una materia que la ley quiere cualificada.
if (punto.requiereVotacion && punto.tipoMayoria === 'simple' && mayoriaSugerida(punto.materia) === 'cualificada') {
  avisos.push(`Punto ${i + 1}: la ley pide mayoría cualificada para «…». Usa mayoría simple solo si vuestros estatutos lo dicen.`)
}
```

¿Por qué la mayoría es un aviso y no un error? Porque los estatutos de la asociación pueden fijar otra regla. La app recuerda la ley, pero decide la secretaría.

`hoy` se pasa como parámetro (en lugar de usar `new Date()` dentro) para que los tests puedan fijar una fecha y den siempre el mismo resultado.

### Fechas sin líos de zona horaria

```ts
export function leerFecha(texto: string): Date | null {
  const coincide = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto)
  if (!coincide) return null
  const fecha = new Date(Number(coincide[1]), Number(coincide[2]) - 1, Number(coincide[3]))
  return fecha.getMonth() === Number(coincide[2]) - 1 ? fecha : null   // rechaza el 30 de febrero
}
```

`new Date('2027-02-20')` se interpreta en hora UTC y en España podría dar el día anterior por la noche. Construyendo la fecha con año, mes y día se usa la hora local.

### Convertir entre formulario y base de datos

- `borradorAFila`: del formulario a las columnas de `asambleas`. Los textos vacíos se guardan como `null`.
- `puntosAFilas`: numera los puntos por su posición (1, 2, 3…) y, si un punto no se vota, guarda mayoría simple.
- `moverPunto`: intercambia un punto con el de arriba o el de abajo.

Ejemplo de test:

```ts
it('mueve puntos arriba y abajo sin salirse de la lista', () => {
  const lista = [punto({ titulo: 'A' }), punto({ titulo: 'B' }), punto({ titulo: 'C' })]
  expect(moverPunto(lista, 2, -1).map((p) => p.titulo)).toEqual(['A', 'C', 'B'])
  expect(moverPunto(lista, 0, -1)).toBe(lista)   // el primero no puede subir
})
```

## 9.4 La lista: `src/componentes/ListaAsambleas.tsx`

**Tipo**: componente de React que pide datos a Supabase al aparecer (`useEffect`):

```ts
supabase
  .from('asambleas')
  .select('id, titulo, fecha, hora_primera, estado')
  .eq('asociacion_id', asociacionId)
  .order('fecha', { ascending: false })   // la más reciente primero
```

Tiene cuatro estados: cargando, error, vacía («Todavía no hay asambleas») y con datos. Cada asamblea es un enlace a `/admin/asambleas/ID` con una etiqueta de color según su estado (Borrador, Convocada, En curso, Finalizada).

## 9.5 El formulario: `src/paginas/admin/EditarAsamblea.tsx`

**Tipo**: componente de React con **formulario controlado**.

### Una pantalla para crear y para editar

```tsx
export default function EditarAsamblea() {
  const { asambleaId } = useParams()
  return <FormularioAsamblea key={asambleaId ?? 'nueva'} asambleaId={asambleaId ?? null} />
}
```

- En `/admin/asambleas/nueva` no hay parámetro: `asambleaId` es `undefined` y el formulario empieza vacío.
- En `/admin/asambleas/ID` se cargan los datos de esa asamblea.
- La **`key`** es un truco de React: si cambia, React tira el componente y crea uno nuevo, con el estado limpio. Así, al pasar de «nueva» a una asamblea creada, el formulario se reinicia.

### Cargar en paralelo

```ts
Promise.all([
  supabase.from('asambleas').select(COLUMNAS_ASAMBLEA).eq('id', asambleaId).maybeSingle<FilaAsamblea>(),
  supabase.from('puntos_orden').select('…').eq('asamblea_id', asambleaId).order('orden').returns<FilaPunto[]>(),
]).then(([asamblea, orden]) => { … })
```

Las dos peticiones salen a la vez. Si la asamblea no existe o es de otra asociación (RLS no la devuelve), se muestra «No existe esta asamblea o no es de tu asociación».

### Guardar

```ts
if (id === null) {
  // Nueva: insert y nos quedamos con el id que crea la base de datos.
  const { data, error } = await supabase.from('asambleas')
    .insert({ ...fila, asociacion_id: asociacion.id }).select('id').single<{ id: string }>()
  id = data.id
} else {
  // Existente: update (con .select para detectar si RLS lo bloquea) y se borran los puntos.
  await supabase.from('asambleas').update(fila).eq('id', id).select('id')
  await supabase.from('puntos_orden').delete().eq('asamblea_id', id)
}
// En los dos casos se insertan los puntos en el orden actual.
await supabase.from('puntos_orden').insert(puntosAFilas(id, puntos))
// Y queda constancia en el registro de la asamblea.
await supabase.from('registro_eventos').insert({ asamblea_id: id, tipo: 'asamblea_creada' /* o editada */, … })
```

- **¿Por qué borrar y volver a crear los puntos?** La tabla no deja repetir el número de orden en una asamblea. Si se intercambian el 1 y el 2 actualizando fila a fila, a mitad de camino habría dos «1». Borrando y creando de nuevo no hay ese problema.
- Si algo falla a mitad, el formulario **conserva lo escrito**: basta con volver a pulsar Guardar.
- Al crear, `navegar(…, { replace: true, state: { creada: true } })` lleva a la dirección de la nueva asamblea y muestra «Asamblea creada.».
- Solo se puede editar en estado **Borrador** o **Convocada**: después ya hay asistentes o votos y el formulario se bloquea (`<fieldset disabled>`).

## 9.6 Las rutas: `src/router.tsx`

```tsx
{ path: 'asambleas/nueva', element: <EditarAsamblea /> },
{ path: 'asambleas/:asambleaId', element: <EditarAsamblea /> },
```

Van dentro de `PlantillaAdmin`, así que heredan la cabecera, el menú y la protección de sesión del hito 4. React Router elige la ruta más concreta: `nueva` gana a `:asambleaId`.

## 9.7 Comprobar el código

```powershell
npm test
npm run build
npm run lint
```

Esperado: **8 archivos y 62 tests** en verde; `✓ built` (con el aviso de 500 kB); lint sin avisos.

## 9.8 Probar en el navegador

Con `npm run dev`, entra con la cuenta de prueba.

**a) Mis asambleas.** En Inicio aparece «Asamblea General Ordinaria 2027», sábado, 20 de febrero de 2027, 18:00 h, en estado **Borrador**, y el botón **+ Nueva asamblea**.

![Mis asambleas](img/hito6-a-mis-asambleas.jpg)

**b) Abrir la asamblea de ejemplo.** Salen sus datos y los 4 puntos. El 3 (estatutos) tiene mayoría **cualificada** y el 4 (ruegos y preguntas) no tiene marcado «Se vota». Abajo, el aviso ámbar de anotar la fecha de envío. No guardes nada.

![Datos de la asamblea de ejemplo](img/hito6-b-datos.jpg)

![Puntos 3 y 4](img/hito6-b-puntos.jpg)

**c) Crear una asamblea nueva.** Pulsa **+ Nueva asamblea** y rellena:

- Título: «Asamblea Extraordinaria de prueba (ficticia)». Tipo: Extraordinaria. Lugar: «Local social (ficticio)».
- Fecha: 20/03/2027. 1.ª convocatoria 18:00, 2.ª 18:30.
- Pulsa **+ Añadir punto** hasta tener cuatro: «Lectura del acta anterior»; «Compra de sillas para el local»; «Modificación del artículo 12 de los estatutos» (elige la materia **Modificación de estatutos**: la mayoría cambia sola a **Cualificada**); «Ruegos y preguntas» (desmarca **Se vota**).

Antes de crearla, prueba las comprobaciones:

1. Pon la 2.ª convocatoria a 18:10 y pulsa **Crear asamblea**: error naranja «al menos 30 minutos». Vuelve a ponerla a 18:30.

![Error por menos de 30 minutos](img/hito6-c-error-30-minutos.jpg)

2. Pon la fecha de envío 10/03/2027: aviso «se envía con 10 días de antelación y se exigen al menos 15». Cámbiala a 01/03/2027: el aviso desaparece.

![Aviso de 10 días](img/hito6-c-aviso-10-dias.jpg)

3. Cambia la mayoría del punto 3 a Simple: aviso de que la ley pide cualificada. Vuelve a Cualificada.

![Aviso de mayoría cualificada](img/hito6-c-aviso-mayoria.jpg)

Pulsa **Crear asamblea**: sale «Asamblea creada.» y la dirección cambia a `/admin/asambleas/` seguida de un identificador largo.

![Asamblea creada](img/hito6-c-creada.jpg)

**d) Reordenar.** Pulsa la flecha **↑** del punto 2 para subirlo al 1 y pulsa **Guardar cambios**: «Cambios guardados.». Pulsa `F5`: el orden se mantiene («Compra de sillas para el local» es el punto 1).

![El orden se mantiene tras F5](img/hito6-d-orden-tras-f5.jpg)

**e) Volver a Mis asambleas.** Salen las dos (captura del principio del capítulo).

Después, publica la nueva versión (capítulo 8):

```powershell
npm run build
npx netlify-cli@latest deploy --prod --dir dist
```

y comprueba que, sin sesión, `https://asamblea-en-vivo.netlify.app/admin/asambleas/nueva` te lleva a la pantalla de entrada.

## 9.9 Problemas frecuentes

| Síntoma | Causa | Solución |
| --- | --- | --- |
| «Revisa los campos marcados en naranja.» | Falta el título, la fecha, algún título de punto o la separación entre convocatorias. | Corrige lo marcado y vuelve a pulsar Guardar. |
| «No se ha podido guardar…» | Sin conexión, o RLS no deja guardar (la asamblea no es de tu asociación). | Comprueba la conexión y vuelve a pulsar Guardar: lo escrito sigue ahí. |
| «No existe esta asamblea o no es de tu asociación» | El identificador de la dirección está mal o la asamblea es de otra asociación. | Vuelve a «Mis asambleas» y ábrela desde la lista. |
| El formulario está gris y no deja escribir | La asamblea está en curso o finalizada. | Es lo esperado: ya no se puede cambiar el orden del día. |
| La fecha sale un día antes | Se usó `new Date('AAAA-MM-DD')`, que es hora UTC. | Usa `leerFecha` (apartado 9.3). |
| Al rellenar con un programa (no a mano) las casillas no cambian | React solo se entera de los cambios que lanzan el evento de escritura. | A mano funciona siempre; con herramientas, usa las que simulan escribir. |
| `duplicate key value violates unique constraint` en `puntos_orden` | Se intentaron insertar puntos sin borrar antes los anteriores. | La app ya borra primero; si cambias el código, mantén ese orden. |

## 9.10 Lista de comprobación final

- [ ] `npm test`: 8 archivos y 62 tests en verde.
- [ ] `npm run build` y `npm run lint` sin errores.
- [ ] Inicio muestra «Mis asambleas» con la asamblea de ejemplo y el botón **+ Nueva asamblea**.
- [ ] La asamblea de ejemplo tiene 4 puntos (el 3 cualificada, el 4 sin votación).
- [ ] Al elegir estatutos, la mayoría cambia sola a Cualificada.
- [ ] 18:10 da error; 10 días de antelación da aviso; mayoría simple en estatutos da aviso.
- [ ] «Asamblea creada.» y la dirección cambia.
- [ ] Reordenar, guardar y F5 conserva el orden.
- [ ] «Mis asambleas» muestra las dos.
- [ ] Publicado en Netlify; sin sesión, `/admin/asambleas/nueva` lleva a la entrada.
- [ ] `git status` no muestra `.env` ni `.netlify/`.

## 9.11 Guardar en GitHub

```powershell
git status
git add .
git commit -m "Hito 6: crear asamblea y orden del día"
git push origin main
```
