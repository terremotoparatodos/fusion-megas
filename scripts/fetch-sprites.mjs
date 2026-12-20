// Baja una sola vez los sprites de las Megas desde el servidor de sprites de Pokémon Showdown a public/sprites/
// (el juego no depende de sitios ajenos mientras se juega). Despacio: un pedido a la vez, con pausa.
// Si una Mega nueva todavía no tiene sprite, guarda el de su especie base (el juego le pone la marca MEGA).
//
//   npm run sprites            (salta los que ya están)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dex = JSON.parse(readFileSync(new URL('../src/data/dex.json', import.meta.url), 'utf8'));
const dir = fileURLToPath(new URL('../public/sprites/', import.meta.url));
mkdirSync(dir, { recursive: true });

const BASE = 'https://play.pokemonshowdown.com/sprites';
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const toID = (t) => t.toLowerCase().replace(/[^a-z0-9]/g, '');

async function bajar(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'fusion-megas (juego casero; descarga única de sprites)' } });
  await pausa(400);
  if (!r.ok) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  return buf.length > 500 ? buf : null;
}

const faltan = [];
for (const m of dex.megas) {
  const file = `${dir}${m.sprite}.png`;
  if (existsSync(file)) continue;
  const intentos = [`home-centered/${m.sprite}`, `dex/${m.sprite}`];
  let buf = null;
  for (const p of intentos) { buf = await bajar(`${BASE}/${p}.png`); if (buf) break; }
  if (!buf) {
    faltan.push(m.name);
    buf = await bajar(`${BASE}/home-centered/${toID(m.base)}.png`) ?? await bajar(`${BASE}/dex/${toID(m.base)}.png`);
  }
  if (buf) writeFileSync(file, buf);
  else console.warn('Sin sprite:', m.name);
}
// Lista de las que usan el sprite base, para marcarlas en el juego.
const listaFile = fileURLToPath(new URL('../src/data/sprites-base.json', import.meta.url));
const previa = existsSync(listaFile) ? JSON.parse(readFileSync(listaFile, 'utf8')) : [];
const lista = [...new Set([...previa, ...faltan])].sort();
writeFileSync(listaFile, JSON.stringify(lista, null, 1));
console.log(`Listo. Con sprite de la especie base: ${lista.length ? lista.join(', ') : 'ninguna'}`);
