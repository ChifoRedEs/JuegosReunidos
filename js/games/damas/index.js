// Damas sobre el motor de duelo (core/duelo.js): Modo (CPU / 2 jugadores), series, Inicio y Apariencia igual que Ajedrez, Cuatro en Línea y 3 en raya.
import { crearDuelo } from '../../core/duelo.js';
import { bandejaHTML, pintaBandeja, iconoAbajo, iconoArriba } from '../../core/bandeja.js';
import { REGLAS, esRey, dueno, contar, fichasIniciales } from './reglas.js';
import { R, estadoInicial, jugadas, aplicar, validarEstado, ia, lista } from './motor.js';
import { grupoTableroDN, grupoTableros, variante, coloresCasillas } from '../../core/aspectos.js';
import { estilo, claro, oscuro, luz } from '../../core/fichas.js';
import { FICHAS_JUG, tituloJug, gruposColorEstandar, hexFicha, variablesTexturas, variablesTintadas, matDe, MATERIALES } from '../../core/tinte.js';

const igual = (a, b) => a[0] === b[0] && a[1] === b[1];
const pos = p => p.join();
const lado = p => (dueno(p) === 'w' ? 1 : 2);
const TEXTURAS = ['piedra', 'cuero', 'madera', 'marmol', 'terrazo', 'veta'];

/* ---------- vista ---------- */
let cont = null, cells = [], eAct = null, vAct = null, ruta = null, jug = [], ctxR = null, nTab = 0;
const flipDe = ctx => ctx.modo() === 'cpu' && ctx.yo() === 2;
const real = (dr, dc, n, flip) => (flip ? [n - 1 - dr, n - 1 - dc] : [dr, dc]);

function montar(c, ctx, v) {
  cont = c; ctxR = ctx; eAct = null; ruta = null;
  const n = nTab = R(v).n;
  c.innerHTML = `<div class="ck${n === 10 ? ' n10' : ''}" id="dmTab" style="--n:${n}" role="group" aria-label="Tablero de damas">${Array.from({ length: n * n }, (_, k) => { const r = k / n | 0, q = k % n, d = (r + q) % 2 === 1; return `<div class="sq${d ? ' d' : ''}" data-r="${r}" data-c="${q}" ${d ? 'tabindex="0" role="button"' : ''}></div>`; }).join('')}</div>
    <div class="dmav" id="dmAv"></div>${bandejaHTML()}`;
  cells = [...c.querySelector('#dmTab').children];
  c.onclick = ev => { const s = ev.target.closest('.sq'); if (s) tocar(+s.dataset.r, +s.dataset.c); };
  c.onkeydown = ev => { if (ev.key !== 'Enter' && ev.key !== ' ') return; const s = ev.target.closest('.sq'); if (s) { ev.preventDefault(); tocar(+s.dataset.r, +s.dataset.c); } };
}
const candidatas = () => jug.filter(m => m.path.length >= ruta.length && ruta.every((p, k) => igual(p, m.path[k])));
function jugarMov(m) { const i = jug.indexOf(m); if (i >= 0) ctxR.jugar(i); }
function tocar(dr, dc) {
  if (!ctxR || !eAct || !ctxR.puedeJugar()) return;
  const n = R(vAct).n, [r, c] = real(dr, dc, n, flipDe(ctxR)), p = eAct.b[r][c];
  if (ruta) {
    const cands = candidatas(), k = ruta.length;
    if (k === 1 && igual(ruta[0], [r, c])) { ruta = null; return repintar(); }
    if (cands.some(m => m.path[k] && igual(m.path[k], [r, c]))) {            // siguiente casilla del recorrido
      ruta.push([r, c]);
      const fin = candidatas().find(m => m.path.length === ruta.length);
      if (fin) return jugarMov(fin);
      ctxR.sonido('click'); return repintar();
    }
    const dest = cands.filter(m => igual(m.path[m.path.length - 1], [r, c]));    // atajo: casilla final inequívoca
    if (dest.length === 1) return jugarMov(dest[0]);
    if (k > 1) { ctxR.sonido('error'); return; }                             // a mitad de una cadena no se cancela por error
  }
  if (p && lado(p) === eAct.turn && jug.some(m => igual(m.path[0], [r, c]))) { ruta = [[r, c]]; ctxR.sonido('click'); }
  else { ruta = null; if (p) ctxR.sonido('error'); }
  repintar();
}
const repintar = () => pintar(eAct, ctxR, vAct, true);

