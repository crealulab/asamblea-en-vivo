# 7. Hito 4: inicio de sesión de la secretaría y configuración de reglas

**Objetivo**: que la secretaría pueda entrar en la app con su email y contraseña, ver su asociación y cambiar las reglas de quórum, delegaciones y plazos, con avisos cuando se aparten de la ley.

![Pantalla de inicio de la secretaría](img/hito4-c-inicio.jpg)

## 7.1 Conceptos nuevos de este hito

| Concepto | Qué es, en llano |
| --- | --- |
| **Autenticación** | Comprobar **quién eres** (email y contraseña). La hace Supabase Auth. |
| **Autorización** | Decidir **qué puedes hacer** una vez dentro. La hacen las reglas RLS del hito 3. |
| **Sesión** | El «pase» que Supabase te da al entrar. Se guarda en el navegador, por eso al recargar sigues dentro. |
| **Contexto de React** | Una forma de compartir datos (aquí, la sesión) con todas las pantallas sin pasarlos de mano en mano. |
| **Hook** | Función de React que empieza por `use…` (`useState`, `useEffect`, `useSesion`). Solo se usa dentro de componentes. |
| **Rutas anidadas** | Una pantalla «marco» (cabecera y menú) que dentro muestra otra pantalla hija. El hueco se marca con `<Outlet />`. |
| **Función pura** | Recibe datos y devuelve un resultado, sin tocar la pantalla ni internet. Se puede probar con tests. |

💡 Autenticación sin autorización no sirve: aunque alguien entre, RLS solo le deja ver lo de su asociación.

## 7.2 Los archivos de este hito

```text
src/
├── main.tsx                         ← (cambia) envuelve la app con ProveedorSesion
├── router.tsx                       ← (cambia) rutas /admin/entrar, /admin y /admin/configuracion
├── componentes/
│   ├── ProveedorSesion.tsx          ← componente: guarda la sesión y la comparte
│   └── RutaSecretaria.tsx           ← componente: protege las pantallas de /admin
├── lib/
│   ├── sesion.ts (+ .test.ts)       ← contexto, hook useSesion y traducción de errores
│   ├── asociacion.ts (+ .test.ts)   ← funciones puras: fila de la BD ↔ reglas
│   └── contextoAdmin.ts             ← hook para leer la asociación en las pantallas de /admin
├── paginas/admin/
│   ├── Entrar.tsx                   ← pantalla de inicio de sesión
│   ├── PlantillaAdmin.tsx           ← marco: cabecera, menú y carga de la asociación
│   ├── InicioAdmin.tsx              ← «Hola, …» y resumen de reglas
│   └── Configuracion.tsx            ← formulario de reglas
└── reglas/
    ├── validarReglas.ts (+ .test.ts) ← función pura: errores y avisos de las reglas
    └── index.ts                     ← (cambia) exporta también validarReglas
```

El código completo de cada archivo está en el repositorio. Aquí explicamos lo importante de cada uno.

## 7.3 Las reglas: `src/reglas/validarReglas.ts`

**Tipo**: TypeScript, **función pura con tests**. No sabe nada de React ni de Supabase.

Devuelve tres cosas:

```ts
export interface ResultadoValidacion {
  errores: Partial<Record<CampoReglas, string>>  // por campo; impiden guardar
  avisos: string[]                               // no impiden guardar
  valido: boolean                                // true si no hay errores
}
```

- **Errores**: valores imposibles. Por ejemplo 4/3 (más del 100 % del censo), un 0 en el total, decimales o negativos.
- **Avisos**: valores posibles pero distintos de la LO 1/2002: quórum menor de 1/3, menos de 15 días de antelación o menos de 30 minutos entre convocatorias. Solo valen si los estatutos lo dicen.

Un truco para comparar fracciones sin decimales:

```ts
// a/b < c/d  ⇔  a·d < c·b      (1/4 < 1/3  ⇔  1·3 < 1·4)
if (numerador * ley.quorumPrimera.denominador < ley.quorumPrimera.numerador * denominador) {
  avisos.push(`El quórum en primera convocatoria (${numerador}/${denominador}) es menor que el tercio…`)
}
```

Los 10 tests de `validarReglas.test.ts` prueban cada caso, por ejemplo:

