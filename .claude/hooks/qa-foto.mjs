#!/usr/bin/env node
// Detecta cambios de backend/ y frontend/ que todavía no revisa el subagente qa-e2e.
//
// Guarda una "foto" (ruta → hash de git) de los archivos modificados o nuevos. Pendiente = archivo
// cuyo hash actual no coincide con la foto. Se compara contra la foto y no contra HEAD porque los
// cambios suelen quedarse sin commit varios días: así solo cuenta lo nuevo desde la última revisión.
//
// Modos:
//   --stop                Hook Stop de Claude Code: si hay pendientes, bloquea el fin del turno y pide qa-e2e
//   --pendientes          Imprime los archivos pendientes (uno por línea)
//   --guardar <archivos…> Marca como revisados SOLO esos archivos (lo corre qa-e2e con los que revisó);
//                         sin archivos marca todos los pendientes (solo a mano, si sabes que nadie más trabaja)
//   --revisado "motivo" [archivos…]  Igual, para cambios sin nada que probar (CSS, textos, comentarios)
//   --desmarcar <archivos…>          Vuelve a dejar pendientes esos archivos

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Carpetas vigiladas (relativas a la raíz del repo)
// (backend/database: el esquema y las migraciones cambian lo que responde el API; seed.sql y demo.sql son datos)
const VIGILADAS = ['backend/src', 'backend/database', 'frontend/src'];

// Lo que no se prueba por UI ni por API: pruebas unitarias, estilos y documentación
const IGNORADOS = [
  /\.(test|spec)\.[cm]?[jt]sx?$/,
  /(^|\/)__tests__\//,
  /\.(css|md)$/,
  /^backend\/database\/(seed|demo)\.sql$/,
];

function git(args, opciones = {}) {
  return execFileSync('git', args, { cwd: raiz, encoding: 'utf8', ...opciones });
}

const raiz = (() => {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd(),
      encoding: 'utf8',
    }).trim();
  } catch {
    return process.env.CLAUDE_PROJECT_DIR || process.cwd();
  }
})();

const rutaFoto = join(raiz, '.claude', '.qa-foto.json');

// Archivos modificados, nuevos o borrados respecto a HEAD dentro de las carpetas vigiladas
function archivosCambiados() {
  const salida = git(['status', '--porcelain=v1', '-z', '--untracked-files=all', '--', ...VIGILADAS]);
  const partes = salida.split('\0').filter(Boolean);
  const archivos = [];
  for (let i = 0; i < partes.length; i++) {
    const estado = partes[i].slice(0, 2);
    const ruta = partes[i].slice(3);
    // En renombres (R/C) la siguiente parte es la ruta original: se salta
    if (estado[0] === 'R' || estado[0] === 'C') i++;
    if (IGNORADOS.some((re) => re.test(ruta))) continue;
    archivos.push({ ruta, borrado: estado.includes('D') });
  }
  return archivos;
}

// Mapa ruta → hash del contenido actual ("borrado" si ya no existe)
function fotoActual() {
  const archivos = archivosCambiados();
  const existentes = archivos.filter((a) => !a.borrado && existsSync(join(raiz, a.ruta)));
  const mapa = {};
  if (existentes.length) {
    const hashes = git(['hash-object', '--stdin-paths'], {
      input: existentes.map((a) => a.ruta).join('\n'),
    })
      .trim()
      .split(/\r?\n/);
    existentes.forEach((a, i) => (mapa[a.ruta] = hashes[i]));
  }
  for (const a of archivos) if (!(a.ruta in mapa)) mapa[a.ruta] = 'borrado';
  return mapa;
}

function leerFoto() {
  try {
    return JSON.parse(readFileSync(rutaFoto, 'utf8')).archivos || {};
  } catch {
    return {};
  }
}

function pendientes() {
  const anterior = leerFoto();
  const actual = fotoActual();
  return Object.keys(actual)
    .filter((ruta) => anterior[ruta] !== actual[ruta])
    .sort();
}