// Colores de casillas y fichas: variables --pw*/--pb* (bando 1 = blancas, 2 = rojas), textura del tablero y material de las fichas
function aplicarFichas(ctx, va) {
  const r = cont.closest('.juego-damas') || cont, e = estilo(va), cc = coloresCasillas(va.tablero), hW = hexFicha(va.dmcolor, cc, 'w', va.dmcolor2), hB = hexFicha(va.dmcolor2, cc, 'b', va.dmcolor);
  r.style.setProperty('--dm-l', cc.l); r.style.setProperty('--dm-d', cc.d); r.style.setProperty('--dm-bd', cc.bd);
  { const tx = TEXTURAS.includes(va.casilla) ? va.casilla : 'piedra';
    variablesTexturas(r, [['--cas-c', `img/casillas/${tx}-c.webp`, cc.l], ['--cas-o', `img/casillas/${tx}-o.webp`, cc.d]], [tx, cc.l, cc.d].join('|')); }
  const par = (h, a, b, i) => { if (!h) { for (const n of [a, b, i]) r.style.removeProperty(n); return; } r.style.setProperty(a, claro(h, .45)); r.style.setProperty(b, h); r.style.setProperty(i, luz(h) > .55 ? oscuro(h, .55) : claro(h, .85)); };
  par(hW, '--pw1', '--pw2', '--pwi'); par(hB, '--pb1', '--pb2', '--pbi'); r.style.setProperty('--fx-esc', e.esc);
  { const m = matDe(va.dmmat), u = k => `img/fichas/n/${m}-${k}.webp`;
    variablesTintadas(r, [['--dm-w', u('disco'), hW], ['--dm-wr', u('corona'), hW], ['--dm-b', u('disco'), hB], ['--dm-br', u('corona'), hB]], [m, hW, hB].join('|')); }
}
function pintar(e, ctx, v, mismo = false) {
  if (!cont || !cells.length) return;
  ctxR = ctx; vAct = v;
  const n = R(v).n; if (cells.length !== n * n) montar(cont, ctx, v);
  let anim = null;
  if (!mismo && e !== eAct) {
    if (eAct && e.n === eAct.n + 1 && e.ult) { anim = { de: e.ult.path[0], a: e.ult.path[e.ult.path.length - 1] }; if (e.ult.caps.length) ctx.sonido('captura'); }
    eAct = e; ruta = null; jug = e.fin ? [] : lista(e, v);
  }
  aplicarFichas(ctx, ctx.valores());
  const flip = flipDe(ctx), puede = ctx.puedeJugar();
  const ult = new Set(e.ult ? e.ult.path.map(pos) : []), rutaS = new Set(ruta ? ruta.map(pos) : []), sig = new Set(), hint = new Set();
  if (ruta) candidatas().forEach(m => { const q = m.path[ruta.length]; if (q) sig.add(pos(q)); });
  if (ctx.pista != null && jug[ctx.pista]) jug[ctx.pista].path.forEach(q => hint.add(pos(q)));
  for (let dr = 0; dr < n; dr++) for (let dc = 0; dc < n; dc++) {
    const [r, c] = real(dr, dc, n, flip), p = e.b[r][c], k = pos([r, c]), s = cells[dr * n + dc];
    const fl = (ult.has(k) ? 'l' : '') + (ruta && igual(ruta[0], [r, c]) ? 's' : rutaS.has(k) ? 'r' : '') + (sig.has(k) ? 't' : '') + (hint.has(k) ? 'h' : '');
    const key = (p || '') + '|' + fl + '|' + flip;
    if (s.dataset.k === key) continue;
    s.dataset.k = key;
    s.className = 'sq v' + variante(dr * n + dc) + ((dr + dc) % 2 ? ' d' : '') + [...fl].map(x => ' ' + x).join('');
    s.innerHTML = p ? `<div class="pc fx ${dueno(p)}${esRey(p) ? ' rey' : ''}">${esRey(p) ? '♛\uFE0E' : ''}</div>` : '';
    if ((dr + dc) % 2) s.setAttribute('aria-label', `Fila ${r + 1}, columna ${c + 1}, ${p ? (dueno(p) === 'w' ? 'ficha blanca' : 'ficha roja') + (esRey(p) ? ' dama' : '') : 'vacía'}`);
  }
  if (anim) {
    const a = cells[(flip ? n - 1 - anim.a[0] : anim.a[0]) * n + (flip ? n - 1 - anim.a[1] : anim.a[1])], d = cells[(flip ? n - 1 - anim.de[0] : anim.de[0]) * n + (flip ? n - 1 - anim.de[1] : anim.de[1])], pc = a.firstElementChild;
    if (pc && pc.animate) { const dd = d.getBoundingClientRect(), ar = a.getBoundingClientRect(); pc.animate([{ transform: `translate(${dd.left - ar.left}px,${dd.top - ar.top}px)` }, { transform: 'none' }], { duration: 240, easing: 'ease-out' }); }
  }
  const cn = contar(e.b), ini = fichasIniciales(R(v)), cpu = ctx.modo() === 'cpu', yo = ctx.yo();
  const comidas = col => { const k = col === 1 ? cn.w : cn.b; return `<i class="bd-s"><div class="pc fx ${col === 1 ? 'w' : 'b'}"></div></i>`.repeat(Math.max(0, ini - k)); };   // fichas de ese color que ya no están: las ha comido el otro
  pintaBandeja(cont, [{ icono: iconoArriba(cpu, yo), html: comidas(yo) }, { icono: iconoAbajo(cpu, yo), html: comidas(3 - yo) }]);
  const av = cont.querySelector('#dmAv'), cap = !e.fin && puede && jug[0] && jug[0].caps.length;
  av.textContent = ruta && ruta.length > 1 ? 'Sigue el recorrido: toca la siguiente casilla.' : cap ? `Captura obligatoria${R(v).mayoria && cap > 1 ? ` (debes comer ${cap})` : ''}.` : '';
}
function reglasHTML(v) {
  return `<ul>
    <li>Las fichas se mueven en diagonal hacia delante y coronan al llegar a la última fila. Empiezan las blancas (de abajo).</li>
    <li>${R(v).texto}</li>
    <li><b>Capturas múltiples</b>: toca tu ficha y luego cada casilla del recorrido; se marca el camino. También puedes tocar directamente la casilla final si solo hay un recorrido posible.</li>
    <li><b>Tablas</b>: 20 jugadas por bando solo con damas sin capturar, o la misma posición tres veces.</li>
    <li>La última jugada se resalta. «Deshacer» devuelve tu último movimiento y la respuesta de la CPU.</li></ul>`;
}