```ts
it('rechaza una fracción mayor que 1', () => {
  const r = validarReglas(reglas({ quorumPrimera: { numerador: 4, denominador: 3 } }))
  expect(r.valido).toBe(false)
  expect(r.errores.quorumPrimeraNumerador).toBeDefined()
})
```

## 7.4 De la base de datos a la app: `src/lib/asociacion.ts`

**Tipo**: TypeScript, **funciones puras con tests**.

La base de datos usa nombres en `snake_case` (`quorum_primera_num`) y el motor de reglas en `camelCase` (`quorumPrimera.numerador`). Dos funciones traducen en cada sentido:

```ts
export function filaAReglas(fila: FilaAsociacion): ReglasAsociacion {
  return {
    quorumPrimera: { numerador: fila.quorum_primera_num, denominador: fila.quorum_primera_den },
    // …
  }
}
export function reglasAFila(reglas: ReglasAsociacion) { /* al revés; nunca incluye nombre ni CIF */ }
```

Un test comprueba que ir y volver conserva todos los valores, y otro que al guardar nunca se toca el nombre ni el CIF.

## 7.5 La sesión: `src/lib/sesion.ts` y `src/componentes/ProveedorSesion.tsx`

**Tipo**: `sesion.ts` es un **contexto y un hook de React**; `ProveedorSesion.tsx` es un **componente**. Van en archivos separados porque la recarga en caliente de Vite solo funciona si un archivo `.tsx` exporta únicamente componentes (oxlint lo avisa con la regla *only-export-components*).

`sesion.ts` crea el contexto y el hook para leerlo:

```ts
export const ContextoSesion = createContext<EstadoSesion | null>(null)

export function useSesion(): EstadoSesion {
  const valor = useContext(ContextoSesion)
  if (!valor) throw new Error('useSesion debe usarse dentro de <ProveedorSesion>')
  return valor
}
```

Y traduce los errores de Supabase sin decir si falla el email o la contraseña (así nadie puede averiguar qué cuentas existen):

```ts
if (m.includes('invalid login credentials')) return 'El email o la contraseña no son correctos.'
```

`ProveedorSesion.tsx` hace tres cosas:

```ts
// 1. Al abrir la app: ¿había ya una sesión guardada en el navegador?
supabase.auth.getSession().then(async ({ data }) => { setSesion(data.session); … setCargando(false) })

// 2. Escuchar cambios: entrar, salir o renovar el pase.
supabase.auth.onAuthStateChange((_evento, nueva) => {
  setSesion(nueva)
  setTimeout(() => void cargarPerfil(nueva), 0)   // no llamar a Supabase dentro del aviso: puede bloquearse
})

// 3. Entrar con email y contraseña, y leer el perfil de secretaría.
const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: contrasena })
```

- `signInWithPassword` comprueba email y contraseña en Supabase Auth y devuelve la sesión.
- El **perfil** sale de la tabla `perfiles_secretaria`; la regla RLS solo devuelve la fila del propio usuario.

En `main.tsx` toda la app queda dentro del proveedor:

```tsx
<ProveedorSesion>
  <RouterProvider router={router} />
</ProveedorSesion>
```

## 7.6 Proteger las pantallas: `src/componentes/RutaSecretaria.tsx`

**Tipo**: componente de React que decide qué enseñar:

```tsx
if (cargando) return <p role="status">Comprobando la sesión…</p>
if (!sesion) return <Navigate to="/admin/entrar" replace state={{ desde: ubicacion.pathname }} />
if (!perfil) return (/* «Esta cuenta no es de secretaría» y botón Cerrar sesión */)
return <Outlet />
```

- `Navigate` redirige. `state={{ desde: … }}` recuerda adónde querías ir, y `Entrar.tsx` te lleva allí después de entrar.
- `replace` sustituye la dirección en el historial, para que el botón «Atrás» no te devuelva a una pantalla protegida.
- ⚠️ Esto es **comodidad**, no seguridad: la seguridad real está en RLS.

## 7.7 Rutas anidadas: `src/router.tsx`

**Tipo**: configuración de **React Router**.

```tsx
{ path: '/admin/entrar', element: <Entrar /> },
{
  path: '/admin',
  element: <RutaSecretaria />,          // 1.º comprueba la sesión
  children: [
    {
      element: <PlantillaAdmin />,      // 2.º pinta cabecera y menú y carga la asociación
      children: [
        { index: true, element: <InicioAdmin /> },              // /admin
        { path: 'configuracion', element: <Configuracion /> },  // /admin/configuracion
      ],
    },
  ],
},
```

