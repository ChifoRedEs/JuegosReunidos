// CruciSumas: dos modos de rejilla numérica con solución única.
//  · «ecuaciones»: rejilla de (n+1)×(n+1) números. Los n×n de dentro son todos distintos (1…MAX) y cada fila y cada columna
//    termina en su total: a + b + c = total. La última casilla es el total de los totales. Algunas casillas (de dentro o totales) vienen dadas.
//  · «cuadro»: rejilla n×n con los números 1…n² colocados UNA sola vez; a la derecha, abajo y en la esquina (diagonal principal) se dan las sumas.
// Una partida es { sol, fijas }: sol = valores de todas las casillas, fijas[i] = casilla dada desde el principio.
import { conSemilla } from '../../core/semilla.js';

export const MODOS = { ecuaciones: 'Ecuaciones', cuadro: 'Cuadro de sumas' };
export const TAMANOS = { ecuaciones: [3, 4, 5, 6], cuadro: [3, 4, 5, 6] };
export const DIFICULTADES = {
  facil: { nombre: 'Fácil', ayuda: 'Muchas casillas dadas: se resuelve despejando una a una.', frac: 0.4 },
  medio: { nombre: 'Medio', ayuda: 'Hay que cruzar filas, columnas y la regla de no repetir.', frac: 0.55 },
  dificil: { nombre: 'Difícil', ayuda: 'Pocas casillas dadas: exige razonar varias a la vez.', frac: 0.72 },
};
// Número máximo que puede aparecer dentro de la rejilla de ecuaciones
export const MAXIMO = { 3: { facil: 15, medio: 20, dificil: 30 }, 4: { facil: 25, medio: 35, dificil: 50 }, 5: { facil: 40, medio: 48, dificil: 60 }, 6: { facil: 55, medio: 62, dificil: 75 } };

/** Lado de la rejilla jugable (casillas escribibles). */
export const lado = (modo, n) => (modo === 'ecuaciones' ? n + 1 : n);
export const maxCifra = (modo, n, dif) => (modo === 'ecuaciones' ? 999 : n * n);

/* ---------- totales ---------- */
// cuadro: { filas:[n], cols:[n], diag }
export function totalesCuadro(n, v) {
  const filas = [], cols = new Array(n).fill(0); let diag = 0;
  for (let r = 0; r < n; r++) { let s = 0; for (let c = 0; c < n; c++) { s += v[r * n + c]; cols[c] += v[r * n + c]; } filas.push(s); diag += v[r * n + r]; }
  return { filas, cols, diag };
}
// ecuaciones: completa la fila y columna de totales a partir de los n×n de dentro (índices de la rejilla (n+1)×(n+1))
export function conTotales(n, dentro) {
  const L = n + 1, v = new Array(L * L).fill(0);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const x = dentro[r * n + c]; v[r * L + c] = x; v[r * L + n] += x; v[n * L + c] += x; v[n * L + n] += x; }
  return v;
}

/** ¿Los valores (todos escritos) cumplen las reglas del modo? */
export function cumple(modo, n, v) {
  if (modo === 'cuadro') {
    const N = n * n, vis = new Set(); if (v.length !== N) return false;
    for (const x of v) { if (!Number.isInteger(x) || x < 1 || x > N || vis.has(x)) return false; vis.add(x); }
    return true;                                  // las sumas dependen de la solución concreta: se comprueban con totalesCuadro
  }
  const L = n + 1; if (v.length !== L * L) return false;
  const vis = new Set();
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const x = v[r * L + c]; if (!(x >= 1) || vis.has(x)) return false; vis.add(x); }
  for (let r = 0; r < n; r++) { let s = 0; for (let c = 0; c < n; c++) s += v[r * L + c]; if (s !== v[r * L + n]) return false; }
  for (let c = 0; c < n; c++) { let s = 0; for (let r = 0; r < n; r++) s += v[r * L + c]; if (s !== v[n * L + c]) return false; }
  let g = 0; for (let r = 0; r < n; r++) g += v[r * L + n]; return g === v[n * L + n];
}

