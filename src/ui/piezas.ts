// Piezas de HTML que se repiten (cartas, barras de stats, tipos). Todo texto que viene de afuera pasa por esc().
import { ABILITIES, MOVES, STAT_NOMBRES, total, usaSpriteBase, type Mega } from '../data/dex';
import type { Fusion } from '../game/rules';
import { defensa, TIPO_ES } from '../game/tipos';

export const esc = (t: unknown) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const spriteUrl = (m: Mega) => `${import.meta.env.BASE_URL}sprites/${m.sprite}.png`;

export function sprite(m: Mega, clase = 'sprite') {
  const marca = usaSpriteBase(m) ? '<span class="marca-mega" title="Todavía no hay sprite de esta Mega: se ve su forma base">MEGA</span>' : '';
  return `<div class="${clase}"><img src="${spriteUrl(m)}" alt="${esc(m.name)}" loading="lazy">${marca}</div>`;
}

export const tipo = (t: string) => `<span class="tipo t-${esc(t.toLowerCase())}">${esc(TIPO_ES[t] ?? t)}</span>`;
export const tipos = (ts: readonly string[]) => `<span class="tipos">${ts.map(tipo).join('')}</span>`;

export function stats(s: readonly number[]) {
  const filas = s.map((v, i) => `<div class="stat"><span>${STAT_NOMBRES[i]}</span><b>${v}</b><i style="--w:${Math.min(100, (v / 200) * 100)}%;--h:${Math.min(120, v * 0.8)}"></i></div>`).join('');
  return `<div class="stats">${filas}<div class="stat total"><span>Total</span><b>${total(s)}</b></div></div>`;
}

export const habilidad = (a: string) => `<div class="habilidad"><b>${esc(a)}</b><small>${esc(ABILITIES[a] ?? '')}</small></div>`;

const CAT = { F: 'Físico', E: 'Especial', S: 'Estado' } as const;
export function movimiento(id: string, stabTipos?: readonly string[]) {
  const m = MOVES[id];
  if (!m) return '';
  const stab = stabTipos && m.c !== 'S' && stabTipos.includes(m.t) ? '<em class="stab" title="Mismo tipo que la fusión (STAB)">STAB</em>' : '';
  const pot = m.p ? m.p : '—';
  const pre = m.a ? `${m.a}%` : '—';
  return `<span class="mov-nombre">${esc(m.n)}${stab}</span>${tipo(m.t)}<span class="mov-cat c-${m.c}" title="${CAT[m.c]}">${CAT[m.c][0]}</span><span class="mov-num" title="Potencia / precisión">${pot} · ${pre}</span>`;
}

export function debilidades(ts: readonly string[]) {
  const etiqueta = (x: number) => (x === 0 ? 'Inmune' : x === 0.25 ? '×¼' : x === 0.5 ? '×½' : `×${x}`);
  return `<div class="debilidades">${defensa(ts).map((g) => `<div class="deb x-${String(g.x).replace('.', '_')}"><span>${etiqueta(g.x)}</span>${g.tipos.map(tipo).join('')}</div>`).join('')}</div>`;
}

/** Ficha completa de una fusión (vista previa, revelación y final). */
export function fichaFusion(f: Fusion, opts: { titulo?: string; incompleta?: boolean } = {}) {
  const movs = f.moves.map((id) => `<li>${movimiento(id, f.types)}</li>`).join('')
    + Array.from({ length: Math.max(0, 4 - f.moves.length) }, () => '<li class="vacio">— movimiento —</li>').join('');
  return `<article class="ficha${opts.incompleta ? ' incompleta' : ''}">
    ${opts.titulo ? `<h3>${esc(opts.titulo)}</h3>` : ''}
    <div class="ficha-cabeza">${sprite(f.aspecto, 'sprite grande')}
      <div><div class="ficha-nombre">${esc(f.aspecto.name)}</div>${tipos(f.types)}
        <div class="origen">Stats de <b>${esc(f.deStats.name)}</b> · Tipo de <b>${esc(f.deTipo.name)}</b> · Habilidad de <b>${esc(f.deHabilidad.name)}</b></div>
      </div></div>
    ${stats(f.stats)}
    ${habilidad(f.ability)}
    <ul class="movs-ficha">${movs}</ul>
    ${debilidades(f.types)}
  </article>`;
}

/** Fila compacta para la tira de equipo. */
export const chipFusion = (f: Fusion, n: number) => `<div class="chip-fusion" title="${esc(`${f.aspecto.name} · ${f.ability} · ${f.moves.map((m) => MOVES[m]?.n).join(', ')}`)}">
  <span class="n">${n}</span>${sprite(f.aspecto, 'sprite mini')}${tipos(f.types)}</div>`;
