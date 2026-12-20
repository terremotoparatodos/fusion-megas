// Arranque: sin ?sala → pantalla del anfitrión; con ?sala=CÓDIGO → pantalla del invitado.
// Decide qué pantalla mostrar y monta la ronda una sola vez por ronda (después sólo la refresca).
import './ui/styles.css';
import type { Vista } from './game/partida';
import { anfitrion } from './net/anfitrion';
import { invitado } from './net/invitado';
import { normalizarCodigo } from './net/red';
import { esc } from './ui/piezas';
import { entrarInvitado, esperaInvitado, final, inicioAnfitrion, revelar, salaAnfitrion } from './ui/pantallas';
import { montarRonda } from './ui/ronda';

const root = document.querySelector<HTMLElement>('#app')!;
const barra = document.querySelector<HTMLElement>('#estado')!;
const codigo = normalizarCodigo(new URLSearchParams(location.search).get('sala'));

let montada = '';
let ronda: ReturnType<typeof montarRonda> | null = null;
let ultimaRonda: number | null = null;
let revelando = false;
let programado = false;

const juego = codigo ? invitado(codigo, pedir) : anfitrion(pedir);

function pedir() {
  if (programado) return;
  programado = true;
  queueMicrotask(() => { programado = false; dibujar(); });
}

function clave(v: Vista | null): string {
  if (juego.rol === 'anfitrion') {
    if (!juego.abierta) return 'inicio';
    if (!v) return `sala:${juego.invitado.ocupado}:${juego.invitado.conectado}:${juego.invitado.nombre}`;
  } else {
    if (!juego.nombre) return 'entrar';
    if (!v) return `espera:${juego.anfitrion}:${juego.hostConectado}`;
  }
  return v!.ronda >= v!.total ? 'fin' : `ronda:${v!.ronda}`;
}

function dibujar() {
  const v = juego.vista;
  const c = juego.conexion;
  const abierta = juego.rol === 'invitado' ? !!juego.nombre : juego.abierta;
  barra.innerHTML = abierta
    ? `<span class="con ${c.kind}">${esc(c.text)}</span> · Sala <b>${esc(juego.codigo)}</b> · ${esc(juego.nombre)}`
    : '';
  const aviso = juego.aviso;
  if (aviso) avisar(aviso);

  // Revelación: la ronda avanzó mientras mirábamos.
  if (v && ultimaRonda !== null && v.ronda > ultimaRonda && !revelando) {
    const k = v.ronda - 1;
    revelando = true;
    revelar(v, k, () => { revelando = false; });
  }
  if (v) ultimaRonda = v.ronda;
  else ultimaRonda = null;

  const k = clave(v);
  if (k === montada && ronda && v) { ronda.actualizar(v); return; }
  montada = k;
  ronda = null;
  if (k === 'inicio' && juego.rol === 'anfitrion') return inicioAnfitrion(root, juego.crear);
  if (k === 'entrar' && juego.rol === 'invitado') return entrarInvitado(root, juego.codigo, juego.entrar);
  if (k.startsWith('sala') && juego.rol === 'anfitrion') {
    return salaAnfitrion(root, { codigo: juego.codigo, link: juego.link, invitado: juego.invitado }, { empezar: juego.empezar, cerrar: juego.cerrar });
  }
  if (k.startsWith('espera') && juego.rol === 'invitado') return esperaInvitado(root, juego.anfitrion, juego.hostConectado);
  if (!v) return;
  if (k === 'fin') return final(root, v, juego.rol === 'anfitrion' ? { otra: juego.otraPartida, cerrar: juego.cerrar } : undefined);
  ronda = montarRonda(root, v, v.yo.borrador, { borrador: juego.borrador, confirmar: juego.confirmar, cambiar: juego.cambiar });
  window.scrollTo(0, 0);
}

function avisar(t: string) {
  const d = document.createElement('div');
  d.className = 'aviso';
  d.textContent = t;
  document.body.append(d);
  setTimeout(() => d.remove(), 4000);
}

dibujar();
