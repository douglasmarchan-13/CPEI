/**
 * Preferencias de este dispositivo (no son datos del negocio, por eso
 * se guardan aparte y no se borran al restablecer los datos).
 */

const CLAVE_AYUDAS = 'cpei:ayudas-vistas'

/** Módulos cuya ayuda ya se mostró en este dispositivo */
export function ayudasVistas(): Set<string> {
  try {
    const crudo = localStorage.getItem(CLAVE_AYUDAS)
    const lista: unknown = crudo ? JSON.parse(crudo) : []
    return new Set(Array.isArray(lista) ? lista.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

export function guardarAyudasVistas(vistas: ReadonlySet<string>): void {
  try {
    localStorage.setItem(CLAVE_AYUDAS, JSON.stringify([...vistas]))
  } catch {
    // Modo privado o sin espacio: la ayuda volverá a salir, no pasa nada
  }
}