/* ---------- resolvedor (cuenta soluciones hasta `limite`) ---------- */
// fijas[i] ? valor dado : desconocido. Devuelve { n: soluciones encontradas (≤ limite), sol, corto: true si se agotó el presupuesto }
export function contar(modo, n, sol, fijas, limite = 2, maxNodos = 150000, maxVal = 20) {
  return modo === 'cuadro' ? contarCuadro(n, sol, fijas, limite, maxNodos) : contarEcuaciones(n, sol, fijas, limite, maxNodos, maxVal);
}

// casillas aún por colocar (no dadas) en la fila r después de la columna c / en la columna c después de la fila r
const librasFila = (fijas, L, n, r, c) => { let k = 0; for (let j = c + 1; j < n; j++) if (!fijas[r * L + j]) k++; return k; };
const librasCol = (fijas, L, n, r, c) => { let k = 0; for (let j = r + 1; j < n; j++) if (!fijas[j * L + c]) k++; return k; };

function contarCuadro(n, sol, fijas, limite, maxNodos) {
  const N = n * n, T = totalesCuadro(n, sol), v = new Array(N).fill(0), usado = new Uint8Array(N + 1);
  for (let i = 0; i < N; i++) if (fijas[i]) { if (usado[sol[i]]) return { n: 0, sol: null }; v[i] = sol[i]; usado[sol[i]] = 1; }
  let nodos = 0, cuantas = 0, res = null, corto = false;
  const rs = new Array(n).fill(0), cs = new Array(n).fill(0); let ds = 0;
  for (let i = 0; i < N; i++) if (fijas[i]) { const r = i / n | 0, c = i % n; rs[r] += v[i]; cs[c] += v[i]; if (r === c) ds += v[i]; }
  const colocar = i => {
    if (cuantas >= limite || corto) return;
    if (i === N) { cuantas++; if (!res) res = v.slice(); return; }
    if (fijas[i]) {
      const r = i / n | 0, c = i % n;
      // las casillas dadas ya están sumadas: comprobar fila/columna/diagonal cuando se cierran
      if (c === n - 1 && rs[r] !== T.filas[r]) return;
      if (r === n - 1 && cs[c] !== T.cols[c]) return;
      if (r === c && r === n - 1 && ds !== T.diag) return;
      colocar(i + 1); return;
    }
    if (++nodos > maxNodos) { corto = true; return; }
    const r = i / n | 0, c = i % n;
    let lo = 1, hi = N;
    if (c === n - 1) { lo = hi = T.filas[r] - rs[r]; }                   // último de la fila: queda determinado
    if (r === n - 1) { const w = T.cols[c] - cs[c]; if (lo === hi && lo !== w) return; lo = hi = w; }
    for (let x = Math.max(1, lo); x <= Math.min(N, hi); x++) {
      if (usado[x]) continue;
      // poda: la fila y la columna no pueden pasarse de su total
      if (rs[r] + x > T.filas[r] || cs[c] + x > T.cols[c]) continue;
      if (rs[r] + x + librasFila(fijas, n, n, r, c) > T.filas[r]) continue;
      if (cs[c] + x + librasCol(fijas, n, n, r, c) > T.cols[c]) continue;
      v[i] = x; usado[x] = 1; rs[r] += x; cs[c] += x; if (r === c) ds += x;
      let ok = true;
      if (c === n - 1 && rs[r] !== T.filas[r]) ok = false;
      if (ok && r === n - 1 && cs[c] !== T.cols[c]) ok = false;
      if (ok && r === c && r === n - 1 && ds !== T.diag) ok = false;
      if (ok && r === c && ds > T.diag) ok = false;
      if (ok) colocar(i + 1);
      v[i] = 0; usado[x] = 0; rs[r] -= x; cs[c] -= x; if (r === c) ds -= x;
      if (cuantas >= limite || corto) return;
    }
  };
  colocar(0);
  return { n: corto ? limite : cuantas, sol: res, corto };
}

