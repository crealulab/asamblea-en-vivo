import { Fragment } from 'react'

import { leerBloques, leerTrozos } from '../lib/markdown'

function EnLinea({ texto }: { texto: string }) {
  return (
    <>
      {leerTrozos(texto).map((t, i) =>
        t.negrita ? <strong key={i}>{t.texto}</strong> : t.cursiva ? <em key={i}>{t.texto}</em> : <Fragment key={i}>{t.texto}</Fragment>,
      )}
    </>
  )
}

/** Muestra el acta (Markdown) con estilo de documento. Es también lo que se imprime en el PDF. */
export default function TextoActa({ markdown }: { markdown: string }) {
  return (
    <div className="space-y-3 leading-relaxed">
      {leerBloques(markdown).map((b, i) => {
        if (b.tipo === 'titulo') {
          if (b.nivel === 1) return <h1 key={i} className="text-2xl font-extrabold"><EnLinea texto={b.texto} /></h1>
          if (b.nivel === 2) return <h2 key={i} className="mt-6 border-b border-tinta/20 pb-1 text-lg font-bold break-after-avoid"><EnLinea texto={b.texto} /></h2>
          return <h3 key={i} className="mt-4 font-bold break-after-avoid"><EnLinea texto={b.texto} /></h3>
        }
        if (b.tipo === 'lista') {
          const Lista = b.ordenada ? 'ol' : 'ul'
          return (
            <Lista key={i} className={`${b.ordenada ? 'list-decimal' : 'list-disc'} space-y-1 pl-6`}>
              {b.elementos.map((e, j) => (
                <li key={j}>
                  <EnLinea texto={e} />
                </li>
              ))}
            </Lista>
          )
        }
        return (
          <p key={i} className={b.texto.includes('[Completa aquí') ? 'rounded bg-ambar/20 px-1 print:bg-transparent' : ''}>
            <EnLinea texto={b.texto} />
          </p>
        )
      })}
    </div>
  )
}
