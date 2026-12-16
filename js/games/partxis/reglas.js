// Motor de reglas del Partxis (sin DOM, probable con Node). Opera sobre el estado P.
import { PC, PNAME, PSTART, PSAFE, absOf, pKey } from './tablero.js';

export const nombre = (P, c) => (P.names && P.names[c]) || PNAME[c];
export const actual = P => P.order[P.turn];
export const esCPU = (P, c) => P.cfg[c] === 'c';
export function log(P, t) { P.log.unshift(t); if (P.log.length > 8) P.log.length = 8; }
// ---------- Por parejas: Amarillo + Rojo contra Azul + Verde (colores enfrentados) ----------
export const COMPANERO = { am: 'ro', ro: 'am', az: 've', ve: 'az' };
export const equipo = c => (c === 'am' || c === 'ro' ? 0 : 1);
export const amigos = (P, a, b) => a === b || (!!P.parejas && COMPANERO[a] === b);
const acabado = (P, c) => P.pieces[c].every(p => p === 71);
// Con qué fichas juega el color c: las suyas o, si ya las ha metido todas, las de su compañero
export const fichasDe = (P, c) => (P.parejas && acabado(P, c) && !acabado(P, COMPANERO[c]) ? COMPANERO[c] : c);
export const nombreEquipo = (P, c) => `${nombre(P, c)} y ${nombre(P, COMPANERO[c])}`;

