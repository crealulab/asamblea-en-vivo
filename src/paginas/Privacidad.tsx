import type { ReactNode } from 'react'
import { Link } from 'react-router'

import Logo from '../componentes/Logo'

/** Hueco que cada asociación rellena con sus datos antes de usar la app con socios reales. */
function Hueco({ children }: { children: ReactNode }) {
  return <mark className="rounded bg-ambar/25 px-1 text-tinta">[Completa aquí {children}]</mark>
}

function Apartado({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-bold">{titulo}</h2>
      <div className="mt-2 space-y-2 text-tinta/85">{children}</div>
    </section>
  )
}

/**
 * Información sobre protección de datos (arts. 13 y 14 RGPD). Es una plantilla: la asociación
 * que use la app debe completar los huecos marcados con sus datos.
 */
export default function Privacidad() {
  return (
    <div className="min-h-dvh">
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <header className="fondo-oscuro bg-tinta px-4 py-4 sm:px-8">
        <Link to="/" aria-label="Ir a la portada">
          <Logo claro />
        </Link>
      </header>

      <main id="contenido" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-10 sm:px-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-verde">Protección de datos</p>
        <h1 className="mt-1 text-3xl font-extrabold">Privacidad en las asambleas</h1>
        <p className="mt-3 rounded-xl bg-ambar/15 p-4 text-sm">
          Esta página es una <strong>plantilla</strong>. Antes de usar la app con socios reales, la asociación debe completar las
          partes resaltadas con sus propios datos.
        </p>

        <Apartado titulo="Quién trata tus datos">
          <p>
            La responsable es la asociación que convoca la asamblea: <Hueco>el nombre de la asociación</Hueco>, con CIF{' '}
            <Hueco>el CIF</Hueco> y domicilio en <Hueco>la dirección</Hueco>. Puedes contactar con su secretaría en{' '}
            <Hueco>el email de contacto</Hueco>.
          </p>
        </Apartado>

        <Apartado titulo="Para qué">
          <p>
            Para gestionar la asamblea: comprobar quién asiste y a quién representa, calcular el quórum, recoger las votaciones y
            redactar el acta.
          </p>
        </Apartado>

        <Apartado titulo="Con qué base jurídica">
          <p>
            La relación con la asociación como socio y sus estatutos (art. 6.1.b RGPD) y las obligaciones legales de la asociación
            de llevar la relación de asociados y el libro de actas (art. 6.1.c RGPD y Ley Orgánica 1/2002, del Derecho de
            Asociación).
          </p>
        </Apartado>

        <Apartado titulo="Qué datos">
          <ul className="list-disc space-y-1 pl-5">
            <li>Nombre, apellidos, número de socio, email (opcional) y si tienes derecho a voto.</li>
            <li>
              Tu asistencia a cada asamblea, la hora de llegada y las delegaciones de voto, también las que autorizas desde tu móvil
              con tu código (con su fecha y hora).
            </li>
            <li>
              Tu <strong>email</strong>, si consta en el censo, se usa solo para enviarte las convocatorias con tu código personal
              y el enlace a la asamblea.
            </li>
            <li>
              Tu voto. En las votaciones <strong>secretas</strong> el voto no queda unido a tu persona: al cerrar la votación solo
              queda constancia de que votaste, no de qué. En las votaciones <strong>nominales</strong> sí se guarda qué votaste y
              consta en el acta.
            </li>
          </ul>
          <p>No se piden DNI, teléfono, dirección ni datos del móvil.</p>
        </Apartado>

        <Apartado titulo="Quién más los trata (encargados)">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Supabase</strong>: base de datos y sesiones, en servidores de la Unión Europea (Fráncfort).
            </li>
            <li>
              <strong>Netlify</strong>: alojamiento de la web.
            </li>
            <li>
              <strong>Brevo</strong> (Sendinblue SAS, Francia, Unión Europea): envío de los correos de convocatoria, solo si la
              asociación lo usa. Recibe tu nombre, tu email y tu código personal de esa asamblea.
            </li>
            <li>
              <strong>Proveedor de IA</strong>, solo si la asociación activa la redacción con IA (viene apagada). Por defecto es
              OpenAI, en Estados Unidos, con las garantías del art. 46 RGPD o del Marco de Privacidad de Datos UE-EE. UU. Solo
              recibe los títulos de los puntos y las notas que escribe la secretaría, <strong>nunca nombres de socios</strong>.
            </li>
          </ul>
        </Apartado>

        <Apartado titulo="Cuánto tiempo">
          <ul className="list-disc space-y-1 pl-5">
            <li>Los códigos personales y las sesiones del móvil se borran al finalizar la asamblea.</li>
            <li>Tus datos del censo se conservan mientras seas socio.</li>
            <li>
              Las actas se conservan según los estatutos y la ley, porque forman parte del libro de actas: <Hueco>el plazo que
              fijen vuestros estatutos</Hueco>.
            </li>
          </ul>
        </Apartado>

        <Apartado titulo="Verificación pública de las actas">
          <p>
            Cada acta definitiva lleva un código y un QR para comprobar que es auténtica en <strong>/verificar</strong>. Esa página
            pública solo muestra el nombre de la asociación, el título y la fecha de la asamblea, la fecha del acta y su huella
            digital: <strong>nunca el texto del acta ni ningún dato personal</strong>.
          </p>
        </Apartado>

        <Apartado titulo="Tus derechos">
          <p>
            Puedes pedir el acceso a tus datos, su rectificación, supresión, oposición, limitación y portabilidad escribiendo a la
            secretaría de la asociación (<Hueco>el email de contacto</Hueco>). La secretaría puede descargar todos tus datos en un
            archivo o anonimizarlos desde la propia app. Las actas definitivas no se modifican, porque la asociación está obligada
            a conservarlas (art. 17.3.b RGPD).
          </p>
          <p>
            Si crees que no se han atendido bien tus derechos, puedes reclamar ante la Agencia Española de Protección de Datos en{' '}
            <a href="https://www.aepd.es" className="font-semibold text-verde underline" rel="noreferrer" target="_blank">
              aepd.es
            </a>
            .
          </p>
        </Apartado>

        <Apartado titulo="Almacenamiento en tu navegador">
          <p>
            La app guarda en tu navegador solo lo imprescindible para mantener la sesión abierta. No usa cookies de publicidad ni de
            analítica, así que no necesita un aviso de cookies (art. 22.2 de la Ley 34/2002, LSSI).
          </p>
        </Apartado>

        <Link to="/" className="mt-10 inline-block font-semibold text-verde underline">
          ← Volver a la portada
        </Link>
      </main>
    </div>
  )
}