// Acepta rutas con \ o / y relativas a la raíz
const normalizar = (ruta) => ruta.replace(/\\/g, '/').replace(/^\.\//, '');

function guardar(motivo, soloEstos = []) {
  let historial = [];
  try {
    historial = JSON.parse(readFileSync(rutaFoto, 'utf8')).historial || [];
  } catch {}
  const filtro = new Set(soloEstos.map(normalizar));
  const revisados = pendientes().filter((r) => !filtro.size || filtro.has(r));
  const ignorados = [...filtro].filter((r) => !revisados.includes(r));
  if (revisados.length) {
    historial.push({ fecha: new Date().toISOString(), motivo: motivo || 'qa-e2e', archivos: revisados });
  }
  // Se conserva la foto anterior y solo se actualizan los revisados: lo demás sigue pendiente
  const actual = fotoActual();
  const archivos = { ...leerFoto() };
  for (const r of revisados) archivos[r] = actual[r];
  for (const r of Object.keys(archivos)) if (!(r in actual)) delete archivos[r];
  const datos = { archivos, historial: historial.slice(-50) };
  writeFileSync(rutaFoto, JSON.stringify(datos, null, 2) + '\n');
  console.log(
    revisados.length
      ? `Foto actualizada: ${revisados.length} archivo(s) marcados como revisados.`
      : 'Foto actualizada: no había pendientes.',
  );
  if (ignorados.length) console.log(`No estaban pendientes (no se marcaron): ${ignorados.join(', ')}`);
  const quedan = pendientes();
  if (quedan.length) console.log(`Siguen pendientes ${quedan.length}: ${quedan.join(', ')}`);
}

function desmarcar(rutas) {
  let datos = { archivos: {}, historial: [] };
  try {
    datos = JSON.parse(readFileSync(rutaFoto, 'utf8'));
  } catch {}
  for (const r of rutas.map(normalizar)) delete datos.archivos[r];
  writeFileSync(rutaFoto, JSON.stringify(datos, null, 2) + '\n');
  console.log(`Pendientes otra vez: ${rutas.length} archivo(s).`);
}

function leerEntrada() {
  try {
    const texto = readFileSync(0, 'utf8');
    return texto ? JSON.parse(texto) : {};
  } catch {
    return {};
  }
}

const [modo, ...resto] = process.argv.slice(2);

try {
  if (modo === '--stop') {
    const entrada = leerEntrada();
    // Ya se bloqueó una vez en este turno: no se repite para no caer en bucle
    if (entrada.stop_hook_active) process.exit(0);
    const lista = pendientes();
    if (!lista.length) process.exit(0);
    const mostrados = lista.slice(0, 40).map((r) => `- ${r}`).join('\n');
    const extra = lista.length > 40 ? `\n… y ${lista.length - 40} más` : '';
    const reason =
      `Hay ${lista.length} archivo(s) de backend/frontend cambiados que el subagente qa-e2e todavía no revisa:\n` +
      `${mostrados}${extra}\n\n` +
      'Antes de terminar, invoca el subagente "qa-e2e" (herramienta Agent, subagent_type "qa-e2e") y pásale: ' +
      '(1) las reglas de la característica tal como las escribió el usuario, sin resumirlas; ' +
      '(2) de esta lista, SOLO los archivos que cambiaste en esta conversación (los de otra sesión los atiende esa sesión: no los envíes ni preguntes por ellos); (3) qué cambiaste y por qué. Él crea o ajusta las pruebas, las corre y actualiza la foto. ' +
      'Si el cambio no tiene nada que probar (solo estilos, comentarios o textos sin regla), corre en su lugar ' +
      '`node .claude/hooks/qa-foto.mjs --revisado "<motivo>" <archivos…>` y dile al usuario por qué no hubo pruebas.';
    process.stdout.write(JSON.stringify({ decision: 'block', reason }));
    process.exit(0);
  }
  if (modo === '--pendientes') {
    const lista = pendientes();
    console.log(lista.length ? lista.join('\n') : '(sin pendientes)');
    process.exit(0);
  }
  if (modo === '--guardar') {
    guardar('qa-e2e', resto);
    process.exit(0);
  }
  if (modo === '--revisado') {
    const [motivo = '', ...archivos] = resto;
    if (!motivo.trim()) {
      console.error('Falta el motivo: --revisado "<por qué no hay nada que probar>"');
      process.exit(1);
    }
    guardar(`sin pruebas: ${motivo.trim()}`, archivos);
    process.exit(0);
  }
  if (modo === '--desmarcar') {
    if (!resto.length) {
      console.error('Faltan los archivos: --desmarcar <archivo> [...]');
      process.exit(1);
    }
    desmarcar(resto);
    process.exit(0);
  }
  console.error('Uso: qa-foto.mjs --stop | --pendientes | --guardar [archivos…] | --revisado "motivo" [archivos…] | --desmarcar <archivos…>');
  process.exit(1);
} catch (error) {
  // Un fallo del script nunca debe trabar la sesión: avisa y deja terminar
  console.error(`qa-foto: ${error.message}`);
  process.exit(0);
}
