/**
 * Pruebas de punta a punta contra una API real (npm run test:e2e).
 * Requisitos: base de PRUEBA con database/schema.sql + database/seed.sql y la API corriendo
 * en E2E_API_URL (por defecto http://localhost:3999/api). Ver backend/README.md.
 */
import { probarAnulaciones } from './anulaciones.e2e.mjs'
import { probarProveedores } from './proveedores.e2e.mjs'
import { API, esperarApi, totalFallas } from './util.mjs'

await esperarApi()
console.log(`API: ${API}`)
await probarProveedores()
await probarAnulaciones()

const fallas = totalFallas()
console.log(fallas ? `\n${fallas} ${fallas === 1 ? 'falla' : 'fallas'}` : '\nTodo bien')
process.exit(fallas ? 1 : 0)
