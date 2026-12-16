// CruciSumas · dos modos: «Ecuaciones» (a + b + c = total, en filas y columnas) y «Cuadro de sumas» (los números 1…n² una sola vez, con totales).
// Mismo estilo, Apariencia y Configuración de partida que Sudoku y Calcudoku. Reglas y generación en generador.js.
import { $, esperar, fmtTiempo } from '../../core/dom.js';
import { Pila } from '../../core/undo.js';
import { Cronometro } from '../../core/cronometro.js';
import { mk, mkPon, mkAcc } from '../../core/marcador.js';
import { grupoTableroDN, grupoColoresNumeros } from '../../core/aspectos.js';
import { MODOS, TAMANOS, DIFICULTADES, MAXIMO, lado, generar, cumple, conTotales, totalesCuadro } from './generador.js';

let S = null, api = null, asp = null, root = null, crono = null, hist = null, cel = [], tots = [], ocupado = false, onKey = null, malas = new Set(), fresco = true;
const RETO_DE = dia => (dia % 2 ? { modo: 'cuadro', n: 4, dif: 'medio' } : { modo: 'ecuaciones', n: 3, dif: 'medio' });
const retoHoy = () => { const [a, m, d] = api.reto.fecha().split('-').map(Number); return RETO_DE(Math.floor(Date.UTC(a, m - 1, d) / 864e5)); };
const ent = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const nCel = (modo, n) => lado(modo, n) ** 2;
const esFija = i => S.fijas[i];

/* ---------- validación / resumen ---------- */
export function validar(d) {
  if (!d || typeof d !== 'object' || !Object.hasOwn(MODOS, d.modo) || !TAMANOS[d.modo].includes(d.n) || !Object.hasOwn(DIFICULTADES, d.dif)) return null;
  const { modo, n } = d, N = nCel(modo, n);
  if (!Array.isArray(d.sol) || d.sol.length !== N || !d.sol.every(v => ent(v, 1, 5000))) return null;
  let max = 0;
  if (modo === 'cuadro') { if (!cumple('cuadro', n, d.sol)) return null; }
  else {
    max = d.max; if (!ent(max, n * n, 60) || !cumple('ecuaciones', n, d.sol)) return null;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (d.sol[r * (n + 1) + c] > max) return null;
  }
  if (!Array.isArray(d.fijas) || d.fijas.length !== N || !d.fijas.every(b => typeof b === 'boolean')) return null;
  if (!Array.isArray(d.cur) || d.cur.length !== N || !d.cur.every(v => ent(v, 0, 999))) return null;
  for (let i = 0; i < N; i++) if (d.fijas[i] && d.cur[i] !== d.sol[i]) return null;
  const hist = Array.isArray(d.hist) ? d.hist.filter(h => Array.isArray(h) && h.length === N && h.every(v => ent(v, 0, 999))).slice(-60) : [];
  return { modo, n, dif: d.dif, max, sol: d.sol.slice(), fijas: d.fijas.slice(), cur: d.cur.slice(), t: ent(d.t, 0, 1e7) ? d.t : 0, pistas: ent(d.pistas, 0, 1e5) ? d.pistas : 0, hist,
    reto: typeof d.reto === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.reto) ? d.reto : null };
}
export const migrarV1 = () => null;
function resuelto(d) {
  if (!d.cur.every(Boolean)) return false;
  if (d.modo === 'cuadro') { if (!cumple('cuadro', d.n, d.cur)) return false; const a = totalesCuadro(d.n, d.cur), b = totalesCuadro(d.n, d.sol); return a.diag === b.diag && a.filas.every((x, i) => x === b.filas[i]) && a.cols.every((x, i) => x === b.cols[i]); }
  return cumple('ecuaciones', d.n, d.cur) && d.cur.every((v, i) => !d.fijas[i] || v === d.sol[i]);
}
export function resumen(d) {
  const ok = resuelto(d), L = lado(d.modo, d.n), libres = d.fijas.filter(b => !b).length, lle = d.cur.filter((v, i) => !d.fijas[i] && v).length;
  const pre = d.reto ? '📅 Reto · ' : '', etq = `${MODOS[d.modo]} ${d.n + 1}×${d.n + 1} · ${DIFICULTADES[d.dif].nombre}`;
  void L; return { texto: pre + (ok ? `${etq} · resuelto` : `${etq} · ${lle}/${libres}`), fin: ok };
}