function contarEcuaciones(n, sol, fijas, limite, maxNodos, maxVal) {
  const L = n + 1, N = n * n, v = new Array(N).fill(0), usado = new Uint8Array(maxVal + 2);
  const tf = r => (fijas[r * L + n] ? sol[r * L + n] : -1), tc = c => (fijas[n * L + c] ? sol[n * L + c] : -1), tg = fijas[n * L + n] ? sol[n * L + n] : -1;
  const RTOT = [], CTOT = []; for (let k = 0; k < n; k++) { RTOT.push(tf(k)); CTOT.push(tc(k)); }
  const rs = new Array(n).fill(0), cs = new Array(n).fill(0); let gs = 0, nodos = 0, cuantas = 0, res = null, corto = false;
  const MAXI = maxVal;
  for (let i = 0; i < N; i++) { const r = i / n | 0, c = i % n; if (fijas[r * L + c]) { const x = sol[r * L + c]; if (x > maxVal || usado[x]) return { n: 0, sol: null }; v[i] = x; usado[x] = 1; rs[r] += x; cs[c] += x; gs += x; } }
  const cierra = (i, r, c) => {
    if (c === n - 1 && RTOT[r] >= 0 && rs[r] !== RTOT[r]) return false;
    if (r === n - 1 && CTOT[c] >= 0 && cs[c] !== CTOT[c]) return false;
    if (i === N - 1 && tg >= 0 && gs !== tg) return false;
    return true;
  };
  const colocar = i => {
    if (cuantas >= limite || corto) return;
    if (i === N) { cuantas++; if (!res) res = v.slice(); return; }
    const r = i / n | 0, c = i % n;
    if (fijas[r * L + c]) { if (cierra(i, r, c)) colocar(i + 1); return; }
    if (++nodos > maxNodos) { corto = true; return; }
    let lo = 1, hi = MAXI;
    if (c === n - 1 && RTOT[r] >= 0) lo = hi = RTOT[r] - rs[r];
    if (r === n - 1 && CTOT[c] >= 0) { const w = CTOT[c] - cs[c]; if (lo === hi && lo !== w) return; lo = hi = w; }
    if (RTOT[r] >= 0) hi = Math.min(hi, RTOT[r] - rs[r] - librasFila(fijas, L, n, r, c));
    if (CTOT[c] >= 0) hi = Math.min(hi, CTOT[c] - cs[c] - librasCol(fijas, L, n, r, c));
    for (let x = Math.max(1, lo); x <= hi; x++) {
      if (usado[x]) continue;
      v[i] = x; usado[x] = 1; rs[r] += x; cs[c] += x; gs += x;
      if (cierra(i, r, c)) colocar(i + 1);
      v[i] = 0; usado[x] = 0; rs[r] -= x; cs[c] -= x; gs -= x;
      if (cuantas >= limite || corto) return;
    }
  };
  colocar(0);
  return { n: corto ? limite : cuantas, sol: res ? conTotales(n, res) : null, corto };
}

/* ---------- generador ---------- */
const barajar = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function generar(modo, n, dif = 'medio', ms = 2500) {
  const t0 = Date.now(), D = DIFICULTADES[dif] || DIFICULTADES.medio;
  let mejor = null; const mx = modo === 'ecuaciones' ? (MAXIMO[n][dif] || 20) : 0;
  for (let intento = 0; intento < 30; intento++) {
    let sol;
    if (modo === 'cuadro') sol = barajar(Array.from({ length: n * n }, (_, i) => i + 1));
    else { sol = conTotales(n, barajar(Array.from({ length: mx }, (_, i) => i + 1)).slice(0, n * n)); }
    const total = sol.length, fijas = new Array(total).fill(true);
    // En el cuadro solo se esconden las casillas del interior; en ecuaciones también los totales
    const orden = barajar(Array.from({ length: total }, (_, i) => i));
    const objetivo = Math.round(total * D.frac); let ocultas = 0;
    for (const i of orden) {
      if (ocultas >= objetivo) break;
      fijas[i] = false;
      if (Date.now() - t0 > ms) { fijas[i] = true; continue; }
      const r = contar(modo, n, sol, fijas, 2, 20000, mx);
      if (r.n === 1) ocultas++; else fijas[i] = true;
    }
    const cand = { modo, n, dif, max: mx, sol, fijas, ocultas };
    if (!mejor || ocultas > mejor.ocultas) mejor = cand;
    if (ocultas >= objetivo || Date.now() - t0 > ms) break;
  }
  return mejor;
}
export const generarTrabajo = (modo, n, dif, ms, semilla) => (semilla ? conSemilla(semilla, () => generar(modo, n, dif, Infinity)) : generar(modo, n, dif, ms));