export function nuevaPartida(cfg, names = {}, opts = {}) {
  const order = PC.filter(c => cfg[c]), parejas = !!opts.parejas && order.length === 4;
  const P = { cfg: { ...cfg }, names: { ...names }, order, pieces: Object.fromEntries(order.map(c => [c, [-1, -1, -1, -1]])), turn: Math.floor(Math.random() * order.length),
    phase: 'roll', die: null, step: 0, kind: 'die', pend: [], sixes: 0, again: false, lastMoved: null, winner: null, note: '', log: [], moves: [], ov: null,
    salidaLibre: !!opts.salidaLibre, nivel: ['facil', 'media', 'dificil'].includes(opts.nivel) ? opts.nivel : 'media', primera: Object.fromEntries(order.map(c => [c, true])), extraSalida: false, parejas, lastC: null };
  if (order.some(c => P.cfg[c] === 'c')) log(P, `La CPU juega en nivel ${{ facil: 'fácil', media: 'medio', dificil: 'difícil' }[P.nivel]}.`);
  if (parejas) log(P, 'Por parejas: Amarillo y Rojo contra Azul y Verde.');
  if (P.salidaLibre) log(P, 'Salida Libre activada.');
  log(P, `Empieza ${nombre(P, actual(P))}.`);
  return P;
}
export function ocupacion(P) {
  const o = {};
  for (const c of P.order) P.pieces[c].forEach((p, i) => { if (p < 0 || p === 71) return; const k = pKey(c, p); (o[k] = o[k] || []).push({ c, i }); });
  return o;
}
export function movsSalida(P, c) {                      // sacar una ficha de casa (comer si en la salida hay dos fichas rivales; barrera propia la bloquea)
  const o = ocupacion(P), pc = P.pieces[c], res = [];
  if (!pc.includes(-1)) return res;
  const here = o['T' + PSTART[c]] || []; let cap = null, ok = true;
  if (here.length >= 2) { cap = here.find(x => !amigos(P, x.c, c)) || null; if (!cap) ok = false; }
  if (ok) pc.forEach((p, i) => { if (p === -1) res.push({ c, i, from: -1, to: 0, cap }); });
  return res;
}
export function legales(P, c, step, kind) {
  const o = ocupacion(P), pc = P.pieces[c], res = [];
  if (kind === 'libre') return movsSalida(P, c);
  // con un 5 es obligatorio sacar ficha si se puede
  if (kind === 'die' && step === 5 && pc.includes(-1)) { const r = movsSalida(P, c); if (r.length) return r; }
  pc.forEach((p, i) => {
    if (p < 0 || p === 71) return;
    const t = p + step; if (t > 71) return;                                       // a meta hay que entrar con el número exacto
    for (let x = p + 1; x < t; x++) { const h = o[pKey(c, x)] || []; if (h.length === 2 && h[0].c === h[1].c) return; }   // barrera
    let cap = null;
    if (t < 71) {
      const h = o[pKey(c, t)] || [];
      if (h.length >= 2) return;
      if (h.length === 1 && !amigos(P, h[0].c, c) && t <= 63 && !PSAFE.has(absOf(c, t))) cap = h[0];
    }
    res.push({ c, i, from: p, to: t, cap });
  });
  // con un 6 hay que abrir barrera propia si es posible
  if (kind === 'die' && step >= 6) {
    const cells = {}; pc.forEach((p, i) => { if (p >= 0 && p <= 63) (cells[absOf(c, p)] = cells[absOf(c, p)] || []).push(i); });
    const bar = Object.values(cells).filter(a => a.length === 2).flat();
    if (bar.length) { const f = res.filter(m => bar.includes(m.i)); if (f.length) return f; }
  }
  return res;
}
function peligro(P, c, a) {   // cuántas fichas rivales podrían alcanzar la casilla a con una tirada
  let n = 0;
  for (const o of P.order) { if (amigos(P, o, c)) continue; P.pieces[o].forEach(p => { if (p < 0 || p > 63) return; const d = (a - absOf(o, p) + 68) % 68; if (d >= 1 && d <= 7 && p + d <= 63) n++; }); }
  return n;
}
export function puntuar(P, m) {
  const c = m.c; let s = Math.random() * 2;
  if (m.from === -1) s += 50;
  if (m.cap) s += 60 + P.pieces[m.cap.c][m.cap.i] * .4;
  if (m.to === 71) s += 90; else if (m.to > 63 && m.from <= 63) s += 35;
  s += (m.to - Math.max(m.from, 0)) * .4;
  if (m.from >= 0 && m.from <= 63 && !PSAFE.has(absOf(c, m.from))) s += peligro(P, c, absOf(c, m.from)) * 15;
  if (m.to <= 63) {
    const a = absOf(c, m.to);
    if (PSAFE.has(a)) s += 12; else s -= peligro(P, c, a) * 18;
    if (P.pieces[c].some((p, j) => j !== m.i && p >= 0 && p <= 63 && absOf(c, p) === a)) s += 6;
  }
  return s;
}
// ---------- Dificultad de la CPU ----------
// fácil: la mitad de las veces elige la peor jugada y el resto al azar · media: la puntuación de siempre · difícil: simula cada jugada y valora la posición resultante
export const NIVELES = [['facil', 'Fácil'], ['media', 'Media'], ['dificil', 'Difícil']];
const cuentaHit = (P, c, a) => {   // probabilidad de que me coman en la casilla absoluta a (cada distancia distinta de 1 a 6 sale con 1/6; desde casa, con un 5 si la salida es esa casilla)
  const ds = new Set(); let casa = false;
  for (const o of P.order) { if (amigos(P, o, c)) continue; P.pieces[o].forEach(p => {
    if (p === -1) { if (PSTART[o] === a) casa = true; return; }
    if (p < 0 || p > 63) return; const d = (a - absOf(o, p) + 68) % 68; if (d >= 1 && d <= 6 && p + d <= 63) ds.add(d); }); }
  return 1 - Math.pow(5 / 6, ds.size + (casa ? 1 : 0));
};
function valorPos(P, c, pcs) {
  const Q = { ...P, pieces: pcs }; let v = 0;
  const mios = P.order.filter(o => amigos(P, o, c)), rivales = P.order.filter(o => !amigos(P, o, c));
  const cel = {}; for (const o of P.order) pcs[o].forEach(p => { if (p >= 0 && p <= 63) { const a = absOf(o, p); (cel[a] = cel[a] || []).push(o); } });
  for (const o of mios) for (const p of pcs[o]) {
    if (p === -1) { v -= 25; continue; }
    if (p === 71) { v += 120; continue; }
    v += p * 1.1;
    if (p > 63) { v += 14; continue; }
    const a = absOf(o, p), aqui = cel[a] || [], barrera = aqui.length === 2 && aqui[0] === aqui[1];
    if (!PSAFE.has(a) && !barrera) v -= cuentaHit(Q, o, a) * (p + 30);
    else if (barrera) v += 5;
    // oportunidad de comer en la próxima tirada
    for (const r of rivales) for (const q of pcs[r]) { if (q < 0 || q > 63) continue; const b = absOf(r, q); if (PSAFE.has(b)) continue; const d = (b - a + 68) % 68; if (d >= 1 && d <= 6 && p + d <= 63) v += (q + 20) * .09; }
  }
  for (const r of rivales) for (const q of pcs[r]) v -= q === -1 ? -3 : q === 71 ? 120 : q * .75;
  return v;
}
function jugadaDificil(P) {
  const c = P.moves[0].c, n = P.order.length, sig = P.again || P.pend.length ? actual(P) : P.order[(P.turn + 1) % n]; let mejor = null, mv = -1e9;
  for (const m of P.moves) {
    const pcs = Object.fromEntries(P.order.map(o => [o, P.pieces[o].slice()]));
    pcs[m.c][m.i] = m.to; if (m.cap) pcs[m.cap.c][m.cap.i] = -1;
    let s = valorPos(P, c, pcs) + (m.cap ? 22 : 0) + (m.to === 71 ? 12 : 0);
    if (m.to !== 71 && !amigos(P, sig, c)) {          // mira un turno por delante: promedia lo que puede hacer el siguiente rival con cada tirada
      const Q = { ...P, pieces: pcs }; let tot = 0;
      for (let d = 1; d <= 6; d++) {
        const rc = fichasDe(Q, sig), step = d === 6 && !pcs[rc].includes(-1) ? 7 : d;
        const ms = legales(Q, rc, step, 'die'); if (!ms.length) { tot += valorPos(P, c, pcs); continue; }
        const sc = ms.map(x => puntuar(Q, x)), r = ms[sc.indexOf(Math.max(...sc))];
        const p2 = Object.fromEntries(P.order.map(o => [o, pcs[o].slice()])); p2[r.c][r.i] = r.to; if (r.cap) p2[r.cap.c][r.cap.i] = -1;
        tot += valorPos(P, c, p2);
      }
      s = s * .4 + tot / 6 * .6 + (m.cap ? 22 : 0) * .6 + (m.to === 71 ? 12 : 0) * .6;
    }
    s += Math.random() * .4;
    if (s > mv) { mv = s; mejor = m; }
  }
  return mejor;
}
export const mejorJugada = (P, nivel = P.nivel || 'media') => {
  const mv = P.moves; if (mv.length < 2) return mv[0];
  const sc = mv.map(m => puntuar(P, m));
  if (nivel === 'facil') return Math.random() < .5 ? mv[sc.indexOf(Math.min(...sc))] : mv[Math.floor(Math.random() * mv.length)];
  if (nivel === 'dificil') return jugadaDificil(P);
  if (Math.random() < .12) return mv[Math.floor(Math.random() * mv.length)];     // media: de vez en cuando se despista
  return mv[sc.indexOf(Math.max(...sc))];
};

