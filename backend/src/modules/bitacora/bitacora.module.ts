import {
  Controller,
  Get,
  Injectable,
  Logger,
  Module,
  Query,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common'
import { APP_INTERCEPTOR } from '@nestjs/core'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { InjectDataSource } from '@nestjs/typeorm'
import { Type } from 'class-transformer'
import { IsIn, IsInt, IsISO8601, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator'
import { mergeMap, type Observable } from 'rxjs'
import type { DataSource } from 'typeorm'
import { Roles, SesionActual, type Sesion } from '../../common/sesion'
import { CATEGORIAS, describir, type Categoria } from './acciones'

/* ---------- Qué se guarda ---------- */

/** Campos que nunca se guardan (contraseñas, tokens…; "actual" y "nueva" son las del cambio de contraseña) */
const SECRETO = /pass|token|secret|jwt|^actual$|^nueva$/i
/** Rutas de las que no se guarda nada de lo enviado */
const SIN_DATOS = /password|recuperar|enlace/i
const MAX_DETALLE = 16_000

/** Copia del cuerpo sin secretos y con listas largas recortadas */
export function limpiarDetalle(v: unknown, nivel = 0): unknown {
  if (v === null || typeof v !== 'object') return v
  if (nivel > 5) return '…'
  if (Array.isArray(v)) {
    const lista = v.slice(0, 50).map((x) => limpiarDetalle(x, nivel + 1))
    return v.length > 50 ? [...lista, `… y ${v.length - 50} más`] : lista
  }
  return Object.fromEntries(
    Object.entries(v as Record<string, unknown>)
      .filter(([k]) => !SECRETO.test(k))
      .map(([k, x]) => [k, limpiarDetalle(x, nivel + 1)]),
  )
}

const igual = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/**
 * Qué cambió en una edición: { campo: [antes, después] } de los campos que se mandaron.
 * "Después" sale de la respuesta (ya limpia y guardada) o, si no viene ahí, del cuerpo.
 */
export function cambiosDe(antes: Record<string, unknown> | undefined, body: unknown, respuesta: unknown) {
  if (!antes || !body || typeof body !== 'object') return undefined
  const r = (respuesta && typeof respuesta === 'object' ? respuesta : {}) as Record<string, unknown>
  const cambios: Record<string, [unknown, unknown]> = {}
  for (const [campo, enviado] of Object.entries(body as Record<string, unknown>)) {
    if (SECRETO.test(campo) || !(campo in antes)) continue
    const despues = campo in r ? r[campo] : enviado
    if (!igual(antes[campo], despues)) cambios[campo] = [antes[campo] ?? null, despues ?? null]
  }
  return Object.keys(cambios).length ? cambios : undefined
}

/* ---------- Servicio ---------- */

export class FiltroBitacoraDto {
  /** Desde (ISO). @example 2026-12-01 */
  @IsOptional()
  @IsISO8601()
  desde?: string

  /** Hasta (ISO, sin incluir). @example 2026-12-19 */
  @IsOptional()
  @IsISO8601()
  hasta?: string

  @IsOptional()
  @IsUUID()
  usuario?: string

  @IsOptional()
  @IsIn(CATEGORIAS)
  categoria?: Categoria

  /** Busca en lo que pasó y en la referencia (folio, clave…) */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  buscar?: string

  /** Para la página siguiente: el "siguiente" de la respuesta anterior */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  antesDe?: number

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limite?: number
}

interface Peticion {
  method: string
  route?: { path?: string }
  params?: Record<string, string>
  body?: unknown
  sesion?: Sesion
}

@Injectable()
export class BitacoraService {
  private readonly log = new Logger('Bitacora')

  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /** Clave de la acción: 'POST /pedidos/:folio/abonos' */
  static clave(req: Peticion) {
    const ruta = (req.route?.path ?? '').replace(/^\/api(?=\/|$)/, '') || '/'
    return `${req.method.toUpperCase()} ${ruta}`
  }

  /** Anota una petición que terminó bien. Nunca truena la petición: si falla, solo queda en el log. */
  async registrar(req: Peticion, respuesta: unknown) {
    const s = req.sesion
    if (!s?.empresaId) return // super admin o rutas públicas
    try {
      const clave = BitacoraService.clave(req)
      const params = req.params ?? {}
      const d = describir(clave, { params, body: req.body, respuesta })
      if (!d) return
      const cambios = cambiosDe(s.bitacora?.antes, req.body, respuesta)
      let detalle: Record<string, unknown> = {
        ...(Object.keys(params).length ? { params } : {}),
        ...(SIN_DATOS.test(clave) ? {} : { datos: limpiarDetalle(req.body ?? {}) }),
      }
      if (cambios) detalle.cambios = cambios
      if (JSON.stringify(detalle).length > MAX_DETALLE) detalle = { recortado: true, ...(cambios ? { cambios } : {}) }
      await this.db.query(
        `insert into bitacora (empresa_id, usuario_id, usuario_nombre, categoria, accion, referencia, resumen, detalle)
         values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          s.empresaId,
          s.usuarioId || null,
          s.nombre ?? '',
          d.categoria,
          clave,
          (d.referencia ?? '').slice(0, 200),
          d.resumen.slice(0, 1000),
          detalle,
        ],
      )
    } catch (e) {
      this.log.error(`No se pudo anotar en la bitácora: ${(e as Error).message}`)
    }
  }

  /** Lo más reciente primero; de 100 en 100 (con "siguiente" para pedir más) */
  async listar(s: Sesion, f: FiltroBitacoraDto) {
    const limite = f.limite ?? 100
    const cond = ['empresa_id = $1']
    const args: unknown[] = [s.empresaId]
    const agregar = (sql: string, v: unknown) => {
      args.push(v)
      cond.push(sql.replace('?', `$${args.length}`))
    }
    if (f.desde) agregar('fecha >= ?', new Date(f.desde))
    if (f.hasta) agregar('fecha < ?', new Date(f.hasta))
    if (f.usuario) agregar('usuario_id = ?', f.usuario)
    if (f.categoria) agregar('categoria = ?', f.categoria)
    if (f.antesDe) agregar('id < ?', f.antesDe)
    if (f.buscar?.trim()) {
      args.push(`%${f.buscar.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`)
      cond.push(`(resumen ilike $${args.length} or referencia ilike $${args.length} or usuario_nombre ilike $${args.length})`)
    }
    args.push(limite + 1)
    const filas: Record<string, unknown>[] = await this.db.query(
      `select id, fecha, usuario_id, usuario_nombre, categoria, accion, referencia, resumen, detalle
         from bitacora where ${cond.join(' and ')}
        order by id desc
        limit $${args.length}`,
      args,
    )
    const hay = filas.length > limite
    const lista = filas.slice(0, limite)
    return {
      entradas: lista.map((r) => {
        const detalle = (r.detalle ?? {}) as { cambios?: Record<string, [unknown, unknown]> }
        return {
          id: Number(r.id),
          fecha: r.fecha as Date,
          usuarioId: (r.usuario_id as string | null) ?? null,
          usuario: r.usuario_nombre as string,
          categoria: r.categoria as Categoria,
          accion: r.accion as string,
          referencia: r.referencia as string,
          resumen: r.resumen as string,
          cambios: Object.entries(detalle.cambios ?? {}).map(([campo, [antes, despues]]) => ({ campo, antes, despues })),
          detalle,
        }
      }),
      siguiente: hay ? Number(lista.at(-1)!.id) : null,
    }
  }
}

/* ---------- Interceptor: anota todo lo que cambia datos ---------- */

const CAMBIAN = new Set(['POST', 'PATCH', 'PUT', 'DELETE'])

@Injectable()
export class BitacoraInterceptor implements NestInterceptor {
  constructor(private readonly bitacora: BitacoraService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (ctx.getType() !== 'http') return next.handle()
    const req = ctx.switchToHttp().getRequest<Peticion>()
    if (!CAMBIAN.has(req.method.toUpperCase())) return next.handle()
    // Solo si terminó bien. Se anota antes de responder: si el usuario vio "listo", ya quedó en la bitácora
    // (registrar nunca truena: un error de la bitácora no echa para atrás lo que ya se guardó)
    return next.handle().pipe(
      mergeMap(async (respuesta) => {
        await this.bitacora.registrar(req, respuesta)
        return respuesta
      }),
    )
  }
}

/* ---------- Consulta (solo gerente) ---------- */

@ApiTags('Bitácora')
@ApiBearerAuth()
@Controller('bitacora')
export class BitacoraController {
  constructor(private readonly bitacora: BitacoraService) {}

  /** Quién cambió qué y cuándo, de lo más reciente a lo más antiguo */
  @Roles('gerente')
  @Get()
  listar(@SesionActual() s: Sesion, @Query() f: FiltroBitacoraDto) {
    return this.bitacora.listar(s, f)
  }
}

@Module({
  controllers: [BitacoraController],
  providers: [BitacoraService, { provide: APP_INTERCEPTOR, useClass: BitacoraInterceptor }],
})
export class BitacoraModule {}