Cada nivel pone `<Outlet />` donde va el siguiente. `PlantillaAdmin` además pasa la asociación a sus hijas:

```tsx
{contexto && <Outlet context={contexto} />}
```

y las hijas la leen con `useContextoAdmin()` (`src/lib/contextoAdmin.ts`), que por dentro usa `useOutletContext`.

## 7.8 Las pantallas

- **`Entrar.tsx`**: formulario con `type="email"` y `type="password"` (el navegador oculta la contraseña con puntos). Si falta configurar el `.env`, muestra un aviso ámbar. En desarrollo (`import.meta.env.DEV`) recuerda cuál es la cuenta de prueba.
- **`PlantillaAdmin.tsx`**: cabecera con el menú Inicio / Configuración, el nombre y el botón **Cerrar sesión**. Lee la asociación una vez con `supabase.from('asociaciones').select(…).eq('id', …).single()`.
- **`InicioAdmin.tsx`**: «Hola, …», el nombre de la asociación y un resumen de sus reglas.
- **`Configuracion.tsx`**: el formulario. Guarda lo escrito como **texto** y lo convierte a número al validar; una casilla vacía pasa a `NaN` para que salga como error. Los errores solo se enseñan después de pulsar Guardar. Además cuenta los socios con derecho a voto para el ejemplo del recuadro verde, usando `calcularQuorum` del hito 2.

La parte clave de guardar:

```ts
const { data, error } = await supabase
  .from('asociaciones')
  .update(reglasAFila(reglas))
  .eq('id', asociacion.id)
  .select('id')          // pide que devuelva la fila cambiada

if (error || !data || data.length === 0) {
  // si RLS no deja cambiarla, Supabase NO da error: devuelve 0 filas
  setMensaje({ tipo: 'error', texto: 'No se han podido guardar los cambios…' })
  return
}
```

💡 Sin el `.select('id')` la app diría «Reglas guardadas» aunque RLS hubiera bloqueado el cambio.

## 7.9 Comprobar el código

```powershell
npm test
npm run build
npm run lint
```

Resultado esperado:

- `npm test`: **Test Files 7 passed (7)** y **Tests 47 passed (47)**.
- `npm run build`: **✓ built**, con un aviso «Some chunks are larger than 500 kB». Es normal: lo causa la librería de Supabase. No es un error.
- `npm run lint`: termina sin mostrar ningún aviso.

## 7.10 Probar en el navegador, paso a paso

Arranca la app con `npm run dev` (si ya estaba en marcha antes de crear el `.env`, reiníciala) y abre Edge.

**a) Sin sesión, `/admin` te lleva a la entrada.** Escribe `http://localhost:5173/admin` en la barra de direcciones. La dirección cambia sola a `/admin/entrar`.

![Pantalla de entrada](img/hito4-a-entrar.jpg)

**b) Contraseña incorrecta.** Escribe `secretaria@example.com` y una contraseña inventada y pulsa **Entrar**. Sale en naranja «El email o la contraseña no son correctos.».

![Contraseña incorrecta](img/hito4-b-contrasena-mal.jpg)

**c) Entrar.** Pon la contraseña de la cuenta de prueba (está en el README, apartado «Cuentas de prueba») y pulsa **Entrar**. Verás «Hola, Carmen Ibarra (secretaría de prueba)», la asociación ficticia y sus reglas: 1/3, 1 persona, hasta 2, 15 días y 30 minutos (captura del principio del capítulo).

**d) Cambiar una regla.** Pulsa **Configuración**. El recuadro verde dice: «Con los 17 socios que tienen derecho a voto, harían falta 6 personas» (17 ÷ 3 = 5,67, redondeado hacia arriba = 6).

![Configuración con el ejemplo de quórum](img/hito4-d-configuracion.jpg)

Cambia **Voto delegado** de 2 a 3 y pulsa **Guardar cambios**. Sale «Reglas guardadas.».

![Reglas guardadas](img/hito4-d-guardado.jpg)

Vuelve a **Inicio**: pone «Hasta 3». Pulsa `F5` para recargar: sigues dentro y sigue en 3, porque se guardó en la base de datos.

![Inicio con hasta 3 delegaciones](img/hito4-d-inicio-hasta-3.jpg)

