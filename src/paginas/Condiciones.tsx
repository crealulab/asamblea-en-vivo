import type { ReactNode } from 'react'

import PaginaSimple from '../componentes/PaginaSimple'
import { VERSION_CONDICIONES } from '../lib/alta'

function Hueco({ children }: { children: ReactNode }) {
  return <mark className="rounded bg-ambar/25 px-1 text-tinta">[Completa aquí {children}]</mark>
}

function Apartado({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-bold">
        {numero}. {titulo}
      </h2>
      <div className="mt-2 space-y-2 text-tinta/85">{children}</div>
    </section>
  )
}

/**
 * Condiciones de uso y contrato de encargado del tratamiento (art. 28 RGPD). Plantilla: quien opere
 * la app debe completar los huecos. La versión se guarda al aceptarla en el alta.
 */
export default function Condiciones() {
  const fecha = new Date(`${VERSION_CONDICIONES}T12:00:00Z`).toLocaleDateString('es-ES', { dateStyle: 'long' })
  return (
    <PaginaSimple ancho="max-w-3xl">
      <p className="text-sm font-semibold uppercase tracking-wide text-verde">Condiciones</p>
      <h1 className="mt-1 text-3xl font-extrabold">Condiciones de uso y encargo del tratamiento</h1>
      <p className="mt-2 text-sm text-tinta/70">
        Versión {VERSION_CONDICIONES} · {fecha}
      </p>
      <p className="mt-3 rounded-xl bg-ambar/15 p-4 text-sm">
        Este texto es una <strong>plantilla</strong>. Antes de ofrecer la app a asociaciones reales, quien la opere debe completar
        las partes resaltadas y revisarlo con asesoramiento jurídico.
      </p>

      <Apartado numero={1} titulo="Partes">
        <p>
          <strong>Responsable del tratamiento</strong>: la asociación que se da de alta, representada por la persona que crea la
          cuenta de secretaría, que declara tener autorización para ello.
        </p>
        <p>
          <strong>Encargada del tratamiento</strong>: quien presta el servicio «Asamblea en vivo»: <Hueco>nombre o razón social</Hueco>,
          con NIF <Hueco>NIF</Hueco> y contacto en <Hueco>email de contacto</Hueco>.
        </p>
      </Apartado>

      <Apartado numero={2} titulo="Qué ofrece el servicio">
        <p>
          Una aplicación web para preparar y celebrar asambleas: censo, registro de asistencia con QR, quórum, delegaciones,
          votaciones y borrador del acta. La asociación es quien decide qué asambleas celebra, a quién convoca y qué contiene el
          acta, y revisa el acta antes de darla por definitiva.
        </p>
      </Apartado>

      <Apartado numero={3} titulo="Uso correcto">
        <ul className="list-disc space-y-1 pl-5">
          <li>Guardar la contraseña de la secretaría y no compartir la cuenta.</li>
          <li>Subir solo los datos necesarios de los socios (número, nombre, apellidos, email opcional y derecho a voto).</li>
          <li>
            No subir categorías especiales de datos (salud, ideología, religión, afiliación sindical…) ni datos de terceros sin
            base jurídica.
          </li>
          <li>Completar la información de privacidad de la asociación antes de usar la app con socios reales.</li>
        </ul>
      </Apartado>

      <Apartado numero={4} titulo="Encargo del tratamiento (art. 28 RGPD)">
        <p>La encargada trata los datos de los socios solo para prestar el servicio y siguiendo las instrucciones de la asociación. Se compromete a:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>No usar los datos para fines propios ni cederlos a terceros, salvo obligación legal.</li>
          <li>Garantizar que las personas autorizadas a tratarlos guardan confidencialidad.</li>
          <li>Ayudar a la asociación a atender los derechos de los socios (la app permite exportar y anonimizar sus datos).</li>
          <li>Avisar sin dilación indebida, y en todo caso en 48 horas, de cualquier brecha de seguridad que conozca.</li>
          <li>Poner a disposición de la asociación la información necesaria para demostrar el cumplimiento y permitir auditorías razonables.</li>
        </ul>
      </Apartado>

      <Apartado numero={5} titulo="Subencargados">
        <p>La asociación autoriza a la encargada a usar estos subencargados:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Supabase</strong>: base de datos, autenticación y almacenamiento, en la Unión Europea (Fráncfort).
          </li>
          <li>
            <strong>Netlify</strong>: alojamiento de la aplicación web y ejecución de la función de IA.
          </li>
          <li>
            <strong>Brevo</strong> (Sendinblue SAS, Francia, Unión Europea), solo si la asociación envía las convocatorias por
            email: recibe el nombre, el email y el código personal de cada socio para esa asamblea.
          </li>
          <li>
            <strong>Proveedor de IA</strong>, solo si se activa la redacción opcional de deliberaciones: <Hueco>proveedor elegido; por defecto, OpenAI (EE. UU.)</Hueco>,
            con las garantías del art. 46 RGPD o el Marco de Privacidad de Datos UE-EE. UU. Solo recibe títulos de puntos y notas,
            nunca nombres de socios.
          </li>
        </ul>
        <p>La encargada avisará con antelación de cualquier cambio de subencargado para que la asociación pueda oponerse.</p>
      </Apartado>

      <Apartado numero={6} titulo="Medidas de seguridad">
        <ul className="list-disc space-y-1 pl-5">
          <li>Conexiones cifradas (HTTPS) y contraseñas que solo conoce su titular.</li>
          <li>Seguridad por filas en la base de datos: cada secretaría solo ve su asociación y cada socio solo lo suyo.</li>
          <li>Voto secreto real: al cerrar la votación se borra qué votó cada uno.</li>
          <li>Los códigos personales y las sesiones de los móviles se borran al finalizar la asamblea.</li>
          <li>Las actas definitivas no se pueden modificar; se corrigen con una rectificación.</li>
          <li>Límites de uso frente a abusos (intentos de código, registros de cuentas y peticiones a la IA).</li>
        </ul>
      </Apartado>

      <Apartado numero={7} titulo="Fin del servicio: devolución y borrado">
        <p>
          Cuando la asociación deje de usar el servicio, podrá descargar sus actas y los datos de sus socios. Después, la
          encargada borrará los datos en un plazo de <Hueco>plazo, por ejemplo 30 días</Hueco>, salvo lo que deba conservar por
          ley, y lo certificará si se le pide.
        </p>
      </Apartado>

      <Apartado numero={8} titulo="Responsabilidad y cambios">
        <p>
          El servicio se ofrece <Hueco>gratuitamente en fase de prueba / con las condiciones económicas acordadas</Hueco>. El
          cálculo del quórum y de las mayorías sigue la Ley Orgánica 1/2002 y las reglas que configure la asociación, que es
          quien debe comprobar que coinciden con sus estatutos.
        </p>
        <p>
          Si estas condiciones cambian, la app mostrará la versión nueva y pedirá aceptarla de nuevo. Cada aceptación queda
          registrada con su versión y su fecha.
        </p>
      </Apartado>

      <Apartado numero={9} titulo="Ley aplicable">
        <p>
          Ley española y Reglamento (UE) 2016/679. Para cualquier conflicto, los juzgados de <Hueco>ciudad</Hueco>.
        </p>
      </Apartado>
    </PaginaSimple>
  )
}