/* ---------- ciclo de vida ---------- */
export async function mount(r, a) {
  api = a; root = r; ocupado = false; malas = new Set(); fresco = true;
  asp = api.aspecto([grupoTableroDN(), grupoColoresNumeros()]);
  await api.css(new URL('./crucisumas.css', import.meta.url));
  const g = api.cargar();
  S = g ? { ...g, sel: -1, done: resuelto(g) } : null;
  hist = new Pila(60, g ? g.hist : []);
  root.innerHTML = `<div id="csReto"></div>
    ${mk([{ id: 'csCrono', l: 'Tiempo', v: '0:00' }, { id: 'csCas', l: 'Casillas' }, { id: 'csPis', l: 'Pistas', v: '0' }])}
    <div class="cs" id="csTab" role="group" aria-label="Tablero de CruciSumas"></div>
    <div class="msg" id="csMsg" role="status" aria-live="polite"></div>
    <div class="cspad" id="csPad"></div>
    ${mkAcc([{ ac: 'undo', ic: '↶', t: 'Deshacer' }, { ac: 'pista', ic: '💡', t: 'Pista' }, { ac: 'comprobar', ic: '✔', t: 'Comprobar' }], 'csAcc')}${api.barraHtml()}`;
  root.addEventListener('click', clic);
  onKey = teclado; document.addEventListener('keydown', onKey);
  api.barra({ nueva: () => nueva(S.modo, S.n, S.dif, false, true),
    salir: () => { location.hash = '#/cat/logica'; },
    crono: () => crono,
    config: { valores: () => ({ modo: S.modo, n: S.n, dif: S.dif , errores: api.pref('errores', false) ? 'si' : 'no' }),
      grupos: v => [{ plano: true, clave: 'modo', titulo: 'Modo', opciones: Object.entries(MODOS) }, { plano: true, clave: 'n', titulo: 'Tamaño', opciones: TAMANOS[v.modo].map(t => [t, `${t + 1}×${t + 1}`]) }, { plano: true, clave: 'dif', titulo: 'Dificultad', nota: (DIFICULTADES[v.dif] || {}).ayuda, opciones: Object.entries(DIFICULTADES).map(([k, x]) => [k, x.nombre]) }, { plano: true, clave: 'errores', titulo: 'Marcar errores al instante', nota: 'Pinta en rojo al momento lo que no encaja.', opciones: [['no', 'No'], ['si', 'Sí']] }],
      alCambiar: (v, c) => { if (c === 'modo' && !TAMANOS[v.modo].includes(v.n)) v.n = v.modo === 'cuadro' ? 4 : 3; },
      aplicar: v => { api.setPref('errores', v.errores === 'si'); return nueva(v.modo, v.n, v.dif, true, true) } } });
  menu();
  crono = new Cronometro(() => { if (S) { S.t = crono.s; $('#csCrono').textContent = fmtTiempo(crono.s); if (crono.s % 15 === 0) guardar(); } });
  if (!S) {
    // Los ajustes guardados del CruciSumas antiguo (tamaños y niveles distintos) se ignoran si no valen para los modos nuevos
    const m0 = api.pref('modo', 'ecuaciones'), m = Object.hasOwn(MODOS, m0) ? m0 : 'ecuaciones', n0 = Number(api.pref('n', 3)), d0 = api.pref('dif', 'medio');
    await nueva(m, TAMANOS[m].includes(n0) ? n0 : (m === 'cuadro' ? 4 : 3), Object.hasOwn(DIFICULTADES, d0) ? d0 : 'medio', true);
  }
  else { construir(); arrancar(); pintar(); }
}
function menu() { api.menu([{ texto: 'Nuevo panel', accion: () => nueva(S.modo, S.n, S.dif, false, true) }, { texto: '📅 Reto del día', accion: () => { const R = retoHoy(); nueva(R.modo, R.n, R.dif, false, true, true); } }, { texto: 'Comprobar', accion: comprobar }, { texto: '🎨 Apariencia', accion: () => asp.abrir() }, { texto: '📖 Reglas', accion: reglas }]); }
export function unmount() {
  if (S && crono) { S.t = crono.s; guardar(); }
  if (crono) crono.detener();
  document.removeEventListener('keydown', onKey);
  if (root) root.removeEventListener('click', clic);
  S = null; crono = null; cel = []; tots = []; asp = null;
}
function arrancar() { crono.s = S.t; if (!S.done) crono.iniciar(); else crono.detener(); $('#csCrono').textContent = fmtTiempo(S.t); }

