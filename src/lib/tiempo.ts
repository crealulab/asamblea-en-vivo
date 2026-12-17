import { useEffect, useState } from 'react'

/** Hora actual que se actualiza sola cada «cadaMs» (para habilitar botones cuando llega una hora). */
export function useAhora(cadaMs = 15_000): Date {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), cadaMs)
    return () => clearInterval(id)
  }, [cadaMs])
  return ahora
}

/** «18:30» a partir de una fecha. */
export function horaDe(fecha: Date): string {
  return fecha.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
}