/* ---------- juego ---------- */
const VARIANTES = Object.fromEntries(Object.entries(REGLAS).map(([k, r]) => [k, { nombre: r.nombre, corto: r.corto || r.nombre }]));
const duelo = crearDuelo({
  id: 'damas', css: [new URL('../../../css/fichas.css', import.meta.url), new URL('./damas.css', import.meta.url)], iaModulo: new URL('./motor.js', import.meta.url).href,
  variantes: VARIANTES, tituloV: 'Reglamento', nombres: ['Jugador UNO', 'Jugador DOS'], jugadores: ['Jugador UNO', 'Jugador DOS'],
  chip: (n, va) => `<i class="pdot ${n === 1 ? 'w' : 'b'}"></i>`,
  pares: [['dmcolor', 'dmcolor2']],
  aspecto: [
    grupoTableros(),
    grupoTableroDN(),
    { clave: 'casilla', ocultarSi: { clave: 'tableros', distinto: 'personal' }, titulo: 'Textura', icono: '🪵', ventana: true, forma: 'tapete', def: 'piedra', opciones: TEXTURAS.map((id, i) => ({ id, nombre: ['Piedra', 'Cuero', 'Madera', 'Mármol', 'Terrazo', 'Veta'][i], img: `img/casillas/${id}-c.webp` })) },
    ...gruposColorEstandar({ clave: 'dm', lados: ['Blancas', 'Rojas'], defs: ['azar', 'azar'], titulo: 'Fichas' }).map((g, i) => ({ ...g, ...FICHAS_JUG[i], rotulo: o => `${tituloJug(i)} · ${o.nombre}` })),
    { clave: 'dmmat', titulo: 'Material de las fichas', def: 'liso', opciones: MATERIALES },
  ],
  estadoInicial, jugadas, aplicar, validarEstado, ia, reglasHTML, vista: { montar, pintar },
});

// Partidas guardadas con el formato anterior de Damas ({ b, turn:'w'|'b', regla, nivel, hist… }) → formato del motor de duelo
const eV = (o, regla) => o && Array.isArray(o.b) && ['w', 'b'].includes(o.turn) ? { b: o.b, turn: o.turn === 'w' ? 1 : 2, n: 0, ult: o.ultimo || null, sp: o.sp | 0, reps: o.reps || {}, fin: null } : null;
function convertir(d) {
  const e = eV(d, d.regla); if (!e) return null;
  if (d.over) e.fin = { w: d.res === 'w' ? 1 : d.res === 'b' ? 2 : 0 };
  return { v: d.regla, modo: 'cpu', nivel: d.nivel, inicio: 'alterna', yo: 1, e, hist: (Array.isArray(d.hist) ? d.hist : []).map(h => eV(h)).filter(Boolean), reg: !!d.reg };
}
export const { mount, unmount, resumen } = duelo;
export const validar = d => duelo.validar(d && d.regla && !d.v ? convertir(d) : d);
export const migrarV1 = d => ({ b: d.b, turn: d.turn, regla: 'inglesa', nivel: 'medio' });
