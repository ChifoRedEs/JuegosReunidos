// Buscador de soluciones de Spider (primero el mejor, con tiempo limitado). Sin DOM.
// resolver(S, { ms }) → { r: 'ganable' | 'cerrado' | 'incierto' }. Usa las reglas del motor; ve las cartas boca abajo (como el resto de analizadores).
import { de } from '../../core/barajasol.js';
import { COLS, SERIES, puede, puedeRepartir, mover, repartir, gana } from './motor.js';

const copia = S => ({ ...S, tab: S.tab.map(c => ({ d: c.d.slice(), u: c.u.slice() })), stock: S.stock.slice(), base: S.base.slice(), mov: 0, rep: 0 });
function clave(S) {
  return S.tab.map(c => c.d.join(',') + '/' + c.u.join(',')).sort().join('|') + '#' + S.stock.length + '#' + S.base.length;
}
function puntuar(S, B) {
  let h = -S.base.length * 600, ocultas = 0, vacias = 0;
  for (const c of S.tab) {
    ocultas += c.d.length; if (!c.u.length) vacias++;
    const u = c.u; let racha = u.length ? 1 : 0;
    for (let i = u.length - 2; i >= 0; i--) { if (B.palo(u[i]) === B.palo(u[i + 1]) && B.rango(u[i]) === B.rango(u[i + 1]) + 1) racha++; else break; }
    h -= racha * racha * 3;
    for (let i = 0; i < u.length - 1; i++) if (B.palo(u[i]) === B.palo(u[i + 1]) && B.rango(u[i]) === B.rango(u[i + 1]) + 1) h -= 6; else if (B.rango(u[i]) === B.rango(u[i + 1]) + 1) h -= 1;
  }
  return h + ocultas * 14 - vacias * 12 + S.stock.length * 0.6;
}
// montículo mínimo
class Monton {
  constructor() { this.a = []; }
  get n() { return this.a.length; }
  push(p, x) { const a = this.a; a.push([p, x]); let i = a.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (a[j][0] <= a[i][0]) break; [a[i], a[j]] = [a[j], a[i]]; i = j; } }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[i], a[m]] = [a[m], a[i]]; i = m; } }
    return top[1];
  }
}
export function resolver(S0, { ms = 3500, max = 400000 } = {}) {
  const B = de(S0), t0 = performance.now(), vistos = new Set(), cola = new Monton();
  const ini = copia(S0); if (gana(ini)) return { r: 'ganable' };
  vistos.add(clave(ini)); cola.push(puntuar(ini, B), ini);
  let n = 0;
  while (cola.n) {
    if ((++n & 63) === 0 && performance.now() - t0 > ms) return { r: 'incierto' };
    if (vistos.size > max) return { r: 'incierto' };
    const S = cola.pop();
    // jugadas de columna a columna
    for (let col = 0; col < COLS; col++) {
      const o = S.tab[col];
      for (let idx = 0; idx < o.u.length; idx++) {
        for (let d = 0; d < COLS; d++) {
          if (d === col || !puede(S, col, idx, d)) continue;
          if (!S.tab[d].u.length && idx === 0 && !o.d.length) continue;                   // mover una serie entera a una columna vacía no aporta
          if (idx > 0 && B.palo(o.u[idx - 1]) === B.palo(o.u[idx]) && B.rango(o.u[idx - 1]) === B.rango(o.u[idx]) + 1 && !(S.tab[d].u.length && B.palo(S.tab[d].u.at(-1)) === B.palo(o.u[idx]))) continue;   // no romper una serie hecha sin ganar nada
          const T = copia(S); mover(T, col, idx, d);
          if (gana(T)) return { r: 'ganable' };
          const k = clave(T); if (vistos.has(k)) continue; vistos.add(k); cola.push(puntuar(T, B), T);
        }
      }
    }
    if (puedeRepartir(S)) {
      const T = copia(S); repartir(T);
      if (gana(T)) return { r: 'ganable' };
      const k = clave(T); if (!vistos.has(k)) { vistos.add(k); cola.push(puntuar(T, B) + 3, T); }
    }
  }
  return { r: 'cerrado' };
}