/* ---------- partida ---------- */
const hayProgreso = () => S && !S.done && S.cur.some((v, i) => v && !S.fijas[i]);
async function nueva(modo, n, dif, forzar = false, cerrar = false, reto = false) {
  if (ocupado) return;
  if (reto && S && S.reto === api.reto.fecha()) { api.aviso(S.done ? 'Ya has completado el reto de hoy' : 'Ya estás jugando el reto de hoy'); return; }
  if (!forzar && hayProgreso() && !await api.confirmar('¿Empezar un panel nuevo? Perderás el actual.')) return;
  ocupado = true; if (crono) crono.detener();
  $('#csMsg').textContent = 'Generando panel…'; await esperar(30);
  const p = reto ? api.reto.generar(() => generar(modo, n, dif, Infinity)) : generar(modo, n, dif);
  S = { modo, n, dif, max: p.max, sol: p.sol, fijas: p.fijas, cur: p.sol.map((v, i) => (p.fijas[i] ? v : 0)), t: 0, pistas: 0, sel: -1, done: false, reto: reto ? api.reto.fecha() : null };
  if (!reto) { api.setPref('modo', modo); api.setPref('n', n); api.setPref('dif', dif); }
  hist.vaciar(); malas = new Set(); ocupado = false; fresco = true;
  crono = new Cronometro(crono.alTick, 0);
  construir(); arrancar(); pintar(); guardar();
}
function guardar() { if (!S) return; const d = { modo: S.modo, n: S.n, dif: S.dif, max: S.max, sol: S.sol, fijas: S.fijas, cur: S.cur, t: S.t, pistas: S.pistas, reto: S.reto || null, hist: hist ? hist.toJSON().slice(-60) : [] }; const r = resumen(d); api.guardar(d, r.texto, r.fin); }
function pintarReto() {
  const r = $('#csReto'); if (!r || !S) return;
  const hoy = api.reto.fecha(), hecho = api.reto.hecho(), jugando = S.reto === hoy, k = `${hoy}|${hecho}|${jugando}`;
  if (r.dataset.k === k) return; r.dataset.k = k;
  const R = retoHoy();
  r.innerHTML = `<div class="reto ${hecho ? 'hecho' : ''}"><span>${hecho ? '✅' : '📅'}</span><div><b>Reto del día · ${api.reto.texto(hoy)}</b>${hecho ? 'Completado. Vuelve mañana para otro.' : jugando ? 'Estás jugando el reto: el mismo panel para todo el mundo.' : `${MODOS[R.modo]} ${R.n + 1}×${R.n + 1} de nivel ${DIFICULTADES[R.dif].nombre.toLowerCase()}, el mismo para todos hoy.`}</div>${hecho || jugando ? '' : '<button class="btn on" data-ac="reto">Jugar</button>'}</div>`;
}
const push = () => hist.push(S.cur.slice());

