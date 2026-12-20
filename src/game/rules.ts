// Reglas del draft (sin DOM, se prueban con vitest).
//
// Cada ronda salen 3 Megas (las mismas para los dos jugadores). Cada jugador arma UNA fusión:
//   - stats de una Mega, tipo de otra y habilidad de la tercera (siempre las tres distintas);
//   - 4 movimientos, con al menos uno aprendible por cada una de las 3 Megas;
//   - el aspecto (qué Mega se ve) lo elige el jugador: sirve para despistar al rival.
// Se juegan RONDAS rondas; al final cada uno tiene RONDAS fusiones y pelean en Showdown.
import { mega, MOVES, type Mega, type StatTuple } from '../data/dex';

export const RONDAS = 8;
export const POR_RONDA = 3;
export const MOVS = 4;

export type Idx = 0 | 1 | 2;
export interface Eleccion {
  stats: Idx;
  tipo: Idx;
  habilidad: Idx;
  aspecto: Idx;
  movs: { id: string; de: Idx }[];
}

export interface Fusion {
  aspecto: Mega;
  deStats: Mega;
  deTipo: Mega;
  deHabilidad: Mega;
  types: string[];
  stats: StatTuple;
  ability: string;
  moves: string[];
}

// ---------- azar con semilla (los dos ven el mismo sorteo) ----------
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sortea las rondas: ninguna Mega se repite en toda la partida y no salen dos de la misma especie juntas. */
export function sortear(seed: number, pool: readonly Mega[], rondas = RONDAS): string[][] {
  if (pool.length < rondas * POR_RONDA) throw new Error('No hay suficientes Megas para sortear');
  const r = rng(seed);
  const bolsa = [...pool];
  for (let i = bolsa.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [bolsa[i], bolsa[j]] = [bolsa[j], bolsa[i]];
  }
  const out: string[][] = [];
  while (out.length < rondas) {
    const ronda: Mega[] = [];
    for (let i = 0; i < bolsa.length && ronda.length < POR_RONDA; i++) {
      if (ronda.some((m) => m.base === bolsa[i].base)) continue;
      ronda.push(bolsa.splice(i, 1)[0]);
      i--;
    }
    if (ronda.length < POR_RONDA) throw new Error('No se pudo armar una ronda sin especies repetidas');
    out.push(ronda.map((m) => m.id));
  }
  return out;
}

export const eleccionInicial = (): Eleccion => ({ stats: 0, tipo: 1, habilidad: 2, aspecto: 0, movs: [] });

const esIdx = (v: unknown): v is Idx => v === 0 || v === 1 || v === 2;

/** Limpia una elección que llega de la red (forma, tamaños). No dice si es válida: eso lo hace `validar`. */
export function normalizar(v: unknown): Eleccion | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (!esIdx(o.stats) || !esIdx(o.tipo) || !esIdx(o.habilidad) || !esIdx(o.aspecto) || !Array.isArray(o.movs)) return null;
  if (o.movs.length > MOVS) return null;
  const movs: Eleccion['movs'] = [];
  for (const m of o.movs) {
    if (!m || typeof m !== 'object') return null;
    const { id, de } = m as Record<string, unknown>;
    if (typeof id !== 'string' || id.length > 40 || !esIdx(de)) return null;
    movs.push({ id, de });
  }
  return { stats: o.stats, tipo: o.tipo, habilidad: o.habilidad, aspecto: o.aspecto, movs };
}

/** null si la elección vale para esas 3 Megas; si no, el motivo (para mostrar). */
export function validar(ids: readonly string[], e: Eleccion): string | null {
  const ms = ids.map(mega);
  if (new Set([e.stats, e.tipo, e.habilidad]).size !== 3) return 'Stats, tipo y habilidad tienen que salir de Megas distintas.';
  if (e.movs.length !== MOVS) return `Elegí ${MOVS} movimientos (llevás ${e.movs.length}).`;
  if (new Set(e.movs.map((m) => m.id)).size !== MOVS) return 'Hay un movimiento repetido.';
  for (const m of e.movs) {
    if (!MOVES[m.id]) return 'Movimiento desconocido.';
    if (!ms[m.de].moves.includes(m.id)) return `${ms[m.de].name} no aprende ${MOVES[m.id].n}.`;
  }
  for (const i of [0, 1, 2] as Idx[]) {
    if (!e.movs.some((m) => m.de === i)) return `Falta al menos un movimiento de ${ms[i].name}.`;
  }
  return null;
}

/** Asigna un rol a una Mega; la que lo tenía se queda con el rol que soltó esta (siempre quedan las 3 distintas). */
export function asignarRol(e: Eleccion, rol: 'stats' | 'tipo' | 'habilidad', a: Idx): Eleccion {
  const n = { ...e };
  const roles = ['stats', 'tipo', 'habilidad'] as const;
  const otro = roles.find((r) => r !== rol && n[r] === a);
  if (otro) n[otro] = n[rol];
  n[rol] = a;
  return n;
}

export function alternarMov(e: Eleccion, id: string, de: Idx): Eleccion {
  const ya = e.movs.findIndex((m) => m.id === id);
  if (ya >= 0) {
    // Tocar el mismo movimiento desde la misma Mega lo saca; desde otra Mega cambia de dónde cuenta.
    if (e.movs[ya].de === de) return { ...e, movs: e.movs.filter((_, i) => i !== ya) };
    return { ...e, movs: e.movs.map((m, i) => (i === ya ? { id, de } : m)) };
  }
  if (e.movs.length >= MOVS) return e;
  return { ...e, movs: [...e.movs, { id, de }] };
}

export function fusionar(ids: readonly string[], e: Eleccion): Fusion {
  const ms = ids.map(mega);
  return {
    aspecto: ms[e.aspecto],
    deStats: ms[e.stats],
    deTipo: ms[e.tipo],
    deHabilidad: ms[e.habilidad],
    types: ms[e.tipo].types,
    stats: ms[e.stats].stats,
    ability: ms[e.habilidad].ability,
    moves: e.movs.map((m) => m.id),
  };
}
