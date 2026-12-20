// Conexión con el servicio de salas propio (Proyectos/salas-pokemon, Cloudflare Workers).
// El servicio guarda y reenvía; la pantalla del anfitrión decide todo.
// ?servidor=ws://127.0.0.1:8787 → probar contra el servicio local (sólo se aceptan direcciones conocidas, para que
// un enlace no pueda mandar los nombres y elecciones a otro servicio).
export const SALAS_URL = 'wss://salas-pokemon.gutiterremoto.workers.dev';
export const JUEGO = 'fusion-megas';

const params = new URLSearchParams(location.search);
const valido = (u: string) => /^ws:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(u) || u === SALAS_URL;
const pedido = (params.get('servidor') || '').replace(/\/$/, '');
const servidor = valido(pedido) ? pedido : SALAS_URL;

export const urlSala = (code: string) => `${servidor}/salas/${JUEGO}/${code}`;
/** Lo que hay que sumar al enlace del invitado para que use el mismo servicio que el anfitrión. */
export const extraLink = () => (pedido && valido(pedido) ? `&servidor=${encodeURIComponent(pedido)}` : '');

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const nuevoCodigo = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), (v) => LETRAS[v % LETRAS.length]).join('');
export const normalizarCodigo = (c: unknown) => {
  const t = typeof c === 'string' ? c.trim().toUpperCase() : '';
  return /^[A-Z0-9]{5}$/.test(t) ? t : null;
};
export const limpiarNombre = (t: unknown) => (typeof t === 'string'
  ? t.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 12).toUpperCase() : '');

export type Estado = { kind: 'connecting' | 'online' | 'error'; text: string };

/** WebSocket que reintenta solo y manda un latido para que no se corte. */
export function socket(code: string, h: {
  onOpen: (send: (m: unknown) => void) => void;
  onMessage: (m: Record<string, unknown>) => void;
  onStatus: (s: Estado) => void;
}) {
  let ws: WebSocket | null = null;
  let closed = false;
  let retry = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const send = (m: unknown) => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; };

  function start() {
    clearTimeout(timer);
    if (closed) return;
    h.onStatus({ kind: 'connecting', text: 'Conectando…' });
    try { ws = new WebSocket(urlSala(code)); } catch (err) { console.warn('No se pudo abrir la sala:', err); again(); return; }
    ws.onopen = () => { retry = 0; h.onOpen(send); };
    ws.onmessage = (e) => {
      if (e.data === 'pong') return;
      let m: unknown;
      try { m = JSON.parse(String(e.data)); } catch { return; }
      if (m && typeof m === 'object' && typeof (m as { t?: unknown }).t === 'string') h.onMessage(m as Record<string, unknown>);
    };
    ws.onclose = () => again();
  }
  function again() {
    if (closed) return;
    h.onStatus({ kind: 'error', text: 'Sin conexión con la sala. Reintentando…' });
    timer = setTimeout(start, Math.min(10000, 1000 * 2 ** retry++));
  }
  const beat = setInterval(() => { if (ws && ws.readyState === 1) ws.send('ping'); }, 25000);
  setTimeout(start, 0);
  return {
    send,
    close() { closed = true; clearInterval(beat); clearTimeout(timer); try { ws?.close(); } catch { /* ya cerrada */ } },
  };
}
