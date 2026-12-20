// Pantalla de una ronda: las 3 Megas, los roles, los movimientos y la vista previa de la fusión.
// Se monta una vez por ronda y después sólo se refresca (para no perder el foco del buscador ni el scroll).
import { mega, MOVES } from '../data/dex';
import { alternarMov, asignarRol, fusionar, MOVS, validar, type Eleccion, type Idx } from '../game/rules';
import type { Vista } from '../game/partida';
import { chipFusion, esc, fichaFusion, habilidad, movimiento, sprite, stats, tipos } from './piezas';

export interface Acciones {
  borrador(e: Eleccion): void;
  confirmar(e: Eleccion): void;
  cambiar(): void;
}

const ROLES = [['stats', 'Stats'], ['tipo', 'Tipo'], ['habilidad', 'Habilidad']] as const;

export function montarRonda(root: HTMLElement, v: Vista, inicial: Eleccion, acc: Acciones) {
  const ids = v.rondas[v.ronda];
  const ms = ids.map(mega);
  let e = inicial;
  let vista = v;

  root.innerHTML = `<section class="ronda">
    <header class="barra">
      <div class="ronda-n">Ronda <b>${v.ronda + 1}</b> de ${v.total}</div>
      <div class="rival" data-rival></div>
    </header>
    <div class="megas">${ms.map((m, i) => `
      <div class="mega" data-i="${i}">
        <div class="roles">${ROLES.map(([r, t]) => `<button class="rol" data-rol="${r}" data-i="${i}">${t}</button>`).join('')}
          <button class="rol aspecto" data-aspecto="${i}" title="Qué Mega se ve (para despistar)">Aspecto</button></div>
        <div class="mega-cabeza">${sprite(m)}<div><div class="mega-nombre">${esc(m.name)}</div>${tipos(m.types)}</div></div>
        ${stats(m.stats)}
        ${habilidad(m.ability)}
        <input class="buscar" type="search" placeholder="Buscar movimiento (${m.moves.length})" data-buscar="${i}">
        <ul class="movs">${m.moves.map((id) => `<li data-mov="${id}" data-de="${i}" data-txt="${esc(`${MOVES[id].n} ${MOVES[id].t}`.toLowerCase())}">${movimiento(id)}</li>`).join('')}</ul>
      </div>`).join('')}
    </div>
    <aside class="lado">
      <div data-previa></div>
      <div class="error" data-error></div>
      <div class="botones"><button class="primario" data-confirmar>Confirmar fusión</button><button data-cambiar hidden>Cambiar</button></div>
      <div class="equipos" data-equipos></div>
    </aside>
  </section>`;

  const $ = <T extends Element>(s: string) => root.querySelector(s) as T;
  const cambiar = (n: Eleccion) => { e = n; refrescar(); acc.borrador(e); };

  root.querySelector('.ronda')!.addEventListener('click', (ev) => {
    const t = (ev.target as HTMLElement).closest<HTMLElement>('[data-rol],[data-aspecto],[data-mov],[data-confirmar],[data-cambiar],[data-quitar]');
    if (!t) return;
    const listo = vista.yo.listo;
    if (t.dataset.cambiar !== undefined) return acc.cambiar();
    if (listo) return;
    if (t.dataset.rol) return cambiar(asignarRol(e, t.dataset.rol as 'stats', Number(t.dataset.i) as Idx));
    if (t.dataset.aspecto) return cambiar({ ...e, aspecto: Number(t.dataset.aspecto) as Idx });
    if (t.dataset.mov) return cambiar(alternarMov(e, t.dataset.mov, Number(t.dataset.de) as Idx));
    if (t.dataset.quitar) return cambiar({ ...e, movs: e.movs.filter((m) => m.id !== t.dataset.quitar) });
    if (t.dataset.confirmar !== undefined) {
      const error = validar(ids, e);
      if (error) { $<HTMLElement>('[data-error]').textContent = error; return; }
      acc.confirmar(e);
    }
  });
  root.querySelectorAll<HTMLInputElement>('[data-buscar]').forEach((inp) => inp.addEventListener('input', () => {
    const q = inp.value.trim().toLowerCase();
    inp.nextElementSibling!.querySelectorAll<HTMLElement>('li').forEach((li) => { li.hidden = !!q && !li.dataset.txt!.includes(q); });
  }));

  function refrescar() {
    const listo = vista.yo.listo;
    root.querySelector('.ronda')!.classList.toggle('bloqueada', listo);
    root.querySelectorAll<HTMLElement>('.rol[data-rol]').forEach((b) => {
      b.classList.toggle('activo', e[b.dataset.rol as 'stats'] === Number(b.dataset.i));
    });
    root.querySelectorAll<HTMLElement>('.rol[data-aspecto]').forEach((b) => b.classList.toggle('activo', e.aspecto === Number(b.dataset.aspecto)));
    root.querySelectorAll<HTMLElement>('.mega').forEach((card) => {
      const i = Number(card.dataset.i);
      card.classList.toggle('falta-mov', e.movs.length > 0 && !e.movs.some((m) => m.de === i));
    });
    root.querySelectorAll<HTMLElement>('li[data-mov]').forEach((li) => {
      const sel = e.movs.find((m) => m.id === li.dataset.mov);
      li.classList.toggle('elegido', !!sel && sel.de === Number(li.dataset.de));
      li.classList.toggle('elegido-otra', !!sel && sel.de !== Number(li.dataset.de));
    });

    const f = fusionar(ids, e);
    $<HTMLElement>('[data-previa]').innerHTML = fichaFusion(f, { titulo: 'Tu fusión', incompleta: e.movs.length < MOVS });
    // Los movimientos elegidos se sacan tocándolos acá (o de nuevo en la carta).
    const lista = $<HTMLElement>('[data-previa] .movs-ficha');
    lista.classList.add('editable');
    e.movs.forEach((m, k) => {
      const li = lista.children[k] as HTMLElement | undefined;
      if (li) { li.dataset.quitar = m.id; li.title = `De ${ms[m.de].name} — tocá para sacarlo`; }
    });

    const error = validar(ids, e);
    $<HTMLElement>('[data-error]').textContent = listo ? '' : (e.movs.length === MOVS && error ? error : '');
    const conf = $<HTMLButtonElement>('[data-confirmar]');
    conf.hidden = listo;
    conf.disabled = !!error;
    $<HTMLButtonElement>('[data-cambiar]').hidden = !listo;

    const r = vista.rival;
    $<HTMLElement>('[data-rival]').innerHTML = listo && !r.listo
      ? `<span class="esperando">Confirmaste. Esperando a <b>${esc(r.nombre)}</b>…</span>`
      : `<b>${esc(r.nombre)}</b> ${r.listo ? '<span class="ok">ya eligió ✓</span>' : '<span class="pensando">está eligiendo…</span>'}`;

    $<HTMLElement>('[data-equipos]').innerHTML = equipos(vista);
  }

  refrescar();
  return {
    actualizar(nv: Vista) { vista = nv; refrescar(); },
  };
}

export function equipos(v: Vista) {
  const fila = (nombre: string, eq: Eleccion[]) => `<div class="equipo"><h4>${esc(nombre)} <small>${eq.length}/${v.total}</small></h4>
    <div class="chips">${eq.map((x, k) => chipFusion(fusionar(v.rondas[k], x), k + 1)).join('') || '<span class="nada">Todavía nada</span>'}</div></div>`;
  return fila(`Tu equipo (${v.yo.nombre})`, v.yo.equipo) + fila(`Equipo de ${v.rival.nombre}`, v.rival.equipo);
}