/* ---------- pintado ---------- */
const lenCls = v => (String(v).length >= 3 ? ' l3' : String(v).length === 2 ? ' l2' : '');
function construir() {
  const { modo, n } = S, g = $('#csTab'); cel = []; tots = [];
  if (modo === 'cuadro') {
    g.style.setProperty('--cols', `repeat(${n},1fr) .9fr`); g.style.setProperty('--n', n + 1); g.dataset.modo = 'cuadro'; g.style.setProperty('--fs', (50 / (n + .9)).toFixed(2));
    let h = '';
    for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) {
      if (r < n && c < n) h += `<button type="button" class="cc" data-i="${r * n + c}"><span class="cv"></span></button>`;
      else h += `<div class="ct${r === n && c === n ? ' dg' : ''}" data-t="${r === n ? (c === n ? 'd' : 'c' + c) : 'f' + r}"></div>`;
    }
    g.innerHTML = h; cel = [...g.querySelectorAll('.cc')]; tots = [...g.querySelectorAll('.ct')];
    $('#csPad').innerHTML = Array.from({ length: n * n }, (_, v) => `<button data-v="${v + 1}" aria-label="Poner ${v + 1}">${v + 1}</button>`).join('') + '<button data-v="0" class="bor" aria-label="Borrar">⌫</button>';
    $('#csPad').className = 'cspad chips'; $('#csPad').style.setProperty('--cc', n === 3 ? 5 : n === 4 ? 6 : 7);
  } else {
    const L = n + 1, K = 2 * L - 1, cols = Array.from({ length: K }, (_, i) => (i % 2 ? '.36fr' : '1fr')).join(' ');
    g.style.setProperty('--cols', cols); g.style.setProperty('--n', K); g.dataset.modo = 'ecuaciones'; g.style.setProperty('--fs', (50 / (L + n * .36)).toFixed(2));
    let h = '';
    for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) {
      const r = y / 2, c = x / 2;
      if (y % 2 === 0 && x % 2 === 0) h += `<button type="button" class="cc${r === n || c === n ? ' tot' : ''}" data-i="${r * L + c}"><span class="cv"></span></button>`;
      else if (y % 2 === 0) h += `<div class="co">${(x + 1) / 2 === n ? '=' : '+'}</div>`;
      else if (x % 2 === 0) h += `<div class="co">${(y + 1) / 2 === n ? '=' : '+'}</div>`;
      else h += '<div class="cn"></div>';
    }
    g.innerHTML = h; cel = [...g.querySelectorAll('.cc')];
    $('#csPad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(v => `<button data-k="${v}" aria-label="${v}">${v}</button>`).join('') + '<button data-k="x" class="bor" aria-label="Borrar">⌫</button>';
    $('#csPad').className = 'cspad digs'; $('#csPad').style.setProperty('--cc', 6);
  }
}
function filasCols() {               // de cada fila y columna: ¿completa y mal sumada? (para marcar sus totales)
  const { modo, n } = S, mf = new Set(), mc = new Set(); let md = false;
  if (modo === 'cuadro') {
    const T = totalesCuadro(n, S.sol);
    for (let r = 0; r < n; r++) { const v = Array.from({ length: n }, (_, c) => S.cur[r * n + c]); if (v.every(Boolean) && v.reduce((a, b) => a + b, 0) !== T.filas[r]) mf.add(r); }
    for (let c = 0; c < n; c++) { const v = Array.from({ length: n }, (_, r) => S.cur[r * n + c]); if (v.every(Boolean) && v.reduce((a, b) => a + b, 0) !== T.cols[c]) mc.add(c); }
    const d = Array.from({ length: n }, (_, k) => S.cur[k * n + k]); if (d.every(Boolean) && d.reduce((a, b) => a + b, 0) !== T.diag) md = true;
  } else {
    const L = n + 1;
    for (let r = 0; r < n; r++) { const v = Array.from({ length: n + 1 }, (_, c) => S.cur[r * L + c]); if (v.every(Boolean) && v.slice(0, n).reduce((a, b) => a + b, 0) !== v[n]) mf.add(r); }
    for (let c = 0; c < n; c++) { const v = Array.from({ length: n + 1 }, (_, r) => S.cur[r * L + c]); if (v.every(Boolean) && v.slice(0, n).reduce((a, b) => a + b, 0) !== v[n]) mc.add(c); }
    const v = Array.from({ length: n }, (_, r) => S.cur[r * L + n]); if (v.every(Boolean) && S.cur[n * L + n] && v.reduce((a, b) => a + b, 0) !== S.cur[n * L + n]) md = true;
  }
  return { mf, mc, md };
}
function pintar() {
  if (!S) return;
  pintarReto();
  const { modo, n } = S, L = lado(modo, n), N = L * L, auto = api.pref('errores', false), esCuad = modo === 'cuadro';
  if (!S.done && resuelto(S)) { S.done = true; crono.detener(); S.t = crono.s; api.registrar({ res: 'victoria', tiempo: S.t, variante: S.reto ? 'Reto del día' : `${MODOS[modo]} ${n + 1}×${n + 1} ${DIFICULTADES[S.dif].nombre}`, limpio: S.pistas === 0 }); if (S.reto && api.reto.completar(S.reto)) setTimeout(() => api.aviso('📅 ¡Reto del día completado!'), 300); api.sonido('ganar'); api.vibrar([60, 40, 60]); guardar(); }
  // repetidos: dentro de la rejilla de valores, ningún número puede aparecer dos veces
  const dup = new Set(), vistos = new Map();
  for (let i = 0; i < N; i++) { if (!esCuad && ((i / L | 0) === n || i % L === n)) continue; const v = S.cur[i]; if (!v) continue; if (vistos.has(v)) { dup.add(i); dup.add(vistos.get(v)); } else vistos.set(v, i); }
  const { mf, mc, md } = filasCols();
  const T = esCuad ? totalesCuadro(n, S.sol) : null;
  for (let i = 0; i < N; i++) {
    const b = cel[i], v = S.cur[i], r = i / L | 0, c = i % L;
    const x = dup.has(i) || (v && !S.fijas[i] && (malas.has(i) || (auto && v !== S.sol[i])));
    const jx = !esCuad && ((c === n && r < n && mf.has(r)) || (r === n && c < n && mc.has(c)) || (r === n && c === n && md));
    b.className = 'cc' + (!esCuad && (r === n || c === n) ? ' tot' : '') + (i === S.sel ? ' s' : '') + (x ? ' x' : '') + (jx ? ' jx' : '') + (S.done ? ' ok' : '') + (S.fijas[i] ? ' fijo' : '') + lenCls(v || '');
    b.dataset.d = v ? ((v - 1) % 9) + 1 : '';
    const cv = b.firstChild; if (cv.textContent !== (v ? String(v) : '')) cv.textContent = v || '';
    b.setAttribute('aria-label', `${esCuad ? '' : (r === n || c === n ? 'Total, ' : '')}Fila ${r + 1}, columna ${c + 1}, ${v ? 'valor ' + v + (S.fijas[i] ? ' (dado)' : '') : 'vacía'}`);
  }
  if (esCuad) tots.forEach(t => { const k = t.dataset.t; let val, mal = false; if (k === 'd') { val = T.diag; mal = md; } else if (k[0] === 'f') { val = T.filas[+k.slice(1)]; mal = mf.has(+k.slice(1)); } else { val = T.cols[+k.slice(1)]; mal = mc.has(+k.slice(1)); } t.textContent = k === 'd' ? `↘ ${val}` : val; t.className = 'ct' + (k === 'd' ? ' dg' : '') + (mal ? ' mal' : '') + (S.done ? ' ok' : '') + lenCls(val); });
  const libres = S.fijas.filter(b => !b).length, lle = S.cur.filter((v, i) => v && !S.fijas[i]).length;
  mkPon('csCas', `${lle}/${libres}`); mkPon('csPis', S.pistas || 0);
  $('#csCrono').textContent = fmtTiempo(S.t);
  const usados = new Set(S.cur.filter(Boolean));
  document.querySelectorAll('#csPad button').forEach(b => { b.disabled = S.done || S.sel < 0 || S.fijas[S.sel]; if (b.dataset.v) b.classList.toggle('u', usados.has(+b.dataset.v)); });
  const m = $('#csMsg'); m.className = 'msg' + (S.done ? ' win' : '');
  m.textContent = S.done ? `¡Panel resuelto en ${fmtTiempo(S.t)}!` : esCuad ? `Coloca del 1 al ${n * n} sin repetir: cada fila, columna y la diagonal ↘ deben dar su total.` : `Cada fila y columna: los ${n} números suman su total. Los ${n * n} de dentro son distintos (1 a ${S.max}).`;
}

