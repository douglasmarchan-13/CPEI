import { useCallback, useRef, useState } from 'react'

/**
 * Evita guardar dos veces lo mismo (doble clic mientras la API responde).
 * `enviar(fn)` ignora la llamada si ya hay una en curso.
 */
export function useEnvio() {
  const ocupado = useRef(false)
  const [enviando, setEnviando] = useState(false)
  const enviar = useCallback(async (fn: () => Promise<void>) => {
    if (ocupado.current) return
    ocupado.current = true
    setEnviando(true)
    try {
      await fn()
    } finally {
      ocupado.current = false
      setEnviando(false)
    }
  }, [])
  return { enviando, enviar }
}
