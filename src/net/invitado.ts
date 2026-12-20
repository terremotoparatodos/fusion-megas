// Pantalla del invitado (Sky): entra con el enlace ?sala=CÓDIGO, manda sus elecciones y recibe su vista.
// El token queda en localStorage: si recarga, vuelve a su lado y a la ronda en la que estaba.
import { vistaValida, type Vista } from '../game/partida';
import type { Eleccion } from '../game/rules';
import { limpiarNombre, socket, type Estado } from './red';

const TOKEN_KEY = 'fusion-megas-token';
const NOMBRE_KEY = 'fusion-megas-nombre';

function token() {
  let t = localStorage.getItem(TOKEN_KEY) || '';
  if (!/^[a-z0-9]{8,64}$/.test(t)) {
    t = Array.from(crypto.getRandomValues(new Uint32Array(4)), (v) => v.toString(36)).join('').slice(0, 32).padEnd(16, '0');
    localStorage.setItem(TOKEN_KEY, t);
  }
  return t;
}

export function invitado(code: string, onCambio: () => void) {
  let nombre = limpiarNombre(localStorage.getItem(NOMBRE_KEY));
  let conn: ReturnType<typeof socket> | null = null;
  let conexion: Estado = { kind: 'connecting', text: 'Conectando…' };
  let vista: Vista | null = null;
  let anfitrion = '';
  let hostConectado = true;
  let aviso: string | null = null;
  let pendiente: ReturnType<typeof setTimeout> | undefined;

  function conectar() {
    conn = socket(code, {
      onOpen: (send) => send({ t: 'hola', rol: 'jugador', token: token(), name: nombre }),
      onStatus: (s) => { conexion = s; onCambio(); },
      onMessage: (m) => {
        const d = (m.data ?? null) as Record<string, unknown> | null;
        switch (m.t) {
          case 'sentado': conexion = { kind: 'online', text: 'Conectado' }; break;
          case 'estado':
            if (d?.t === 'vista') { const v = vistaValida(d.vista); if (v) vista = v; else console.warn('Vista inválida'); }
            if (d?.t === 'espera') { vista = null; anfitrion = limpiarNombre(d.anfitrion); }
            break;
          case 'suelto': if (d?.t === 'aviso') aviso = String(d.msg ?? '').slice(0, 200); break;
          case 'host': hostConectado = !!m.conectado; break;
          case 'error': aviso = String(m.msg ?? 'Error').slice(0, 200); break;
          default: return;
        }
        onCambio();
      },
    });
  }

  const accion = (a: Record<string, unknown>) => conn?.send({ t: 'msg', data: { t: 'accion', a } });

  if (nombre) conectar();

  return {
    rol: 'invitado' as const,
    get nombre() { return nombre; },
    get codigo() { return code; },
    get conexion() { return conexion; },
    get anfitrion() { return anfitrion; },
    get hostConectado() { return hostConectado; },
    get aviso() { const a = aviso; aviso = null; return a; },
    get vista() { return vista; },
    entrar(n: string) {
      nombre = limpiarNombre(n) || 'INVITADO';
      localStorage.setItem(NOMBRE_KEY, nombre);
      conectar();
      onCambio();
    },
    borrador(e: Eleccion) {
      // Se guarda en la pantalla del anfitrión para no perderlo si recargás; sin mandar un mensaje por clic.
      clearTimeout(pendiente);
      const ronda = vista?.ronda;
      pendiente = setTimeout(() => accion({ t: 'borrador', ronda, e }), 400);
    },
    confirmar(e: Eleccion) { clearTimeout(pendiente); if (vista) accion({ t: 'confirmar', ronda: vista.ronda, e }); },
    cambiar() { if (vista) accion({ t: 'cambiar', ronda: vista.ronda }); },
  };
}
