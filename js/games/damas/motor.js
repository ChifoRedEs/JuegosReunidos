// Damas sobre el motor de duelo (core/duelo.js): estado, jugadas y IA sin DOM (también corren en el Worker).
// e = { b, turn: 1 (blancas, abajo, empiezan) | 2 (rojas), n, ult: {path, caps}|null, sp, reps, fin: null | {w: 0|1|2} }
// Una jugada es el ÍNDICE dentro de la lista de jugadas legales de la posición (cada una puede ser una cadena de capturas).
import { REGLAS, tableroInicial, jugadas as legales, aplicar as mover, clavePos, esRey } from './reglas.js';
import { elegir } from './ia.js';

export const R = v => REGLAS[Object.hasOwn(REGLAS, v) ? v : 'espanola'];
const col = t => (t === 1 ? 'w' : 'b');
export function estadoInicial(v) {
  const b = tableroInicial(R(v));
  return { b, turn: 1, n: 0, ult: null, sp: 0, reps: { [clavePos(b, 'w')]: 1 }, fin: null };
}
let cE = null, cV = null, cL = null;
export function lista(e, v) {
  if (cE === e && cV === v) return cL;
  cL = legales(e.b, col(e.turn), R(v)); cE = e; cV = v; return cL;
}
export const jugadas = (e, v) => (e.fin ? [] : lista(e, v).map((_, i) => i));
export function aplicar(e, i, v) {
  const m = lista(e, v)[i], [fr, fc] = m.path[0], peon = !esRey(e.b[fr][fc]);
  const b = mover(e.b, m), turn = 3 - e.turn, sp = (m.caps.length || peon) ? 0 : e.sp + 1;
  const k = clavePos(b, col(turn)), reps = { ...e.reps, [k]: (e.reps[k] || 0) + 1 };
  let fin = null;
  if (!legales(b, col(turn), R(v)).length) fin = { w: e.turn };            // quien no puede mover, pierde
  else if (sp >= 40 || reps[k] >= 3) fin = { w: 0 };
  return { b, turn, n: e.n + 1, ult: { path: m.path, caps: m.caps }, sp, reps, fin };
}
const coord = (p, n) => Array.isArray(p) && p.length === 2 && p.every(x => Number.isInteger(x) && x >= 0 && x < n);
export function validarEstado(x, v) {
  if (!x || typeof x !== 'object') return null;
  const n = R(v).n;
  if (!Array.isArray(x.b) || x.b.length !== n || !x.b.every(r => Array.isArray(r) && r.length === n && r.every(c => [0, 'w', 'b', 'W', 'B'].includes(c)))) return null;
  if (![1, 2].includes(x.turn)) return null;
  const u = x.ult, ult = u && Array.isArray(u.path) && u.path.every(p => coord(p, n)) && Array.isArray(u.caps) && u.caps.every(p => coord(p, n)) ? { path: u.path, caps: u.caps } : null;
  const reps = {};
  if (x.reps && typeof x.reps === 'object') for (const [k, c] of Object.entries(x.reps).slice(0, 400)) if (typeof k === 'string' && k.length < 120 && Number.isInteger(c) && c > 0 && c < 10) reps[k] = c;
  return { b: x.b.map(r => r.slice()), turn: x.turn, n: Number.isInteger(x.n) && x.n >= 0 ? x.n : 0, ult, sp: Number.isInteger(x.sp) && x.sp >= 0 ? x.sp : 0, reps,
    fin: x.fin && [0, 1, 2].includes(x.fin.w) ? { w: x.fin.w } : null };
}
export function ia(e, v, nivel, rapido) {
  const js = lista(e, v), m = elegir(e.b, col(e.turn), R(v), rapido && nivel !== 'dificil' ? 'medio' : nivel);
  const i = m ? js.findIndex(x => JSON.stringify(x.path) === JSON.stringify(m.path)) : -1;
  return i < 0 ? 0 : i;
}
