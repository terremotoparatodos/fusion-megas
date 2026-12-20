import { describe, expect, it } from 'vitest';
import { mega, MEGAS } from '../data/dex';
import { alternarMov, asignarRol, eleccionInicial, fusionar, RONDAS, sortear, validar, type Eleccion, type Idx } from './rules';
import { aplicar, nueva, restaurar, vista } from './partida';
import { defensa, efectividad } from './tipos';

// Una elección válida para una ronda: el primer movimiento de cada Mega + otro de la primera.
function valida(ids: string[]): Eleccion {
  const ms = ids.map(mega);
  let e = eleccionInicial();
  const usados = new Set<string>();
  for (const i of [0, 1, 2, 0] as Idx[]) {
    const id = ms[i].moves.find((m) => !usados.has(m))!;
    usados.add(id);
    e = alternarMov(e, id, i);
  }
  return e;
}

describe('sorteo', () => {
  it('es igual con la misma semilla, sin repetir Megas ni especies en una ronda', () => {
    const a = sortear(123, MEGAS);
    expect(sortear(123, MEGAS)).toEqual(a);
    expect(a).toHaveLength(RONDAS);
    expect(new Set(a.flat()).size).toBe(RONDAS * 3);
    for (const r of a) expect(new Set(r.map((id) => mega(id).base)).size).toBe(3);
    expect(sortear(124, MEGAS)).not.toEqual(a);
  });
});

describe('elección', () => {
  const ids = sortear(7, MEGAS)[0];

  it('acepta una elección completa', () => {
    expect(validar(ids, valida(ids))).toBeNull();
  });

  it('pide un movimiento de cada Mega y exactamente 4', () => {
    const e = valida(ids);
    expect(validar(ids, { ...e, movs: e.movs.slice(0, 3) })).toMatch(/4 movimientos/);
    const sinTercera = { ...e, movs: e.movs.map((m) => (m.de === 2 ? { ...m, de: 0 as Idx } : m)) };
    expect(validar(ids, sinTercera)).toMatch(/Falta|no aprende/);
  });

  it('rechaza un movimiento que esa Mega no aprende', () => {
    const e = valida(ids);
    const usados = new Set(e.movs.map((m) => m.id));
    const ajeno = mega(ids[0]).moves.find((m) => !mega(ids[2]).moves.includes(m) && !usados.has(m));
    expect(ajeno).toBeTruthy();
    const raro = { ...e, movs: [...e.movs.slice(0, 3), { id: ajeno!, de: 2 as Idx }] };
    expect(validar(ids, raro)).toMatch(/no aprende/);
  });

  it('los roles quedan siempre en Megas distintas', () => {
    let e = eleccionInicial();
    e = asignarRol(e, 'stats', 2);
    expect([e.stats, e.tipo, e.habilidad].sort()).toEqual([0, 1, 2]);
    expect(e.stats).toBe(2);
    expect(e.habilidad).toBe(0);
  });

  it('la fusión toma cada parte de su Mega', () => {
    const e = { ...valida(ids), stats: 1 as Idx, tipo: 2 as Idx, habilidad: 0 as Idx };
    const f = fusionar(ids, e);
    expect(f.stats).toEqual(mega(ids[1]).stats);
    expect(f.types).toEqual(mega(ids[2]).types);
    expect(f.ability).toBe(mega(ids[0]).ability);
  });
});

describe('partida', () => {
  it('cierra la ronda sólo cuando confirman los dos, y no muestra lo del rival antes', () => {
    const p = nueva(99, ['GUTI', 'SKY']);
    const ids = p.rondas[0];
    expect(aplicar(p, 0, { t: 'confirmar', ronda: 0, e: valida(ids) })).toBeNull();
    expect(p.ronda).toBe(0);
    const v1 = vista(p, 1);
    expect(v1.rival.listo).toBe(true);
    expect(JSON.stringify(v1)).not.toContain(JSON.stringify(p.jugadores[0].borrador.movs));
    expect(v1.rondas).toHaveLength(1);
    expect(aplicar(p, 1, { t: 'confirmar', ronda: 0, e: valida(ids) })).toBeNull();
    expect(p.ronda).toBe(1);
    expect(vista(p, 1).rival.equipo).toHaveLength(1);
  });

  it('rechaza elecciones inválidas, de otra ronda o después de confirmar', () => {
    const p = nueva(5, ['A', 'B']);
    expect(aplicar(p, 0, { t: 'confirmar', ronda: 0, e: { stats: 0, tipo: 0, habilidad: 1, aspecto: 0, movs: [] } })).toBeTruthy();
    expect(aplicar(p, 0, { t: 'confirmar', ronda: 3, e: valida(p.rondas[0]) })).toMatch(/ronda/);
    expect(aplicar(p, 0, { t: 'confirmar', ronda: 0, e: { basura: true } })).toMatch(/inválida/);
    aplicar(p, 0, { t: 'confirmar', ronda: 0, e: valida(p.rondas[0]) });
    expect(aplicar(p, 0, { t: 'borrador', ronda: 0, e: eleccionInicial() })).toMatch(/Cambiar/);
    expect(aplicar(p, 0, { t: 'cambiar', ronda: 0 })).toBeNull();
    expect(p.jugadores[0].listo).toBe(false);
  });

  it('se restaura sólo si coincide con el sorteo de esta versión', () => {
    const p = nueva(42, ['A', 'B']);
    expect(restaurar(JSON.parse(JSON.stringify(p)))).not.toBeNull();
    expect(restaurar({ ...p, rondas: [...p.rondas].reverse() })).toBeNull();
    expect(restaurar(null)).toBeNull();
  });
});

describe('tipos', () => {
  it('calcula debilidades dobles e inmunidades', () => {
    expect(efectividad('Ground', ['Fire', 'Steel'])).toBe(4);
    expect(efectividad('Electric', ['Ground', 'Water'])).toBe(0);
    expect(defensa(['Water', 'Ground'])).toContainEqual({ x: 4, tipos: ['Grass'] });
  });
});
