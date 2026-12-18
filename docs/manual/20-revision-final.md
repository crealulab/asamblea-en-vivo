# 20. Revisión final: privacidad, derechos de los socios y demo

**Objetivo**: revisar los hitos 14-16, que se hicieron fuera de Claude en VS Code, arreglar lo que fallaba y cerrar los requisitos legales (RGPD, LOPDGDD y LO 1/2002) antes de la demo.

## 20.1 Cómo se revisó

Lo primero fue mirar sin tocar nada:

```powershell
git status                 # ¿hay cambios sin commit?
git log --oneline -3       # ¿qué está subido?
npx tsc -b; npm run lint; npm test; npm run build
```

Hallazgos:

| Hallazgo | Por qué importa |
| --- | --- |
| Todo estaba **sin commit**, pero **ya publicado** en Netlify | Si se perdía la carpeta, se perdía el trabajo publicado. Lo primero fue el commit y el push. |
| La IA rellenaba **todas** las marcas «[Completa aquí…]» por orden | Con la presidencia vacía, la deliberación del punto 1 acababa en «Presidencia:». |
| La misma nota se enviaba a todos los puntos | Todas las deliberaciones salían parecidas. |
| La función de IA no tenía límite de uso | Una secretaría podía gastar la clave sin control. |
| El bucket `logos` se podía listar | Revelaba los UUID de las asociaciones. |
| «3 en totals» y la vista previa del logo invisible | Detalles visibles en la demo. |

💡 **Lección**: revisar no es solo «¿compila?». Pasaban los 129 tests, pero ninguno probaba un acta con la presidencia sin rellenar.

## 20.2 La IA escribe en su sitio

`aplicarRedaccionIA` ya no busca «cualquier marca». Recorre el acta línea a línea, recuerda en qué «### N.» está y solo sustituye la línea `*Deliberaciones:* [Completa aquí…]` de ese punto:

```ts
if (numeroActual !== null && DELIBERACION_PENDIENTE.test(linea)) {
  const redaccion = porNumero.get(numeroActual)
  return redaccion ? `*Deliberaciones:* ${redaccion}` : linea
}
```

El editor muestra un campo de notas por cada punto pendiente (`deliberacionesPendientes`), y solo se envían los puntos con nota. Los tests cubren la presidencia vacía, un punto escrito a mano y un punto sin votación.

## 20.3 Límite de uso en la base de datos

La función de Netlify, antes de llamar al proveedor, llama con el token de la secretaría a `registrar_uso_ia(p_asamblea)`:

- comprueba que es secretaría de esa asamblea;
- bloquea la asamblea un instante (`pg_advisory_xact_lock`) para que dos clics a la vez no se salten la cuenta;
- si ya hay 10 usos en la última hora, devuelve `limite_ia` y la función responde **429**.

Los usos se guardan en `usos_ia`, una tabla **sin permisos** para la app (como `intentos_acceso`). No se usa `registro_eventos`: ese registro justifica el acta y no debe llenarse con el gasto de la IA.

La función también corta al proveedor a los 20 segundos (`AbortSignal.timeout`, responde **504**) y, si la respuesta no es JSON, responde **502** en vez de romperse.

## 20.4 Información de privacidad

![Página de privacidad con los huecos que completa la asociación](img/revision-1-privacidad.jpg)

La página `/privacidad` es una **plantilla**: la app no sabe el CIF ni la dirección de cada asociación, así que deja los huecos «[Completa aquí…]» resaltados. Recoge lo que piden los arts. 13 y 14 RGPD: quién es la responsable, para qué y con qué base, qué datos (y que el voto secreto no queda unido a la persona), los encargados (Supabase en la UE, Netlify y, solo si se activa, el proveedor de IA en EE. UU.), los plazos, los derechos y la AEPD.

Avisos breves con enlace a «Más información»:

- en la **entrada del socio**, antes de escribir el código, con el nombre de la asociación;
- en **Censo y códigos**, recordando que no se añadan categorías especiales de datos.

No hace falta banner de cookies: solo se guarda la sesión, que es técnica (art. 22.2 LSSI).

## 20.5 Derechos de los socios

![Censo con «Exportar sus datos» y «Anonimizar» en cada socio](img/revision-2-derechos-censo.jpg)

| Botón | Función | Qué hace |
| --- | --- | --- |
| **Exportar sus datos** | `exportar_datos_socio(p_socio)` | Descarga `datos-socio-NNN-fecha.json` con la ficha, las asistencias, las delegaciones y los votos **nominales**. Los secretos no se incluyen porque no están unidos a nadie. |
| **Anonimizar** (dos clics) | `anonimizar_socio(p_socio)` | Nombre «Socio anonimizado NNN», sin email, de baja y sin códigos pendientes. No se permite con una asamblea en curso. |

Las actas definitivas **no cambian**: la asociación está obligada a conservarlas, y el derecho de supresión no se aplica a lo que hay que guardar por ley (art. 17.3.b RGPD). Tampoco cambian los recuentos, porque están guardados en cada punto.

## 20.6 Reiniciar la demostración sin romper la inmutabilidad

![Botón «Reiniciar demostración» al final de Configuración](img/revision-3-reiniciar-demo.jpg)

El reto: el acta definitiva y la asamblea finalizada **no se pueden borrar ni cambiar**, por diseño. ¿Cómo se vuelve a empezar la demo?

1. Una columna `asociaciones.es_demo`, verdadera solo para la asociación ficticia. Un trigger impide cambiarla desde la app: si no, cualquier secretaría podría marcar su asociación real como demo y borrarla.
2. `reiniciar_demo()` comprueba que quien llama es secretaría de una asociación demo.
3. Dentro de su transacción activa `asamblea.mantenimiento` y `asamblea.votacion`, borra las asambleas (con votos, delegaciones y actas), vuelve a crear el censo y la asamblea de `seed.sql`, y apaga las dos variables.
4. `proteger_acta_definitiva` respeta `asamblea.mantenimiento`. El navegador no puede activar esa variable: solo una función de la base de datos.

## 20.7 Comprobaciones

```powershell
npm test                    # 137 tests
npm run comprobar-supabase  # incluye: la demo está marcada y sin sesión no se reinicia ni se exportan datos
```

| Prueba | Resultado esperado |
| --- | --- |
| Exportar los datos de Ana | JSON con su ficha, 2 asistencias y su delegación |
| Anonimizar dos veces al mismo socio | La segunda responde «ya estaba anonimizado» |
| Usar la IA 11 veces en una hora | La 11.ª responde «límite» |
| Cambiar `es_demo` desde la app | «No se puede cambiar si una asociación es de demostración.» |
| Guardar un logo de una web externa | Lo rechaza la restricción `asociaciones_logo_url_valida` |

## 20.8 Guion de la demo

El guion de 5 minutos, con qué decir en cada pantalla y qué hacer si algo falla, está en [docs/guion-demo.md](../guion-demo.md).
