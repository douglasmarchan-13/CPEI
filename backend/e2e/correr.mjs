/**
 * Pruebas de punta a punta contra una API real (npm run test:e2e).
 * Requisitos: base de PRUEBA con database/schema.sql + database/seed.sql y la API corriendo
 * en E2E_API_URL (por defecto http://localhost:3999/api). Ver backend/README.md.
 */
import { probarAislamiento } from './aislamiento.e2e.mjs'
import { probarAnulaciones } from './anulaciones.e2e.mjs'
import { probarBitacora } from './bitacora.e2e.mjs'
import { probarCatalogo } from './catalogo.e2e.mjs'
import { probarPagos, probarPagosDeCaja } from './pagos.e2e.mjs'
import { probarProveedores } from './proveedores.e2e.mjs'
import { probarResurtir } from './resurtir.e2e.mjs'
import { probarTienda } from './tienda.e2e.mjs'
import { API, esperarApi, totalFallas } from './util.mjs'

await esperarApi()
console.log(`API: ${API}`)
await probarProveedores()
await probarPagos()
await probarPagosDeCaja()
await probarAnulaciones()
await probarResurtir()
await probarCatalogo()
await probarTienda()
await probarAislamiento()
await probarBitacora()

const fallas = totalFallas()
console.log(fallas ? `\n${fallas} ${fallas === 1 ? 'falla' : 'fallas'}` : '\nTodo bien')
process.exit(fallas ? 1 : 0)
