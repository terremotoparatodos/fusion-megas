// Pantalla del anfitrión: abre la sala, lleva la partida y juega como jugador 0.
// El invitado ocupa el lado 0 del servicio de salas y es el jugador 1 de la partida.
// Se guarda en localStorage (código, clave de anfitrión y partida) y en el servicio (por si se recarga).
import { accionValida, aplicar, nueva, restaurar, vista, type Accion, type Partida, type Vista } from '../game/partida';
import type { Eleccion } from '../game/rules';
import { extraLink, limpiarNombre, nuevoCodigo, socket, type Estado } from './red';

const KEY = 'fusion-megas-anfitrion-v1';

interface Guardado { code: string; clave: string | null; nombre: string; partida: Partida | null }

function load(): Guardado | null {
  try {
    const g = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!g || typeof g.code !== 'string' || typeof g.nombre !== 'string') return null;
    return { code: g.code, clave: typeof g.clave === 'string' ? g.clave : null, nombre: limpiarNombre(g.nombre), partida: restaurar(g.partida) };
  } catch (err) { console.warn('No se pudo leer la partida guardada:', err); return null; }
}

export interface Invitado { nombre: string; ocupado: boolean; conectado: boolean }

export function anfitrion(onCambio: () => void) {
  let g = load();
  let conn: ReturnType<typeof socket> | null = null;
  let conexion: Estado = { kind: 'connecting', text: 'Conectando…' };
  let invitado: Invitado = { nombre: '', ocupado: false, conectado: false };
  let aviso: string | null = null;

  const store = () => {
    try { if (g) localStorage.setItem(KEY, JSON.stringify(g)); else localStorage.removeItem(KEY); }
    catch (err) { console.warn('No se pudo guardar la partida:', err); }
  };

  function publicar() {
    store();
    if (g && conn) {
      conn.send({ t: 'guardar', data: g.partida }); // null después de «otra partida»: que no vuelva la vieja
      if (g.partida) {
        conn.send({ t: 'estado', lado: 0, data: { t: 'vista', vista: vista(g.partida, 1) } });
      } else {
        conn.send({ t: 'estado', lado: 0, data: { t: 'espera', anfitrion: g.nombre } });
      }
    }
    onCambio();
  }

  function conectar() {
    if (!g) return;
    const code = g.code;
    conn = socket(code, {
      onOpen: (send) => send({ t: 'hola', rol: 'host', clave: g?.clave ?? null }),
      onStatus: (s) => { conexion = s; onCambio(); },
      onMessage: (m) => {
        if (!g) return;
        if (m.t === 'sala') {
          g.clave = typeof m.clave === 'string' ? m.clave : null;
          conn?.send({ t: 'config', maxLados: 1 });
          lados(m.lados);
          if (!g.partida && m.guardado) g.partida = restaurar(m.guardado);
          conexion = { kind: 'online', text: 'Sala abierta' };
          return publicar();
        }
        if (m.t === 'lados') { lados(m.lados); return onCambio(); }
        if (m.t === 'de' && m.lado === 0) return deInvitado(m.data);
        if (m.t === 'error' && m.codigo === 'clave') {
          // Ese código quedó tomado por otra pantalla: sala nueva.
          conn?.close();
          g.code = nuevoCodigo(); g.clave = null; store();
          return conectar();
        }
        if (m.t === 'error') console.warn('Sala:', m.msg);
      },
    });
  }

  function lados(l: unknown) {
    const x = (Array.isArray(l) ? l[0] : null) as Record<string, unknown> | null;
    invitado = { nombre: limpiarNombre(x?.name), ocupado: !!x?.ocupado, conectado: !!x?.conectado };
  }

  function deInvitado(data: unknown) {
    const d = data as Record<string, unknown> | null;
    if (!g?.partida || !d || d.t !== 'accion') return;
    const a = accionValida(d.a);
    if (!a) return;
    const error = aplicar(g.partida, 1, a);
    if (error && a.t !== 'borrador') conn?.send({ t: 'enviar', lado: 0, data: { t: 'aviso', msg: error } });
    publicar();
  }

  function mia(a: Accion) {
    if (!g?.partida) return;
    const error = aplicar(g.partida, 0, a);
    aviso = error && a.t !== 'borrador' ? error : null;
    publicar();
  }

  if (g) conectar();

  return {
    rol: 'anfitrion' as const,
    get abierta() { return !!g; },
    get nombre() { return g?.nombre ?? ''; },
    get codigo() { return g?.code ?? ''; },
    get link() { return g ? `${location.origin}${location.pathname}?sala=${g.code}${extraLink()}` : ''; },
    get conexion() { return conexion; },
    get invitado() { return invitado; },
    get aviso() { const a = aviso; aviso = null; return a; },
    get vista(): Vista | null { return g?.partida ? vista(g.partida, 0) : null; },
    crear(nombre: string) {
      g = { code: nuevoCodigo(), clave: null, nombre: limpiarNombre(nombre) || 'ANFITRIÓN', partida: null };
      store();
      conectar();
      onCambio();
    },
    empezar() {
      if (!g || !invitado.ocupado) return;
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      g.partida = nueva(seed, [g.nombre, invitado.nombre || 'INVITADO']);
      publicar();
    },
    borrador(e: Eleccion) { if (g?.partida) mia({ t: 'borrador', ronda: g.partida.ronda, e }); },
    confirmar(e: Eleccion) { if (g?.partida) mia({ t: 'confirmar', ronda: g.partida.ronda, e }); },
    cambiar() { if (g?.partida) mia({ t: 'cambiar', ronda: g.partida.ronda }); },
    otraPartida() { if (g) { g.partida = null; publicar(); } },
    cerrar() {
      conn?.send({ t: 'cerrar' });
      const c = conn;
      setTimeout(() => c?.close(), 300);
      conn = null;
      g = null;
      store();
      onCambio();
    },
  };
}
