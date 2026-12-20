// Estado de la partida. Lo lleva la pantalla del anfitrión (jugador 0); el invitado (jugador 1) sólo manda
// intenciones y recibe su «vista». Juego entre amigos: el anfitrión podría espiar abriendo las herramientas del
// navegador, pero la interfaz nunca le muestra la elección del rival antes de que los dos confirmen.
import { esMega, MEGAS } from '../data/dex';
import { eleccionInicial, normalizar, RONDAS, sortear, validar, type Eleccion } from './rules';

export interface Jugador {
  nombre: string;
  borrador: Eleccion;
  listo: boolean;
  equipo: Eleccion[]; // una por ronda terminada
}

export interface Partida {
  v: 1;
  seed: number;
  rondas: string[][];
  ronda: number; // ronda en juego; === RONDAS cuando terminó el draft
  jugadores: [Jugador, Jugador];
}

/** Lo que ve un jugador: nunca las rondas futuras ni lo que está eligiendo el rival. */
export interface Vista {
  v: 1;
  ronda: number;
  total: number;
  rondas: string[][]; // hasta la actual inclusive
  yo: Jugador;
  rival: { nombre: string; listo: boolean; equipo: Eleccion[] };
}

const jugador = (nombre: string): Jugador => ({ nombre, borrador: eleccionInicial(), listo: false, equipo: [] });

export function nueva(seed: number, nombres: [string, string]): Partida {
  return { v: 1, seed, rondas: sortear(seed, MEGAS), ronda: 0, jugadores: [jugador(nombres[0]), jugador(nombres[1])] };
}

export const terminada = (p: Partida) => p.ronda >= p.rondas.length;

export function vista(p: Partida, i: 0 | 1): Vista {
  const yo = p.jugadores[i];
  const r = p.jugadores[1 - i];
  return {
    v: 1,
    ronda: p.ronda,
    total: p.rondas.length,
    rondas: p.rondas.slice(0, Math.min(p.ronda + 1, p.rondas.length)),
    yo,
    rival: { nombre: r.nombre, listo: r.listo, equipo: r.equipo },
  };
}

export type Accion =
  | { t: 'borrador'; ronda: number; e: unknown }
  | { t: 'confirmar'; ronda: number; e: unknown }
  | { t: 'cambiar'; ronda: number };

export function accionValida(a: unknown): Accion | null {
  if (!a || typeof a !== 'object') return null;
  const o = a as Record<string, unknown>;
  if (!Number.isInteger(o.ronda)) return null;
  if (o.t === 'cambiar') return { t: 'cambiar', ronda: o.ronda as number };
  if (o.t === 'borrador' || o.t === 'confirmar') return { t: o.t, ronda: o.ronda as number, e: o.e };
  return null;
}

/** Aplica la acción de un jugador. Devuelve un mensaje de error para mostrarle, o null si salió bien. */
export function aplicar(p: Partida, i: 0 | 1, a: Accion): string | null {
  if (terminada(p)) return 'El draft ya terminó.';
  if (a.ronda !== p.ronda) return 'Esa ronda ya pasó.';
  const j = p.jugadores[i];
  if (a.t === 'cambiar') { j.listo = false; return null; }
  if (j.listo) return 'Ya confirmaste; tocá «Cambiar» para editar.';
  const e = normalizar(a.e);
  if (!e) return 'Elección inválida.';
  if (a.t === 'borrador') { j.borrador = e; return null; }
  const error = validar(p.rondas[p.ronda], e);
  if (error) return error;
  j.borrador = e;
  j.listo = true;
  if (p.jugadores.every((x) => x.listo)) cerrarRonda(p);
  return null;
}

function cerrarRonda(p: Partida) {
  for (const j of p.jugadores) {
    j.equipo.push(j.borrador);
    j.borrador = eleccionInicial();
    j.listo = false;
  }
  p.ronda++;
}

/** Revisa una vista que llega por la red antes de dibujarla (ids conocidos, elecciones con forma correcta). */
export function vistaValida(v: unknown): Vista | null {
  if (!v || typeof v !== 'object') return null;
  const x = v as Vista;
  if (x.v !== 1 || !Number.isInteger(x.ronda) || !Number.isInteger(x.total) || !Array.isArray(x.rondas)) return null;
  if (!x.rondas.every((r) => Array.isArray(r) && r.length === 3 && r.every(esMega))) return null;
  if (!x.yo || !x.rival || !Array.isArray(x.yo.equipo) || !Array.isArray(x.rival.equipo)) return null;
  const eqOk = (eq: unknown[]) => eq.length <= x.rondas.length && eq.every((e) => normalizar(e));
  if (!eqOk(x.yo.equipo) || !eqOk(x.rival.equipo) || !normalizar(x.yo.borrador)) return null;
  if (x.ronda < x.total && x.rondas.length !== x.ronda + 1) return null;
  return x;
}

/** Revisa una partida guardada (localStorage o servicio de salas) antes de usarla. */
export function restaurar(v: unknown): Partida | null {
  if (!v || typeof v !== 'object') return null;
  const p = v as Partida;
  if (p.v !== 1 || !Array.isArray(p.rondas) || p.rondas.length !== RONDAS || !Array.isArray(p.jugadores)) return null;
  try {
    const esperado = sortear(p.seed, MEGAS);
    if (JSON.stringify(esperado) !== JSON.stringify(p.rondas)) return null; // datos de otra versión del juego
  } catch { return null; }
  return p;
}
