// Salida del draft: resumen en texto (para pegar o anotar) y JSON (lo que va a usar el servidor de Showdown
// propio para crear las fusiones como Pokémon nuevos).
import { FUENTE, MOVES, STAT_NOMBRES } from '../data/dex';
import type { Vista } from './partida';
import { fusionar, type Eleccion } from './rules';
import { TIPO_ES } from './tipos';

function fusiones(v: Vista, eq: Eleccion[]) {
  return eq.map((e, k) => fusionar(v.rondas[k], e));
}

export function texto(v: Vista) {
  const bloque = (nombre: string, eq: Eleccion[]) => `== ${nombre} ==\n\n` + fusiones(v, eq).map((f, k) => [
    `${k + 1}. ${f.aspecto.name}  [${f.types.map((t) => TIPO_ES[t]).join('/')}]`,
    `   Stats de ${f.deStats.name}: ${f.stats.map((s, i) => `${s} ${STAT_NOMBRES[i]}`).join(' / ')}`,
    `   Tipo de ${f.deTipo.name} · Habilidad de ${f.deHabilidad.name}: ${f.ability}`,
    ...f.moves.map((m) => `   - ${MOVES[m].n}`),
  ].join('\n')).join('\n\n');
  return `Fusión de Megas — draft\n\n${bloque(v.yo.nombre, v.yo.equipo)}\n\n${bloque(v.rival.nombre, v.rival.equipo)}\n`;
}

export function json(v: Vista) {
  const lado = (nombre: string, eq: Eleccion[]) => ({
    nombre,
    fusiones: fusiones(v, eq).map((f) => ({
      aspecto: f.aspecto.id,
      stats: f.deStats.id,
      tipo: f.deTipo.id,
      habilidad: f.deHabilidad.id,
      types: f.types,
      baseStats: f.stats,
      ability: f.ability,
      moves: f.moves,
    })),
  });
  return { juego: 'fusion-megas', v: 1, datos: FUENTE, jugadores: [lado(v.yo.nombre, v.yo.equipo), lado(v.rival.nombre, v.rival.equipo)] };
}