**e) Avisos y errores.** En **Configuración**, pon 10 en *Antelación de la convocatoria*. Aparece el recuadro ámbar «Revisa los estatutos» (se podría guardar igualmente).

![Aviso ámbar por 10 días de antelación](img/hito4-e-aviso.jpg)

Ahora pon 4 en la primera casilla del quórum (4/3) y pulsa **Guardar cambios**. La casilla se marca en naranja con «La parte no puede ser mayor que el total (más del 100 % del censo).» y no se guarda nada.

![Error por quórum 4/3](img/hito4-e-error.jpg)

**f) Dejar la demo como estaba.** Pulsa **Volver a los valores de la ley** y luego **Guardar cambios**: 1/3, 1, 2, 15 y 30, y «Reglas guardadas.».

![Valores de la ley guardados](img/hito4-f-valores-ley.jpg)

**g) Cerrar sesión.** Pulsa **Cerrar sesión** arriba a la derecha. Vuelves a `/admin/entrar`. Si escribes otra vez `http://localhost:5173/admin/configuracion`, te devuelve a la entrada.

⚠️ No hagas capturas de la contraseña escrita en claro, del `.env` ni de `scripts/datos-demo.mjs`.

## 7.11 Problemas frecuentes

| Síntoma | Causa | Solución |
| --- | --- | --- |
| «El email o la contraseña no son correctos.» | Email o contraseña mal escritos, o la cuenta de prueba no existe. | Revisa mayúsculas y espacios. Si dudas, ejecuta `npm run crear-cuenta-demo`, que la crea o restablece su contraseña. |
| Aviso ámbar «Falta configurar Supabase» en la pantalla de entrada | El `.env` no existe, está vacío o no tiene `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. | Rellénalo (capítulo 6.7), guarda con `Ctrl + S` y reinicia `npm run dev`. |
| «Esta cuenta no es de secretaría» | La cuenta existe en Supabase Auth pero no tiene fila en `perfiles_secretaria`. | Para la cuenta de prueba, `npm run crear-cuenta-demo` crea el perfil. Pulsa **Cerrar sesión** y vuelve a entrar. |
| «No se han podido guardar los cambios» | Sin conexión a internet, o RLS no deja cambiar esa asociación (0 filas). | Revisa la conexión y que entras con la secretaría de esa asociación. |
| «No hay conexión con el servidor» al entrar | Sin internet o URL mal escrita en el `.env`. | Revisa la conexión y la URL (debe acabar en `.supabase.co`). |
| El botón **Guardar cambios** está gris | No has cambiado nada: no hay nada que guardar. | Cambia algún valor. |
| `npm run build` avisa «chunks are larger than 500 kB» | Tamaño de la librería de Supabase. | No es un error. Se mejorará en el hito de pulido. |
| `useSesion debe usarse dentro de <ProveedorSesion>` | Falta envolver la app en `main.tsx`. | Comprueba que `main.tsx` es igual al del apartado 7.5. |

## 7.12 Lista de comprobación final

- [ ] `npm test` muestra 7 archivos y 47 tests en verde.
- [ ] `npm run build` termina con «✓ built» (el aviso de 500 kB es normal).
- [ ] `npm run lint` no muestra avisos.
- [ ] `/admin` sin sesión lleva a `/admin/entrar`.
- [ ] Una contraseña incorrecta da «El email o la contraseña no son correctos.».
- [ ] Con la cuenta de prueba se ve «Hola, Carmen Ibarra…» y las reglas 1/3, 1, 2, 15, 30.
- [ ] El recuadro verde dice 17 socios y 6 personas.
- [ ] Guardar 3 delegaciones funciona y se mantiene al recargar.
- [ ] 10 días da aviso ámbar; 4/3 da error naranja y no guarda.
- [ ] Se han vuelto a dejar los valores de la ley.
- [ ] **Cerrar sesión** devuelve a la entrada.
- [ ] `git status` no muestra `.env`.

## 7.13 Guardar en GitHub

```powershell
git status
git add .
git commit -m "Hito 4: inicio de sesión de la secretaría y configuración de reglas"
git push origin main
```

Antes del `git add`, comprueba en `git status` que no aparece `.env`. O usa GitHub Desktop: escribe el mensaje, pulsa **Commit to main** y luego **Push origin**.
