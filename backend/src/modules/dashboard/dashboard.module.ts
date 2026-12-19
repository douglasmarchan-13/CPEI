import { BadRequestException, Controller, Get, Injectable, Module, NotFoundException, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { InjectDataSource } from '@nestjs/typeorm'
import { IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator'
import type { DataSource } from 'typeorm'
import { Roles, SesionActual, type Sesion } from '../../common/sesion'

const DIA = /^\d{4}-\d{2}-\d{2}$/

export class FiltroDashboardDto {
  /** Primer día (YYYY-MM-DD, hora local de la empresa). Predeterminado: inicio del mes. */
  @IsOptional()
  @Matches(DIA, { message: 'desde debe tener el formato AAAA-MM-DD' })
  desde?: string

  /** Último día incluido (YYYY-MM-DD). Predeterminado: hoy. */
  @IsOptional()
  @Matches(DIA, { message: 'hasta debe tener el formato AAAA-MM-DD' })
  hasta?: string

  /** Solo las ventas de este vendedor (usuario de la misma empresa) */
  @IsOptional()
  @IsUUID('all', { message: 'vendedor_id no es válido' })
  vendedor_id?: string

  /** Solo los pedidos (y sus abonos) de esta escuela. Clave corta: bj, mh… */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  escuela?: string
}

const n = (v: unknown) => Number(v ?? 0)

/**
 * Métricas para el gerente.
 * - "Ventas" = importe de los pedidos levantados en el periodo (por quien los levantó).
 * - "Cobrado" = abonos recibidos en el periodo (por quien los cobró).
 * Siempre filtrado por la empresa de la sesión; con vendedor_id, además por ese usuario.
 */
@Injectable()
export class DashboardService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async metricas(s: Sesion, f: FiltroDashboardDto) {
    const [{ hoy, inicio_mes }]: { hoy: string; inicio_mes: string }[] = await this.db.query(
      `select to_char((now() at time zone $1)::date, 'YYYY-MM-DD') as hoy,
              to_char(date_trunc('month', now() at time zone $1)::date, 'YYYY-MM-DD') as inicio_mes`,
      [s.zona],
    )
    const desde = f.desde ?? inicio_mes
    const hasta = f.hasta ?? hoy
    if (desde > hasta) throw new BadRequestException('La fecha inicial no puede ser posterior a la final')
    if ((Date.parse(hasta) - Date.parse(desde)) / 86_400_000 > 366) throw new BadRequestException('El periodo no puede pasar de un año')
    const vendedor = f.vendedor_id ?? null
    const escuela = f.escuela || null
    if (vendedor) {
      const [existe] = await this.db.query(`select 1 from usuarios where id = $1 and empresa_id = $2 and rol in ('gerente', 'vendedor')`, [
        vendedor,
        s.empresaId,
      ])
      if (!existe) throw new NotFoundException('Ese vendedor no es de tu empresa')
    }

    // $1 empresa · $2 zona · $3 desde · $4 hasta · $5 vendedor (o null = todos) · $6 clave de escuela (o null = todas)
    const p = [s.empresaId, s.zona, desde, hasta, vendedor, escuela]
    const deLaEscuela = (pedidoId: string) =>
      `($6::text is null or exists (select 1 from pedidos px join escuelas ex on ex.id = px.escuela_id
                                     where px.id = ${pedidoId} and ex.clave = $6::text))`
    const pedidosDelPeriodo = `
      select pe.id, pe.folio, pe.alumno, pe.fecha, pe.usuario_id,
             (select coalesce(sum(i.cantidad * i.precio_unitario), 0) from pedido_items i where i.pedido_id = pe.id) as total,
             (select coalesce(sum(i.cantidad), 0) from pedido_items i where i.pedido_id = pe.id) as piezas,
             (select coalesce(sum(a.monto), 0) from abonos a where a.pedido_id = pe.id and a.anulado_en is null) as abonado
        from pedidos pe
       where pe.empresa_id = $1
         and pe.cancelado_en is null
         and (pe.fecha at time zone $2)::date between $3::date and $4::date
         and ($5::uuid is null or pe.usuario_id = $5::uuid)
         and ${deLaEscuela('pe.id')}`
    const abonosDelPeriodo = `
      select a.monto, a.fecha, a.usuario_id
        from abonos a
       where a.empresa_id = $1
         and a.anulado_en is null
         and (a.fecha at time zone $2)::date between $3::date and $4::date
         and ($5::uuid is null or a.usuario_id = $5::uuid)
         and ${deLaEscuela('a.pedido_id')}`

    const [vendedores, [tot], [cob], porVendedor, porDia, ultimos] = await Promise.all([
      this.db.query(
        `select id, nombre, rol, activo from usuarios where empresa_id = $1 and rol in ('gerente', 'vendedor') order by activo desc, nombre`,
        [s.empresaId],
      ),
      this.db.query(
        `select count(*) as pedidos, coalesce(sum(total), 0) as ventas, coalesce(sum(piezas), 0) as piezas,
                coalesce(sum(greatest(total - abonado, 0)), 0) as saldo
           from (${pedidosDelPeriodo}) x`,
        p,
      ),
      this.db.query(`select count(*) as abonos, coalesce(sum(monto), 0) as cobrado from (${abonosDelPeriodo}) x`, p),
      this.db.query(
        `with v as (select id, nombre from usuarios where empresa_id = $1 and rol in ('gerente', 'vendedor')
                     union all select null, 'Sin vendedor asignado'),
              pe as (${pedidosDelPeriodo}),
              ab as (${abonosDelPeriodo})
         select v.id as usuario_id, v.nombre,
                (select count(*) from pe where pe.usuario_id is not distinct from v.id) as pedidos,
                (select coalesce(sum(total), 0) from pe where pe.usuario_id is not distinct from v.id) as ventas,
                (select coalesce(sum(monto), 0) from ab where ab.usuario_id is not distinct from v.id) as cobrado
           from v
          where ($5::uuid is null or v.id = $5::uuid)
          order by ventas desc, cobrado desc, v.nombre`,
        p,
      ),
      this.db.query(
        `with dias as (select generate_series($3::date, $4::date, interval '1 day')::date as dia),
              pe as (${pedidosDelPeriodo}),
              ab as (${abonosDelPeriodo})
         select to_char(d.dia, 'YYYY-MM-DD') as dia,
                (select coalesce(sum(total), 0) from pe where (pe.fecha at time zone $2)::date = d.dia) as ventas,
                (select coalesce(sum(monto), 0) from ab where (ab.fecha at time zone $2)::date = d.dia) as cobrado
           from dias d order by d.dia`,
        p,
      ),
      this.db.query(
        `select pe.folio, pe.alumno, pe.fecha, pe.total, pe.abonado, u.nombre as vendedor
           from (${pedidosDelPeriodo}) pe left join usuarios u on u.id = pe.usuario_id
          order by pe.fecha desc limit 10`,
        p,
      ),
    ])

    const pedidos = n(tot.pedidos)
    const ventas = n(tot.ventas)
    return {
      rango: { desde, hasta },
      vendedorId: vendedor,
      escuela,
      vendedores: (vendedores as { id: string; nombre: string; rol: string; activo: boolean }[]).map((v) => ({ ...v })),
      totales: {
        pedidos,
        ventas,
        piezas: n(tot.piezas),
        ticketPromedio: pedidos ? Math.round((ventas / pedidos) * 100) / 100 : 0,
        saldoPendiente: n(tot.saldo),
        abonos: n(cob.abonos),
        cobrado: n(cob.cobrado),
      },
      porVendedor: (porVendedor as Record<string, unknown>[])
        .map((r) => ({
          usuarioId: r.usuario_id as string | null,
          nombre: r.nombre as string,
          pedidos: n(r.pedidos),
          ventas: n(r.ventas),
          cobrado: n(r.cobrado),
        }))
        // La fila "Sin vendedor asignado" solo si tiene algo
        .filter((r) => r.usuarioId || r.pedidos || r.cobrado),
      porDia: (porDia as Record<string, unknown>[]).map((r) => ({ dia: r.dia as string, ventas: n(r.ventas), cobrado: n(r.cobrado) })),
      ultimosPedidos: (ultimos as Record<string, unknown>[]).map((r) => ({
        folio: r.folio as string,
        alumno: r.alumno as string,
        fecha: r.fecha as Date,
        total: n(r.total),
        saldo: Math.max(0, n(r.total) - n(r.abonado)),
        vendedor: (r.vendedor as string | null) ?? null,
      })),
    }
  }
}

@ApiTags('Dashboard')
@ApiBearerAuth()
@Roles('gerente')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  /** Métricas consolidadas de la empresa; con ?vendedor_id=… solo las de ese vendedor; con ?escuela=… solo esa escuela */
  @Get()
  metricas(@SesionActual() s: Sesion, @Query() f: FiltroDashboardDto) {
    return this.dashboard.metricas(s, f)
  }
}

@Module({
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