function fijarPaso(P, step, kind) {
  P.step = step; P.kind = kind; P.moves = legales(P, fichasDe(P, actual(P)), step, kind);
  if (P.moves.length) P.phase = 'move';
  else {
    P.phase = 'pass'; P.noteN = step;
    P.noteK = kind === 'bonus' ? 'premio' : kind === 'libre' ? 'nolibre' : 'nomove';
    P.note = kind === 'bonus' ? `Ninguna ficha puede contar ${step}: se pierde el premio.` : kind === 'libre' ? 'No se puede sacar otra ficha de casa.' : `${nombre(P, actual(P))} no puede mover.`;
    if (kind === 'die') log(P, `${nombre(P, actual(P))} no puede mover y pierde el turno.`);
  }
}
const VERBOS = ['saca', 'tira', 'obtiene', 'consigue'];
const verbo = () => VERBOS[Math.floor(Math.random() * VERBOS.length)];
// Aplica una tirada v (1..6)
export function tirar(P, v) {
  if (P.phase !== 'roll') return;
  const yo = actual(P), c = fichasDe(P, yo); P.die = v; P.again = false; P.note = ''; P.noteK = '';
  const primera = !!(P.primera && P.primera[yo]); if (P.primera) P.primera[yo] = false; P.extraSalida = false;
  if (v === 6) {
    P.sixes++;
    if (P.sixes === 3) {
      P.sixes = 0; const lc = P.lastC || c, i = P.lastMoved, p = i == null ? -1 : P.pieces[lc][i];
      if (p >= 0 && p <= 63) { P.pieces[lc][i] = -1; P.note = 'Tercer 6 seguido: la última ficha movida vuelve a casa.'; P.noteK = 'sext6casa'; log(P, `${nombre(P, yo)} saca el tercer 6 seguido... la ficha a casa.`); }
      else { P.note = 'Tercer 6 seguido: se acaba el turno.'; P.noteK = 'sext6turno'; log(P, `${nombre(P, yo)} saca el tercer 6 seguido: se acaba el turno.`); }
      P.phase = 'pass'; return;
    }
    P.again = true;
  } else P.sixes = 0;
  if (P.salidaLibre && v !== 5 && P.pieces[c].includes(-1) && !P.pieces[c].some(p => p >= 0 && p < 71)) {   // salida libre: sin fichas en juego, sale una con cualquier número
    log(P, `${nombre(P, yo)} ${verbo()} ${v}: ¡SALIDA LIBRE!`); if (v === 6 && P.sixes === 2) log(P, `${nombre(P, yo)} lleva dos 6 seguidos: cuidado con el tercero.`);
    return fijarPaso(P, v, 'libre');
  }
  if (P.salidaLibre && v === 5 && primera) P.extraSalida = true;
  const step = v === 6 && !P.pieces[c].includes(-1) ? 7 : v;
  log(P, `${nombre(P, yo)} ${verbo()} ${v}${c !== yo ? ` y mueve las fichas de ${nombre(P, c)}` : ''}.${step === 7 ? ' El 6 cuenta 7 con todas las fichas en juego.' : ''}`);
  if (v === 6 && P.sixes === 2) log(P, `${nombre(P, yo)} lleva dos 6 seguidos: cuidado con el tercero.`);
  fijarPaso(P, step, 'die');
}
// Mueve una ficha. Devuelve datos para animar la jugada.
export function mover(P, m) {
  if (P.phase !== 'move') return null;
  const c = m.c, info = { c, i: m.i, from: m.from, to: m.to, cap: null };
  const habiaBarrera = m.from >= 0 && m.from <= 63 && P.pieces[c].some((q, j) => j !== m.i && q === m.from);   // antes de mover, ¿esta ficha formaba barrera?
  P.pieces[c][m.i] = m.to; P.efecto = null;
  if (m.from === -1) { log(P, `${nombre(P, c)} saca una ficha de casa.`); P.efecto = { k: 'casa' }; }
  if (habiaBarrera) log(P, `${nombre(P, c)} abre su barrera.`);
  if (m.cap) { info.cap = { c: m.cap.c, i: m.cap.i, p: P.pieces[m.cap.c][m.cap.i] }; P.pieces[m.cap.c][m.cap.i] = -1; P.pend.push(20); log(P, `${nombre(P, c)} se come una ficha de ${nombre(P, m.cap.c)} y se cuenta 20.`); log(P, `${nombre(P, m.cap.c)} pierde una ficha: vuelve a casa.`); P.efecto = { k: 'cap', r: m.cap.c }; }
  if (m.to === 71) { P.pend.push(10); log(P, `${nombre(P, c)} mete una ficha en meta y se cuenta 10.`); P.efecto = { k: 'meta' }; if (P.pieces[c].filter(q => q === 71).length === 3) log(P, `${nombre(P, c)} tiene 3 fichas en meta: solo le falta una.`); }
  else if (m.to >= 64) { if (m.from <= 63) { log(P, `${nombre(P, c)} entra en el pasillo de meta.`); if (!P.efecto) P.efecto = { k: 'pasillo' }; } }
  else if (m.from !== -1) {
    const a = absOf(c, m.to), rival = P.order.find(k => k !== c && PSTART[k] === a);
    if (rival) { log(P, `${nombre(P, c)} pasa por la salida de ${nombre(P, rival)}.`); if (!P.efecto) P.efecto = { k: 'salida', r: rival }; }
    else if (PSAFE.has(a)) { log(P, `${nombre(P, c)} cae en una casilla segura.`); if (!P.efecto) P.efecto = { k: 'segura' }; }
  }
  if (m.to >= 0 && m.to <= 63 && P.pieces[c].some((q, j) => j !== m.i && q === m.to)) { log(P, `${nombre(P, c)} forma una barrera.`); if (!P.efecto) P.efecto = { k: 'barrera' }; }
  if (P.kind !== 'bonus') { P.lastMoved = m.i; P.lastC = c; }
  if (P.extraSalida && m.from === -1) { P.extraSalida = false; if (P.pieces[c].includes(-1)) { P.pend.unshift(0); log(P, `${nombre(P, c)} abre con un 5: saca una segunda ficha.`); } }
  if (acabado(P, c)) {
    if (!P.parejas) { P.phase = 'over'; P.winner = c; P.pend = []; P.moves = []; log(P, `¡${nombre(P, c)} gana la partida!`); return info; }
    if (acabado(P, COMPANERO[c])) { P.phase = 'over'; P.winner = c; P.pend = []; P.moves = []; log(P, `¡${nombreEquipo(P, c)} ganan la partida!`); return info; }
    log(P, `${nombre(P, c)} ha metido sus 4 fichas: ahora ayuda a ${nombre(P, COMPANERO[c])}.`);
  }
  siguiente(P);
  return info;
}
// Pasa al siguiente paso: premio pendiente, repetir tirada o cambio de turno
export function siguiente(P) {
  if (P.phase === 'over') return;
  P.note = '';
  if (P.pend.length) { const x = P.pend.shift(); if (x === 0) fijarPaso(P, 0, 'libre'); else fijarPaso(P, x, 'bonus'); }
  else if (P.again) { P.again = false; P.phase = 'roll'; P.moves = []; log(P, `${nombre(P, actual(P))} vuelve a tirar.`); }
  else { P.turn = (P.turn + 1) % P.order.length; P.efecto = null; P.sixes = 0; P.lastMoved = null; P.phase = 'roll'; P.die = null; P.moves = []; }
}
