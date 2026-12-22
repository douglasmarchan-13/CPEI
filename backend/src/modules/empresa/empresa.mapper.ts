import type { Empresa, Usuario } from '../../database/entities'

/** Datos de la tienda como los usa el frontend (TIENDA en catalogo.ts) */
export const mapEmpresa = (e: Empresa) => ({
  id: e.id,
  nombre: e.nombre,
  direccion: e.direccion,
  telefono: e.telefono,
  rfc: e.rfc,
  zonaHoraria: e.zonaHoraria,
  minimoExistencias: e.minimoExistencias,
  whatsappGerente: e.whatsappGerente,
})

export const mapUsuario = (u: Usuario) => ({
  id: u.id,
  empresaId: u.empresaId,
  nombre: u.nombre,
  email: u.email,
  rol: u.rol,
  activo: u.activo,
  debeCambiarPassword: u.debeCambiarPassword,
  ultimoAcceso: u.ultimoAcceso,
  creadoEn: u.creadoEn,
})
