// Buscador de soluciones de Mahjong (búsqueda en profundidad con memoria de callejones sin salida). Sin DOM.
// resolver(S, { ms }) → { r: 'ganable' | 'cerrado' | 'incierto' }. S: { id (distribución), caras, vivo }.
import { posiciones, grupo } from './motor.js';

export function resolver(S, { ms = 3500 } = {}) {
  const pos = posiciones(S.id), N = pos.length, t0 = performance.now();
  const G = S.caras.map(grupo), vivo0 = S.vivo.slice();
  // vecinos precalculados: fichas que tapan, y fichas a izquierda y derecha
  const tapa = Array.from({ length: N }, () => []), izq = Array.from({ length: N }, () => []), der = Array.from({ length: N }, () => []);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (i === j) continue; const a = pos[i], b = pos[j];
    if (Math.abs(b.y - a.y) >= 2) continue;
    if (b.z === a.z + 1 && Math.abs(b.x - a.x) < 2) tapa[i].push(j);
    else if (b.z === a.z && b.x === a.x - 2) izq[i].push(j); else if (b.z === a.z && b.x === a.x + 2) der[i].push(j);
  }
  const libre = (v, i) => v[i] && !tapa[i].some(j => v[j]) && !(izq[i].some(j => v[j]) && der[i].some(j => v[j]));
  let restantes = vivo0.filter(Boolean).length;
  if (restantes === 0) return { r: 'ganable' };
  // paridad: cada grupo debe tener un número par de fichas
  const cuenta = new Map(); vivo0.forEach((x, i) => { if (x) cuenta.set(G[i], (cuenta.get(G[i]) || 0) + 1); });
  if ([...cuenta.values()].some(c => c % 2)) return { r: 'cerrado' };
  const muertos = new Set(); let tiempo = false, nodos = 0, cerrado = true;
  const clave = v => { let s = ''; for (let i = 0; i < N; i++) s += v[i] ? '1' : '0'; return s; };
  function dfs(v, quedan, presupuesto) {
    if (quedan === 0) return true;
    if ((++nodos & 255) === 0 && performance.now() - t0 > ms) { tiempo = true; return false; }
    if (presupuesto.n-- <= 0) { cerrado = false; return false; }
    const k = clave(v); if (muertos.has(k)) return false;
    const L = []; for (let i = 0; i < N; i++) if (libre(v, i)) L.push(i);
    const cand = [];
    for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) if (G[L[a]] === G[L[b]]) cand.push([L[a], L[b]]);
    if (!cand.length) { muertos.add(k); return false; }
    // se prefieren las fichas más altas y las que destapan más; con ligero azar para repartir el esfuerzo
    cand.sort((p, q) => (pos[q[0]].z + pos[q[1]].z) - (pos[p[0]].z + pos[p[1]].z) + (Math.random() - .5) * 1.5);
    let completo = true;
    for (const [a, b] of cand) {
      v[a] = v[b] = false;
      const antes = presupuesto.n;
      const ok = dfs(v, quedan - 2, presupuesto);
      v[a] = v[b] = true;
      if (ok) return true;
      if (tiempo) return false;
      if (presupuesto.n <= 0) completo = false;
    }
    if (completo && !tiempo) muertos.add(k);
    return false;
  }
  // varios intentos con presupuestos crecientes (evita quedarse en una rama mala)
  for (let p = 4000; !tiempo; p *= 2) {
    cerrado = true;
    if (dfs(vivo0.slice(), restantes, { n: p })) return { r: 'ganable' };
    if (cerrado && !tiempo) return { r: 'cerrado' };
    if (p > 4e6) break;
  }
  return { r: 'incierto' };
}
