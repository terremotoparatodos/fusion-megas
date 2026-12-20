// Pantallas fuera de la ronda: inicio, sala de espera, revelación y final.
import { json, texto } from '../game/exportar';
import type { Vista } from '../game/partida';
import { fusionar, RONDAS } from '../game/rules';
import type { Invitado } from '../net/anfitrion';
import { esc, fichaFusion } from './piezas';

export const REGLAS = `<ol class="reglas">
  <li>Son <b>${RONDAS} rondas</b>. En cada una salen <b>3 Megas al azar</b>, las mismas para los dos.</li>
  <li>Cada uno arma <b>una fusión</b> en secreto: los <b>stats</b> de una Mega, el <b>tipo</b> de otra y la <b>habilidad</b> de la tercera.</li>
  <li>Elegís <b>4 movimientos</b>, con <b>al menos uno de cada Mega</b>. También elegís qué Mega se ve (el <b>aspecto</b>), para despistar.</li>
  <li>Cuando confirman los dos, se revelan las fusiones de la ronda.</li>
  <li>Al final, cada uno tiene ${RONDAS} fusiones y se pelean en Showdown al mejor de 3 (el que pierde cada pelea banea una del rival).</li>
</ol>`;

export function inicioAnfitrion(root: HTMLElement, crear: (nombre: string) => void) {
  root.innerHTML = `<section class="tarjeta inicio">
    <h1>Fusión de Megas</h1>
    ${REGLAS}
    <form data-form><label>Tu nombre <input name="nombre" maxlength="12" required autocomplete="off" value="GUTI"></label>
    <button class="primario">Crear sala</button></form>
  </section>`;
  root.querySelector('form')!.addEventListener('submit', (ev) => {
    ev.preventDefault();
    crear(String(new FormData(ev.target as HTMLFormElement).get('nombre') || ''));
  });
}

export function salaAnfitrion(root: HTMLElement, s: { codigo: string; link: string; invitado: Invitado }, acc: { empezar(): void; cerrar(): void }) {
  const inv = s.invitado;
  root.innerHTML = `<section class="tarjeta">
    <h2>Sala <span class="codigo">${esc(s.codigo)}</span></h2>
    <p>Pasale este enlace a tu rival:</p>
    <div class="link"><input readonly value="${esc(s.link)}"><button data-copiar>Copiar</button></div>
    <p class="estado-inv">${inv.ocupado
      ? `<b>${esc(inv.nombre)}</b> ${inv.conectado ? '<span class="ok">está conectado ✓</span>' : '<span class="pensando">entró pero se desconectó</span>'}`
      : '<span class="pensando">Esperando que entre alguien…</span>'}</p>
    <div class="botones"><button class="primario" data-empezar ${inv.ocupado ? '' : 'disabled'}>Empezar el draft</button>
    <button data-cerrar>Cerrar sala</button></div>
    ${REGLAS}
  </section>`;
  root.querySelector('[data-copiar]')!.addEventListener('click', (ev) => copiar(s.link, ev.target as HTMLButtonElement));
  root.querySelector('[data-empezar]')!.addEventListener('click', acc.empezar);
  root.querySelector('[data-cerrar]')!.addEventListener('click', () => { if (confirm('¿Cerrar la sala? Se pierde la partida.')) acc.cerrar(); });
}

export function entrarInvitado(root: HTMLElement, codigo: string, entrar: (n: string) => void) {
  root.innerHTML = `<section class="tarjeta inicio">
    <h1>Fusión de Megas</h1>
    <p>Te invitaron a la sala <span class="codigo">${esc(codigo)}</span>.</p>
    ${REGLAS}
    <form><label>Tu nombre <input name="nombre" maxlength="12" required autocomplete="off" value="SKY"></label>
    <button class="primario">Entrar</button></form>
  </section>`;
  root.querySelector('form')!.addEventListener('submit', (ev) => {
    ev.preventDefault();
    entrar(String(new FormData(ev.target as HTMLFormElement).get('nombre') || ''));
  });
}

export function esperaInvitado(root: HTMLElement, anfitrion: string, hostConectado: boolean) {
  root.innerHTML = `<section class="tarjeta">
    <h2>Esperando que ${anfitrion ? `<b>${esc(anfitrion)}</b>` : 'el anfitrión'} empiece el draft…</h2>
    ${hostConectado ? '' : '<p class="pensando">La pantalla del anfitrión no está conectada ahora.</p>'}
    ${REGLAS}
  </section>`;
}

/** Revelación de la ronda que acaba de cerrar, por encima de la pantalla. */
export function revelar(v: Vista, k: number, cerrar: () => void) {
  const capa = document.createElement('div');
  capa.className = 'capa';
  const yo = fusionar(v.rondas[k], v.yo.equipo[k]);
  const rival = fusionar(v.rondas[k], v.rival.equipo[k]);
  capa.innerHTML = `<div class="revelacion">
    <h2>Ronda ${k + 1}: ¡se revelan!</h2>
    <div class="par">${fichaFusion(yo, { titulo: v.yo.nombre })}${fichaFusion(rival, { titulo: v.rival.nombre })}</div>
    <button class="primario" data-seguir>${v.ronda >= v.total ? 'Ver los equipos' : `Ir a la ronda ${k + 2}`}</button>
  </div>`;
  const fuera = () => { capa.remove(); cerrar(); };
  capa.querySelector('[data-seguir]')!.addEventListener('click', fuera);
  document.body.append(capa);
  (capa.querySelector('[data-seguir]') as HTMLButtonElement).focus();
}

export function final(root: HTMLElement, v: Vista, acc?: { otra(): void; cerrar(): void }) {
  const lado = (nombre: string, eq: Vista['yo']['equipo']) => `<div class="lado-final"><h2>${esc(nombre)}</h2>
    <div class="grilla">${eq.map((e, k) => fichaFusion(fusionar(v.rondas[k], e), { titulo: `${k + 1}` })).join('')}</div></div>`;
  root.innerHTML = `<section class="final">
    <header class="barra"><h1>¡Draft terminado!</h1>
      <div class="botones"><button data-texto>Copiar resumen</button><button data-json>Descargar draft (JSON)</button>
      ${acc ? '<button data-otra>Otra partida</button><button data-cerrar>Cerrar sala</button>' : ''}</div></header>
    <p class="nota">Siguiente paso: pelear en Showdown al mejor de 3 (el que pierde cada pelea banea una fusión del rival). El servidor de Showdown con estas fusiones todavía no está armado: por ahora guardá el JSON.</p>
    ${lado(v.yo.nombre, v.yo.equipo)}${lado(v.rival.nombre, v.rival.equipo)}
  </section>`;
  root.querySelector('[data-texto]')!.addEventListener('click', (ev) => copiar(texto(v), ev.target as HTMLButtonElement));
  root.querySelector('[data-json]')!.addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(json(v), null, 2)], { type: 'application/json' }));
    a.download = `fusion-megas-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  if (acc) {
    root.querySelector('[data-otra]')!.addEventListener('click', () => { if (confirm('¿Empezar otra partida en la misma sala?')) acc.otra(); });
    root.querySelector('[data-cerrar]')!.addEventListener('click', () => { if (confirm('¿Cerrar la sala?')) acc.cerrar(); });
  }
}

function copiar(t: string, b: HTMLButtonElement) {
  const antes = b.textContent;
  navigator.clipboard.writeText(t).then(
    () => { b.textContent = '¡Copiado!'; },
    () => { b.textContent = 'No se pudo copiar'; },
  ).finally(() => setTimeout(() => { b.textContent = antes; }, 1500));
}
