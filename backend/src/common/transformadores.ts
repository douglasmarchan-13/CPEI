import type { ValueTransformer } from 'typeorm'

/** Postgres regresa numeric como texto; aquí se convierte a number */
export const numerico: ValueTransformer = {
  to: (v: number | null | undefined) => v,
  from: (v: string | null) => (v === null || v === undefined ? null : Number(v)),
}

/** bigint de Postgres → number (los folios caben de sobra) */
export const entero: ValueTransformer = {
  to: (v: number | null | undefined) => v,
  from: (v: string | null) => (v === null || v === undefined ? null : Number(v)),
}
