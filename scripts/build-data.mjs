// Genera src/data/dex.json con las Megas y Primales del sorteo, sacadas de los datos de Pokémon Showdown
// (paquete `pokemon-showdown`, versión fijada en package.json). Así el draft usa exactamente los mismos
// stats, habilidades y movimientos que después va a usar la pelea en Showdown.
//
//   npm run data
//
// Movimientos: los que la Mega puede aprender en National Dex (incluye los de sus preevoluciones).
// Quedan afuera los movimientos Z, Max/G-Max, CAP, LGPE, los de KO en un golpe (cláusula OHKO de Showdown)
// y Poder Oculto (su tipo depende de los IV).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { Dex } = require('pokemon-showdown');

const MEGA_FORMES = /^(Mega|Mega-X|Mega-Y|Mega-Z|Primal|M-Mega|Curly-Mega)$/;
// Formas repetidas (mismo stats/tipo/habilidad que otra que ya entra) y Pokémon inventados (CAP).
const FUERA = new Set(['meowsticfmega', 'tatsugiridroopymega', 'tatsugiristretchymega', 'magearnaoriginalmega']);

const species = Dex.species.all().filter((s) => MEGA_FORMES.test(s.forme) && !FUERA.has(s.id) && s.isNonstandard !== 'CAP' && s.num > 0);

const moveOk = (m) => m.exists && !m.isZ && !m.isMax && !m.ohko && m.id !== 'hiddenpower' && !m.id.startsWith('hiddenpower')
  && !['Unobtainable', 'LGPE', 'CAP', 'Custom', 'Gigantamax'].includes(m.isNonstandard ?? '');

const moves = {};
const abilities = {};
const megas = species.map((s) => {
  const pool = [...Dex.species.getMovePool(s.id, true)]
    .map((id) => Dex.moves.get(id))
    .filter(moveOk)
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const m of pool) {
    moves[m.id] ??= {
      n: m.name,
      t: m.type,
      c: m.category === 'Physical' ? 'F' : m.category === 'Special' ? 'E' : 'S',
      p: m.basePower || 0,
      a: m.accuracy === true ? 0 : m.accuracy,
      pr: m.priority || 0,
      d: m.shortDesc || m.desc || '',
    };
  }
  const ability = s.abilities[0];
  const ab = Dex.abilities.get(ability);
  abilities[ability] ??= ab.shortDesc || ab.desc || '';
  const st = s.baseStats;
  return {
    id: s.id,
    name: s.name,
    base: s.baseSpecies,
    num: s.num,
    types: s.types,
    stats: [st.hp, st.atk, st.def, st.spa, st.spd, st.spe],
    ability,
    sprite: `${Dex.toID(s.baseSpecies)}-${Dex.toID(s.forme)}`,
    moves: pool.map((m) => m.id),
  };
}).sort((a, b) => a.num - b.num || a.name.localeCompare(b.name));

const out = { fuente: `pokemon-showdown ${require('pokemon-showdown/package.json').version}`, megas, moves, abilities };
const file = fileURLToPath(new URL('../src/data/dex.json', import.meta.url));
writeFileSync(file, JSON.stringify(out));
console.log(`${megas.length} Megas, ${Object.keys(moves).length} movimientos, ${Object.keys(abilities).length} habilidades → src/data/dex.json`);
const flojas = megas.filter((m) => m.moves.length < 30).map((m) => `${m.name} (${m.moves.length})`);
if (flojas.length) console.log('Pocas opciones de movimientos:', flojas.join(', '));
