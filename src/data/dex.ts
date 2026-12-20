// Acceso tipado a los datos generados por scripts/build-data.mjs (Pokémon Showdown).
import raw from './dex.json';
import spritesBase from './sprites-base.json';

export type StatTuple = [number, number, number, number, number, number];

export interface Mega {
  id: string;
  name: string;
  base: string;
  num: number;
  types: string[];
  stats: StatTuple;
  ability: string;
  sprite: string;
  moves: string[];
}

export interface Move {
  n: string;   // nombre (en inglés, como en Showdown)
  t: string;   // tipo
  c: 'F' | 'E' | 'S'; // físico / especial / estado
  p: number;   // potencia (0 = variable o sin daño)
  a: number;   // precisión (0 = no falla)
  pr: number;  // prioridad
  d: string;   // descripción corta (Showdown, en inglés)
}

interface DexData {
  fuente: string;
  megas: Mega[];
  moves: Record<string, Move>;
  abilities: Record<string, string>;
}

const data = raw as unknown as DexData;

export const FUENTE = data.fuente;
export const MEGAS: readonly Mega[] = data.megas;
export const MOVES: Readonly<Record<string, Move>> = data.moves;
export const ABILITIES: Readonly<Record<string, string>> = data.abilities;

const porId = new Map(MEGAS.map((m) => [m.id, m]));
const conSpriteBase = new Set<string>(spritesBase as string[]);

export function mega(id: string): Mega {
  const m = porId.get(id);
  if (!m) throw new Error(`Mega desconocida: ${id}`);
  return m;
}
export const esMega = (id: unknown): id is string => typeof id === 'string' && porId.has(id);
export const usaSpriteBase = (m: Mega) => conSpriteBase.has(m.name);
export const STAT_NOMBRES = ['PS', 'Ata', 'Def', 'AtE', 'DfE', 'Vel'] as const;
export const total = (s: readonly number[]) => s.reduce((a, b) => a + b, 0);
