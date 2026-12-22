# Narración del vídeo de demostración (2:11)

El vídeo se entiende sin sonido: cada escena lleva su subtítulo. Este texto es para quien quiera ponerle voz. Los tiempos son los del vídeo final (`asamblea-en-vivo-demo.mp4`, 1920x1080, fuera del repositorio). Las escenas de espera van aceleradas (ensayo y delegaciones ×1,8, votación ×1,6, acta ×1,3).

Para grabarlo de nuevo: con `npm run dev` arrancado (no hace falta ffmpeg: el montaje lo hace Edge con WebCodecs), `node scripts/grabar-video.mjs grabar --reiniciar --reiniciar-al-final` y después `node scripts/grabar-video.mjs montar`. Ojo: `--reiniciar` borra las asambleas de prueba de la asociación de demostración.

| Tiempo | En pantalla | Narración |
| --- | --- | --- |
| 0:00 | Título: «Asamblea en vivo» | Esto es Asamblea en vivo: la asamblea de tu asociación, en directo y sin papeles. |
| 0:05 | Portada y sala | En una asamblea se pierde media hora contando quién hay, quién representa a quién y cuántos votos hay. Y después alguien tarda una semana en escribir el acta. |
| 0:16 | Proyección con el QR y el móvil | El socio escanea el QR de la pantalla y escribe el código de su tarjeta. Sin descargar nada y sin crear cuentas. En la pantalla, el contador sube al momento. |
| 0:26 | Proyección: llegan socios | Hoy no tenemos a veinte socios en la sala, así que ensayamos. El modo ensayo simula llegadas con las mismas reglas que una asamblea real, y el quórum se calcula en directo con las reglas de los estatutos. |
| 0:42 | Sala: delegaciones | Las delegaciones de voto respetan el máximo que fijan los estatutos. Lo comprueba la base de datos, no la pantalla. |
| 0:55 | Proyección y móvil: votación | Abrimos la votación. Ana vota desde su móvil y llegan los demás votos. La pantalla solo enseña cuántos han votado: el voto es secreto de verdad. |
| 1:11 | Proyección: resultado animado | Al cerrar, las barras crecen y aparece el resultado, con la mayoría que toca aplicada. |
| 1:24 | Proyección y móvil: turno de palabra | ¿Quién quiere hablar? Ana pide la palabra desde el móvil y ve su puesto en la cola. La secretaría da la palabra y un cronómetro controla el tiempo de cada intervención. |
| 1:39 | Acta con QR | Al terminar, el acta sale sola, con todo lo que exige la ley. Al hacerla definitiva lleva un código y un QR. |
| 1:55 | Móvil: «Acta auténtica» | Cualquiera puede comprobar que el acta es auténtica y que nadie la ha tocado, sin ver ningún dato personal. |
| 2:05 | Cierre: lema y dirección | Asamblea en vivo: menos cuentas a mano, actas en minutos y privacidad desde el diseño. Pruébala en asamblea-en-vivo.netlify.app. |

Consejos para grabar la voz: habla despacio (unas 140 palabras por minuto), deja medio segundo de silencio entre escenas y graba en un sitio sin eco. Puedes unir voz y vídeo con cualquier editor (por ejemplo Clipchamp, que viene con Windows).