/* ---------- entrada ---------- */
function poner(v, lim = 999) {
  if (!S || S.done || S.sel < 0 || S.fijas[S.sel]) return;
  const i = S.sel; if (v > lim || S.cur[i] === v) return;
  push(); S.cur[i] = v; malas.delete(i); api.sonido(v ? 'click' : 'mover'); pintar(); guardar();
}
function digito(d, lim = 999) {
  if (!S || S.done || S.sel < 0 || S.fijas[S.sel]) return;
  if (d === 'x') { fresco = true; return poner(0); }
  const act = S.cur[S.sel], nv = fresco || !act || act * 10 + d > lim ? d : act * 10 + d;
  fresco = false; if (nv === 0) return; poner(nv, lim);
}
function deshacer() { if (!S || S.done) return; const h = hist.pop(); if (!h) { api.aviso('Nada que deshacer'); return; } S.cur = h; malas = new Set(); pintar(); guardar(); }
function comprobar() {
  if (!S || S.done) return; malas = new Set(S.cur.map((v, i) => (v && !S.fijas[i] && v !== S.sol[i] ? i : -1)).filter(i => i >= 0));
  api.aviso(malas.size ? `${malas.size} casilla${malas.size > 1 ? 's' : ''} incorrecta${malas.size > 1 ? 's' : ''}` : '¡Todo lo escrito es correcto!'); api.sonido(malas.size ? 'error' : 'ok'); pintar();
}
function pista() {
  if (!S || S.done) return;
  const malo = i => !S.fijas[i] && S.cur[i] !== S.sol[i];
  let i = S.sel; if (i < 0 || !malo(i)) { const c = S.cur.map((_, k) => (malo(k) ? k : -1)).filter(k => k >= 0); if (!c.length) return; i = c[Math.random() * c.length | 0]; S.sel = i; }
  push(); S.cur[i] = S.sol[i]; malas.delete(i); S.pistas++; fresco = true; api.sonido('ok'); pintar(); guardar();
}
function mover(dr, dc) {
  const L = lado(S.modo, S.n); let r = S.sel < 0 ? 0 : S.sel / L | 0, c = S.sel < 0 ? 0 : S.sel % L;
  for (let k = 0; k < L; k++) { r = Math.min(L - 1, Math.max(0, r + dr)); c = Math.min(L - 1, Math.max(0, c + dc)); if (S.sel < 0) break; if (!S.fijas[r * L + c]) break; }
  S.sel = r * L + c; fresco = true; pintar();
}
function teclado(e) {
  if (!S || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal') || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if (/^[0-9]$/.test(e.key)) { digito(+e.key, S.modo === 'cuadro' ? S.n * S.n : 999); }
  else if (e.key === 'Backspace' || e.key === 'Delete') { fresco = true; poner(0); }
  else if (e.key === 'z' || e.key === 'Z') deshacer();
  else if (e.key.startsWith('Arrow')) { e.preventDefault(); mover({ ArrowUp: -1, ArrowDown: 1 }[e.key] || 0, { ArrowLeft: -1, ArrowRight: 1 }[e.key] || 0); }
}
function clic(e) {
  const b = e.target.closest('button'); if (!b || !S) return; const d = b.dataset;
  if (b.classList.contains('cc')) { S.sel = +d.i; fresco = true; return pintar(); }
  if (d.v != null) { if (S.modo === 'cuadro') return poner(+d.v, S.n * S.n); }
  if (d.k != null) return digito(d.k === 'x' ? 'x' : +d.k);
  const ac = d.ac;
  if (ac === 'undo') deshacer(); else if (ac === 'pista') pista(); else if (ac === 'comprobar') comprobar(); else if (ac === 'reto') { const R = retoHoy(); nueva(R.modo, R.n, R.dif, false, true, true); } else if (ac === 'aspecto') asp.abrir();
}
function reglas() {
  api.modal('CruciSumas', `<ul><li>Dos modos, que eliges en la Configuración de partida: <b>Ecuaciones</b> y <b>Cuadro de sumas</b>.</li>
    <li><b>Ecuaciones</b>: cada fila y cada columna es una suma, <i>a + b + c = total</i>. Rellena las casillas vacías (también los totales) para que todas las sumas cuadren. Los números de dentro del cuadro son <b>todos distintos</b> y van del 1 hasta el máximo que indica el panel. El último total es la suma de todos.</li>
    <li><b>Cuadro de sumas</b>: coloca los números del <b>1 al ${S && S.modo === 'cuadro' ? S.n * S.n : 'n²'}</b> sin repetir ninguno. Los números de la derecha son el total de cada fila, los de abajo el de cada columna y el de la esquina (↘) el de la diagonal principal.</li>
    <li>Escribe con el teclado de números (en Ecuaciones, los números de varias cifras se escriben cifra a cifra). ✔ <b>Comprobar</b> marca los errores, 💡 <b>Pista</b> rellena una casilla (con pistas no cuenta el récord) y ↶ <b>Deshacer</b> no tiene límite.</li>
    <li>Todos los paneles tienen una única solución. En 🎨 Apariencia eliges paleta y color de los números.</li></ul>`);
}
