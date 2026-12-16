import { pieMenu } from '../../core/pie.js';
import { FIGURAS, figuraTintada } from '../../core/figuras.js';
import { $, esc, rnd } from '../../core/dom.js';
import { crearDado3D, grupoDado } from '../../core/dado3d.js';
import { PC, PNAME, PSTART, PSAFE, PHOUSE, PTRACK, PTRI, PCORR, PIPS, pXY, pKey } from './tablero.js';
import { nombre, actual, esCPU, nuevaPartida, legales, tirar, mover, siguiente, mejorJugada, fichasDe, equipo, nombreEquipo, COMPANERO, NIVELES } from './reglas.js';
import { grupoTableroDN, PALETAS_DN } from '../../core/aspectos.js';
import { elegirFicha as elegirFichaComun, marcaHtml, pintarMarcas } from '../../core/fichasJug.js';

const VEL = { rapida: .5, normal: 1, lenta: 1.7 };
let P = null, api = null, asp = null, rootEl = null, modo = 'setup', timer = null, ivDado = null, ivAnim = null, rodando = false, ptsMov = [], ultFoco = '', D3 = null, tokD = 0;
let cfgSetup = { am: 'h', az: 'c', ro: 'c', ve: 'c' }, nombres = {}, libre = false, parejas = false;
const velF = () => VEL[api.pref('velf', api.pref('vel', 'normal'))] || 1;   // velocidad de movimiento de las fichas y del dado
const velC = () => VEL[api.pref('velc', api.pref('vel', 'normal'))] || 1;   // tiempo de respuesta de la CPU
const HEX = { am: '#FFC21A', az: '#2F6BFF', ro: '#FF4757', ve: '#0FB56A' };   // cada ficha lleva el color de su esquina
const FIG0 = { am: 'leon', az: 'delfin', ro: 'tigre', ve: 'tortuga' };
let figs = { ...FIG0 }, nivel = 'media';
const figDe = c => figs[c] || FIG0[c];
let zoomN = 1;
const ZOOMS = [1, 1.4, 1.8];                                   // Todo → Grande → Muy grande (doble toque en el tablero)
const zoom = () => zoomN;

/* ---------- validación / migración ---------- */
export function validar(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.order) || x.order.length < 2 || x.order.length > 4 || new Set(x.order).size !== x.order.length || !x.order.every(c => PC.includes(c))) return null;
  if (!x.cfg || typeof x.cfg !== 'object' || !x.pieces || typeof x.pieces !== 'object' || !x.order.every(c => ['h', 'c'].includes(x.cfg[c]) && Array.isArray(x.pieces[c]) && x.pieces[c].length === 4 && x.pieces[c].every(p => Number.isInteger(p) && p >= -1 && p <= 71))) return null;
  const ok = Number.isInteger(x.turn) && x.turn >= 0 && x.turn < x.order.length && ['roll', 'move', 'pass', 'over'].includes(x.phase)
    && Number.isInteger(x.step) && x.step >= 0 && x.step <= 20 && ['die', 'bonus', 'libre'].includes(x.kind)
    && Array.isArray(x.pend) && x.pend.every(v => v === 0 || v === 10 || v === 20) && Number.isInteger(x.sixes) && x.sixes >= 0 && x.sixes < 3
    && (x.die == null || (Number.isInteger(x.die) && x.die >= 1 && x.die <= 6)) && (x.lastMoved == null || [0, 1, 2, 3].includes(x.lastMoved))
    && (x.phase !== 'over' || x.order.includes(x.winner));
  if (!ok) return null;
  const names = {}; if (x.names && typeof x.names === 'object') for (const c of x.order) if (typeof x.names[c] === 'string') names[c] = x.names[c].slice(0, 14);
  const cfg = {}; PC.forEach(c => { cfg[c] = x.order.includes(c) ? x.cfg[c] : null; });
  return { cfg, names, order: x.order.slice(), pieces: Object.fromEntries(x.order.map(c => [c, x.pieces[c].slice()])), turn: x.turn, phase: x.phase, die: x.die ?? null,
    step: x.step, kind: x.kind, pend: x.pend.slice(), sixes: x.sixes, again: !!x.again, lastMoved: x.lastMoved ?? null, winner: x.phase === 'over' ? x.winner : null,
    salidaLibre: !!x.salidaLibre, primera: Object.fromEntries(x.order.map(c => [c, !!(x.primera && x.primera[c])])), extraSalida: !!x.extraSalida,
    parejas: !!x.parejas && x.order.length === 4, lastC: x.order.includes(x.lastC) ? x.lastC : null, nivel: ['facil', 'media', 'dificil'].includes(x.nivel) ? x.nivel : 'media' };
}
export const migrarV1 = d => d;
export function resumen(d) {
  const nm = c => (d.names && d.names[c]) || PNAME[c];
  if (d.phase === 'over') return { texto: d.parejas ? `Ganaron ${nm(d.winner)} y ${nm(COMPANERO[d.winner])}` : `Ganó ${nm(d.winner)}`, fin: true };
  return { texto: `${d.parejas ? 'Por parejas' : d.order.length + ' jugadores'} · turno de ${nm(d.order[d.turn])}`, fin: false };
}
function restaurar(d) {
  P = { ...d, note: '', log: ['Partida cargada.'], moves: [], ov: null, anim: false };
  if (P.phase === 'move') { P.moves = legales(P, fichasDe(P, actual(P)), P.step, P.kind); if (!P.moves.length) { P.phase = 'pass'; P.note = 'Sin movimientos posibles.'; } }
  if (P.phase === 'pass') P.note = P.note || 'Continuando…';
}
function guardar() {
  if (!P) return;
  const d = { cfg: P.cfg, names: P.names, order: P.order, pieces: P.pieces, turn: P.turn, phase: P.phase, die: P.die, step: P.step, kind: P.kind, pend: P.pend, sixes: P.sixes, again: P.again, lastMoved: P.lastMoved, winner: P.winner, salidaLibre: P.salidaLibre, primera: P.primera, extraSalida: P.extraSalida, parejas: !!P.parejas, lastC: P.lastC || null, nivel: P.nivel || 'media' };
  const r = resumen(d); api.guardar(d, r.texto, r.fin);
}

/* ---------- ciclo de vida ---------- */
const DEFS_ASPECTO = [...grupoDado(), grupoTableroDN('Tablero')];
export async function mount(root, a) {
  api = a; rootEl = root; rodando = false; ultFoco = '';
  asp = api.aspecto(DEFS_ASPECTO, () => {
    if (D3) D3.estilo(asp.valores);
    aplicarTablero();
    if (modo === 'setup' || !P) { if (rootEl) rSetup(); return; }
    const t = $('#pzTab'); if (t) t.style.width = zoom() * 100 + '%';
    ultFoco = ''; pintarJuego();
  });
  await api.css(new URL('./partxis.css', import.meta.url));
  const c0 = api.pref('cfg', null);
  if (c0 && PC.every(c => ['h', 'c', null].includes(c0[c] ?? null)) && PC.filter(c => c0[c]).length >= 2) cfgSetup = { am: c0.am ?? null, az: c0.az ?? null, ro: c0.ro ?? null, ve: c0.ve ?? null };
  libre = !!api.pref('libre', false); parejas = !!api.pref('parejas', false);
  const f0 = api.pref('figs', null); figs = { ...FIG0 }; if (f0 && typeof f0 === 'object') PC.forEach(c => { if (FIGURAS.some(x => x.id === f0[c])) figs[c] = f0[c]; });
  nivel = ['facil', 'media', 'dificil'].includes(api.pref('nivel', 'media')) ? api.pref('nivel', 'media') : 'media';
  aplicarTablero();
  const n0 = api.pref('names', {}); nombres = n0 && typeof n0 === 'object' ? { ...n0 } : {};
  zoomN = ZOOMS.includes(+api.pref('zoom', 1)) ? +api.pref('zoom', 1) : 1;
  root.addEventListener('pointerup', dobleToque);
  root.addEventListener('click', clic); root.addEventListener('input', alEscribir); root.addEventListener('change', alCambiar);
  api.barra({ nueva: async () => { if (P && P.phase !== 'over' && !await api.confirmar('¿Abandonar la partida actual?')) return; iniciarPartida(); },
    salir: () => { clearTimeout(timer); clearInterval(ivDado); clearInterval(ivAnim); rodando = false; P = null; api.borrar(); modo = 'setup'; location.hash = '#/cat/tablero'; },
    pausar: () => { clearTimeout(timer); },
    reanudar: () => { if (P && P.phase !== 'over') drive(); },
    config: { valores: () => ({ jug: PC.map(c => [nombres[c] || '', cfgSetup[c] || 'n']), parejas, libre, nivel, velf: api.pref('velf', api.pref('vel', 'normal')), velc: api.pref('velc', api.pref('vel', 'normal')) }), grupos: v => [
      { jugadores: true, clave: 'jug', seccion: 'Jugadores', icono: '👥', colores: PC.map(c => HEX[c]), ph: i => PNAME[PC[i]], minimo: 2, nota: 'El nombre es opcional: sin él se usa el color. Cada ficha lleva el color de su esquina.', marca: i => marcaHtml(figDe(PC[i]), HEX[PC[i]]), pintar: n => pintarMarcas(n),
        boton: { texto: '🎨 Fichas', accion: async (i, vv) => { PC.forEach((c, k) => { nombres[c] = (vv.jug[k][0] || '').slice(0, 14); }); await elegirFigura(i); } } },
      { seccion: 'Reglas', icono: '📏', clave: 'parejas', titulo: 'Por parejas (con 4 jugadores)', opciones: [[true, 'Sí'], [false, 'No']], visible: v.jug.every(j => j[1] !== 'n'), nota: 'Amarillo y Rojo contra Azul y Verde.' },
      { seccion: 'Reglas', clave: 'libre', titulo: 'Salida libre', opciones: [[true, 'Sí'], [false, 'No']] },
      { seccion: 'Dificultad', icono: '🧠', clave: 'nivel', titulo: 'Dificultad de la CPU', opciones: NIVELES, nota: 'Fácil: la CPU juega casi al azar. Media: juega con cabeza, pero se despista. Difícil: calcula riesgos, protege sus fichas, forma barreras y aprovecha cada comida.' },
      { seccion: 'Velocidad', icono: '⏱️', clave: 'velf', titulo: 'Movimiento de las fichas', opciones: [['rapida', 'Rápida'], ['normal', 'Normal'], ['lenta', 'Lenta']] },
      { seccion: 'Velocidad', clave: 'velc', titulo: 'Respuesta de la CPU', opciones: [['rapida', 'Rápida'], ['normal', 'Normal'], ['lenta', 'Lenta']] }],
      aplicar: v => { PC.forEach((c, i) => { cfgSetup[c] = v.jug[i][1] === 'n' ? null : v.jug[i][1]; nombres[c] = v.jug[i][0].slice(0, 14); }); api.setPref('names', nombres); api.setPref('cfg', cfgSetup); libre = !!v.libre; parejas = !!v.parejas; api.setPref('libre', libre); api.setPref('parejas', parejas); nivel = v.nivel; api.setPref('nivel', nivel); api.setPref('velf', v.velf); api.setPref('velc', v.velc); iniciarPartida(); } } });
  api.menu([{ texto: 'Nueva partida', accion: nuevaSetup }, { texto: '🎨 Apariencia', accion: () => asp.abrir() }, { texto: '📖 Reglas', accion: reglas }]);
  const g = api.cargar();
  if (g) { restaurar(g); modo = 'juego'; rJuego(); pintarJuego(); drive(); }
  else { P = null; modo = 'setup'; rSetup(); }
}
export function unmount() {
  clearTimeout(timer); clearInterval(ivDado); clearInterval(ivAnim); timer = ivDado = ivAnim = null; rodando = false; quitarDado();
  if (rootEl) { rootEl.removeEventListener('pointerup', dobleToque); rootEl.removeEventListener('click', clic); rootEl.removeEventListener('input', alEscribir); rootEl.removeEventListener('change', alCambiar); }
  P = null; asp = null;
}

/* ---------- cámara: con zoom el tablero se desplaza solo hacia donde ocurre la acción ---------- */
function enfocar(pts, suave = true) {
  const v = $('#pzView'), t = $('#pzTab'); if (!v || !t || zoom() <= 1 || !pts.length) return;
  const k = t.clientWidth / 190, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2 * k, cy = (Math.min(...ys) + Math.max(...ys)) / 2 * k;
  v.scrollTo({ left: Math.max(0, cx - v.clientWidth / 2), top: Math.max(0, cy - v.clientHeight / 2), behavior: suave ? 'smooth' : 'auto' });
}
function seguir(x, y) {
  const v = $('#pzView'), t = $('#pzTab'); if (!v || !t || zoom() <= 1) return;
  const k = t.clientWidth / 190, px = x * k - v.scrollLeft, py = y * k - v.scrollTop, mx = v.clientWidth * .22, my = v.clientHeight * .22;
  if (px < mx || px > v.clientWidth - mx || py < my || py > v.clientHeight - my) enfocar([[x, y]], false);
}
const ptsJugador = c => { const l = P.pieces[c].map((p, i) => [p, i]).filter(([p]) => p >= 0 && p < 71).map(([p, i]) => pXY(c, p, i)); return l.length ? l : [pXY(c, 0, 0)]; };

/* % de victoria: lo avanzado por cada ficha (casa 0 %, meta 100 %; 4 fichas en meta = 100 % del jugador) y se reparte entre los jugadores hasta sumar 100 % */
function porcentajes() {
  /* Progreso por jugador elevado al cubo: el que va muy por delante se acerca al 100 % y el resto al 0 %. Al terminar la partida, 100 % para el ganador (o su pareja). */
  const o = {};
  if (P.phase === 'over' && P.winner) {
    const gan = P.parejas ? [P.winner, COMPANERO[P.winner]].filter(c => P.order.includes(c)) : [P.winner];
    for (const c of P.order) o[c] = gan.includes(c) ? 100 / gan.length : 0;
    return o;
  }
  const sc = {}; let tot = 0;
  for (const c of P.order) { const v = P.pieces[c].reduce((a, q) => a + (q < 0 ? 0 : Math.min(1, (q + 1) / 72)), 0) / 4; sc[c] = Math.pow(v + 0.06, 3); tot += sc[c]; }
  for (const c of P.order) o[c] = tot ? sc[c] / tot * 100 : 100 / P.order.length;
  return o;
}
function pintarGraf() {
  const g = $('#pzGraf'); if (!g || !P) return;
  const pc = porcentajes(), cs = P.order, R = 34, C = 2 * Math.PI * R, lider = cs.reduce((a, b) => pc[b] > pc[a] ? b : a);
  let ac = 0, arcos = '';
  for (const c of cs) { const l = pc[c] / 100 * C; arcos += `<circle r="${R}" cx="50" cy="50" fill="none" stroke="${HEX[c]}" stroke-width="16" stroke-dasharray="${Math.max(0, l - 1.5)} ${C - Math.max(0, l - 1.5)}" stroke-dashoffset="${-ac}" transform="rotate(-90 50 50)"/>`; ac += l; }
  const nom = c => (P.names && P.names[c]) || PNAME[c];
  g.innerHTML = `<svg viewBox="0 0 100 100" role="img" aria-label="Porcentaje de victoria">${arcos}<text x="50" y="48" text-anchor="middle" font-size="10" font-weight="800" fill="currentColor">${Math.round(pc[lider])}%</text><text x="50" y="59" text-anchor="middle" font-size="6.5" fill="currentColor">${esc(String(nom(lider)).slice(0, 9))}</text></svg>
    <div class="pleg">${cs.map(c => `<div><i style="background:${HEX[c]}"></i>${Math.round(pc[c])}%</div>`).join('')}</div><span class="pgt">% de victoria</span>`;
}
/* Historial: 8 frases en 2 columnas; la que no cabe entera se desplaza hacia la izquierda para leerla y vuelve al inicio */
let logClave = '';
function pintarLog() {
  const ul = $('#pzLog'); if (!ul) return;
  const clave = P.log.slice(0, 4).join('\n'); if (clave === logClave && ul.children.length) return; logClave = clave;
  ul.innerHTML = P.log.slice(0, 4).map(l => `<li><span>${esc(l)}</span></li>`).join('');
  if (document.documentElement.dataset.anim === 'no') return;
  requestAnimationFrame(() => ul.querySelectorAll('li').forEach(li => {
    const sp = li.firstChild, d = sp.scrollWidth - li.clientWidth;
    if (d > 2) { li.classList.add('mq'); li.style.setProperty('--d', d + 'px'); li.style.setProperty('--t', (3 + d / 28).toFixed(1) + 's'); }
  }));
}
/* ---------- flujo de juego (el motor está en reglas.js; aquí van temporizadores y animación) ---------- */
function drive() {
  if (!P || P.phase === 'over' || P.anim || rodando) return;
  const c = actual(P), t = ms => ms * velC();
  clearTimeout(timer);
  if (P.phase === 'pass') timer = setTimeout(() => { if (!P) return; siguiente(P); guardar(); pintarJuego(); drive(); }, 1200 * velF());
  else if (esCPU(P, c) && P.phase === 'roll') timer = setTimeout(iniciarTirada, t(700));
  else if (esCPU(P, c) && P.phase === 'move') timer = setTimeout(() => { if (P && P.phase === 'move') jugarMov(mejorJugada(P)); }, t(650));
}
function iniciarTirada() {
  if (!P || P.phase !== 'roll' || rodando || P.anim) return;
  clearTimeout(timer); rodando = true; api.sonido('dado'); api.vibrar(10);
  const c = actual(P), v = 1 + rnd(6), ms = Math.round(900 * velF());
  pintarJuego();
  if (D3) D3.color(getComputedStyle(rootEl).getPropertyValue('--pz-' + c).trim());
  const fin = () => { rodando = false; if (!P) return; tirar(P, v); guardar(); pintarJuego(); drive(); };
  if (D3) D3.tirar([v], ms).then(fin); else ivDado = setTimeout(() => { ivDado = null; fin(); }, Math.min(ms, 600));
}
function jugarMov(m) {
  if (!P || P.phase !== 'move' || P.anim || !m) return;
  clearTimeout(timer);
  const info = mover(P, m); guardar();
  if (!info) return;
  api.sonido(info.cap ? 'captura' : 'mover'); api.vibrar(info.cap ? 25 : 8);
  if (P.phase === 'over') {
    const humanos = P.order.filter(c => !esCPU(P, c));
    // por parejas gana todo el equipo; si hay humanos en los dos equipos, la partida solo cuenta como jugada
    const gana = c => P.parejas ? equipo(c) === equipo(P.winner) : c === P.winner, eqH = new Set(humanos.map(equipo));
    const res = P.parejas ? (eqH.size === 1 ? (gana(humanos[0]) ? 'victoria' : 'derrota') : 'partida') : humanos.length === 1 ? (gana(humanos[0]) ? 'victoria' : 'derrota') : 'partida';
    api.registrar({ res, variante: P.parejas ? 'Por parejas' : `${P.order.length} jugadores` });
    api.sonido(res === 'derrota' ? 'perder' : 'ganar');
  }
  animar(info, () => { pintarJuego(); drive(); });
}
function animar(info, fin) {
  const pasos = []; if (info.from === -1) pasos.push(0); else for (let p = info.from + 1; p <= info.to; p++) pasos.push(p);
  const k0 = info.c + ',' + info.i;
  P.anim = true; P.ov = { [k0]: info.from };
  if (info.cap) P.ov[info.cap.c + ',' + info.cap.i] = info.cap.p;       // la ficha comida se queda hasta que llega la otra
  const tab = $('#pzTab'); let k = 0;
  enfocar([pXY(info.c, info.from, info.i), pXY(info.c, info.to, info.i)]);
  clearInterval(ivAnim);
  ivAnim = setInterval(() => {
    if (!P) { clearInterval(ivAnim); return; }
    P.ov[k0] = pasos[k]; if (tab) tab.innerHTML = pBoard(); seguir(...pXY(info.c, pasos[k], info.i)); k++;
    if (k >= pasos.length) { clearInterval(ivAnim); ivAnim = null; setTimeout(() => { if (!P) return; P.anim = false; P.ov = null; fin(); }, 120 * velF()); }
  }, Math.max(45, Math.round(110 * velF())));
}

/* ---------- pantallas ---------- */
async function nuevaSetup() {
  if (P && P.phase !== 'over' && !await api.confirmar('¿Abandonar la partida actual?')) return;
  clearTimeout(timer); clearInterval(ivDado); clearInterval(ivAnim); rodando = false; P = null; api.borrar(); modo = 'setup'; rSetup();
}
function rSetup() {
  const n = PC.filter(c => cfgSetup[c]).length;
  rootEl.innerHTML = `
    <p class="note">Elige quién juega con cada color y, si quieres, escribe un nombre. Hacen falta al menos 2 jugadores; varias personas pueden jugar en el mismo dispositivo por turnos.</p>
    ${PC.map(c => `<div class="jugfila" style="--c:var(--pz-${c})"><span class="jf-dot"></span>
      <input class="nom" data-name="${c}" maxlength="14" placeholder="${PNAME[c]}" value="${esc(nombres[c] || '')}" aria-label="Nombre del jugador ${PNAME[c]}">
      <div class="seg">${[['h', 'Persona'], ['c', 'CPU'], ['n', 'Nadie']].map(([t, l]) => `<button class="btn ${(cfgSetup[c] || 'n') === t ? 'on' : ''}" data-cfg="${c},${t}">${l}</button>`).join('')}</div></div>`).join('')}
    <label class="chk"><input type="checkbox" id="pzParejas" ${parejas && n === 4 ? 'checked' : ''} ${n === 4 ? '' : 'disabled'}><span><b>Por parejas</b> (con 4 jugadores): <b>Amarillo y Rojo</b> contra <b>Azul y Verde</b>. No se come al compañero y, cuando uno mete sus 4 fichas, sigue tirando para mover las de su pareja. Gana la pareja que mete las 8.</span></label>
    <label class="chk"><input type="checkbox" id="pzLibre" ${libre ? 'checked' : ''}><span><b>Salida libre</b>: si no tienes ninguna ficha en juego, sales con una ficha con cualquier número (no hace falta un 5). Y si en tu primera tirada sacas un 5, sacas dos fichas de casa.</span></label>
    ${pieMenu({ deshabilitado: n < 2, nota: n < 2 ? 'Elige al menos 2 jugadores.' : '' })}
    <details><summary>Reglas</summary>${listaReglas()}</details>
    <div class="pzv"><div class="pzb">${pBoard(true)}</div></div>`;
}
function listaReglas() {
  return `<ul>
    <li>Sacas ficha de casa con un 5. Si puedes sacar, es obligatorio. Con la opción <b>Salida libre</b> (al crear la partida), si no tienes fichas en juego sales con una ficha con cualquier número, y con un 5 en tu primera tirada sacas dos.</li>
    <li>Con un 6 vuelves a tirar. Si no te quedan fichas en casa, el 6 cuenta 7.</li>
    <li>Tres 6 seguidos: la última ficha movida vuelve a casa (salvo si está en el pasillo).</li>
    <li>Comer una ficha rival te da 20 casillas extra; meter una en meta, 10.</li>
    <li>En los seguros (casillas con estrella) y en las salidas no se come.</li>
    <li>Dos fichas del mismo color forman barrera: nadie puede pasar. Con un 6 debes abrirla.</li>
    <li>A meta se entra con el número exacto. Gana quien mete antes sus 4 fichas.</li>
    <li><b>Por parejas</b> (4 jugadores): Amarillo y Rojo contra Azul y Verde. Al compañero no se le come; quien acaba antes sigue tirando y mueve las fichas de su pareja. Gana la pareja que mete sus 8 fichas.</li>
    <li>Para mover, toca una ficha resaltada <b>o</b> la casilla de destino marcada (si ahí se come una ficha verás un destello).</li>
    <li>En 🎨 Apariencia eliges los colores del tablero (de día y de noche) y el dado; la figura de cada ficha se elige en «Fichas», al configurar la partida, y siempre lleva el color de su esquina. En la vista 2D, un doble toque en el tablero lo amplía (Todo → Grande → Muy grande → Todo) y con zoom se desplaza solo hacia la acción.</li></ul>`;
}
function rJuego() {
  quitarDado();
  rootEl.innerHTML = `
    <div class="pzv" id="pzView"><div class="pzb" id="pzTab" style="width:${zoom() * 100}%"></div></div>
    <div class="pzgrp" data-reparto>
    <div class="pzrow">
      <div class="pcard" role="status" aria-live="polite"><div class="pwho" id="pzWho"><i class="pdot" id="pzDot"></i><span id="pzWhoT"></span></div><div class="msg pact" id="pzMsg"></div><div class="note psub" id="pzSub"></div></div>
      <div class="dadozona" id="pzDado"></div>
    </div>
    <div class="pzrow pzr2"><div class="pgraf" id="pzGraf"></div><ul class="plog" id="pzLog"></ul></div>
    </div>${api.barraHtml()}`;
  iniciarDado();
}
function quitarDado() { tokD++; if (D3) { D3.destruir(); D3 = null; } }
async function iniciarDado() {
  const t = ++tokD, host = $('#pzDado'); if (!host) return;
  const d = await crearDado3D(host, { n: 1, etiqueta: 'Dado: toca para tirar', alClic: () => { if (P && P.phase === 'roll' && !esCPU(P, actual(P))) iniciarTirada(); } });
  if (t !== tokD || !d) { if (d) d.destruir(); return; }
  D3 = d; D3.estilo(asp.valores); if (P) pintarJuego();
}
const humanoMueve = () => !!P && P.phase === 'move' && !esCPU(P, actual(P)) && !P.anim;
function pintarDado(v, c, roda) {
  if (!D3 || roda) return;
  D3.color(getComputedStyle(rootEl).getPropertyValue('--pz-' + c).trim());
  D3.poner([v || null]);
}
function pintarJuego() {
  if (modo !== 'juego' || !P || !$('#pzTab')) return;
  aplicarTablero();
  if (!P.anim) $('#pzTab').innerHTML = pBoard();
  const over = P.phase === 'over', c = over ? P.winner : actual(P), who = nombre(P, c) + (esCPU(P, c) ? ' (CPU)' : '');
  const humano = !over && !esCPU(P, c);
  const tu = humano, nm = k => nombre(P, k), V = (x, y) => tu ? x : y;
  const fc = fichasDe(P, c), cnt = { casa: P.pieces[fc].filter(q => q < 0).length, meta: P.pieces[fc].filter(q => q === 71).length };
  const estado = `Casa ${cnt.casa} · En juego ${4 - cnt.casa - cnt.meta} · Meta ${cnt.meta}`;
  /* Textos de la caja del jugador: son personales (acto, decisión y consecuencia de ESTE jugador), distintos de los del historial */
  const NOTAS = { nomove: V('No tienes jugada posible: pierdes el turno.', 'No tiene jugada posible: pierde el turno.'), premio: V(`No puedes contar ${P.noteN} con ninguna ficha: pierdes el premio.`, `No puede contar ${P.noteN} con ninguna ficha: pierde el premio.`),
    nolibre: V('No puedes sacar otra ficha de casa.', 'No puede sacar otra ficha de casa.'), sext6casa: V('Tercer 6 seguido: tu última ficha vuelve a casa.', 'Tercer 6 seguido: su última ficha vuelve a casa.'), sext6turno: V('Tercer 6 seguido: pierdes el turno.', 'Tercer 6 seguido: pierde el turno.') };
  const e = P.efecto;
  const EFECTO = !e ? '' : e.k === 'cap' ? V(`Has comido a ${nm(e.r)}: +20.`, `Ha comido a ${nm(e.r)}: +20.`) : e.k === 'meta' ? V('Has metido una ficha en meta: +10.', 'Ha metido una ficha en meta: +10.') : e.k === 'pasillo' ? V('Tu ficha entra en el pasillo de meta.', 'Su ficha entra en el pasillo de meta.')
    : e.k === 'segura' ? V('Tu ficha está a salvo en una casilla segura.', 'Su ficha está a salvo en una casilla segura.') : e.k === 'salida' ? V(`Tu ficha pasa por la salida de ${nm(e.r)}.`, `Su ficha pasa por la salida de ${nm(e.r)}.`) : e.k === 'barrera' ? V('Has formado una barrera.', 'Ha formado una barrera.') : e.k === 'casa' ? V('Has sacado una ficha de casa.', 'Ha sacado una ficha de casa.') : '';
  let pista = '';
  if (humano && P.phase === 'move') { const mc = P.moves.find(m => m.cap), mm = P.moves.some(m => m.to === 71), ms = P.moves.some(m => m.from === -1); pista = mc ? ` · puedes comer a ${nm(mc.cap.c)}` : mm ? ' · puedes llegar a meta' : ms ? ' · puedes sacar ficha' : ''; }
  const base = P.kind === 'libre' ? (P.step ? `Salida libre: con el ${P.step} sacas ficha.` : 'Segunda salida: saca otra ficha.') : P.kind === 'bonus' ? `Premio: cuenta ${P.step}.` : P.step === 7 ? 'El 6 cuenta 7.' : `Mueve ${P.step}.`;
  const acc = over ? (P.parejas ? V(`¡Ganáis con ${nm(COMPANERO[P.winner])}!`, `¡Ganan ${nombreEquipo(P, P.winner)}!`) : V('¡Has ganado la partida!', '¡Ha ganado la partida!'))
    : rodando ? 'Tira…' : P.phase === 'pass' ? (NOTAS[P.noteK] || P.note) : P.phase === 'roll' ? (esCPU(P, c) ? 'Va a tirar…' : 'Tu turno: tira el dado.') : (esCPU(P, c) ? 'Está pensando…' : 'Toca una ficha resaltada.');
  const sub = over || rodando ? '' : P.phase === 'move' ? (humano ? base + pista : (P.kind === 'die' ? `Ha sacado ${P.die}.` : base)) : P.phase === 'roll' ? (EFECTO || estado) : P.phase === 'pass' ? EFECTO : '';
  if (!rodando) pintarDado(P.die, c, false);
  $('#pzWhoT').textContent = who; $('#pzDot').style.background = `var(--pz-${c})`; $('.pzrow').style.setProperty('--pz-t', `var(--pz-${c})`);
  const m = $('#pzMsg'); m.textContent = acc; m.className = 'msg pact' + (over ? ' win' : '');
  $('#pzSub').textContent = sub;
  if (D3) D3.activar(humano && P.phase === 'roll' && !rodando && !P.anim, 'Toca el dado para tirar');
  pintarLog(); pintarGraf();
  const clave = `${P.turn}|${P.phase}|${P.step}|${P.order.length}`;
  if (!P.anim && !over && clave !== ultFoco) {
    ultFoco = clave;
    if (P.phase === 'move' && humano && ptsMov.length) enfocar(ptsMov);
    else if (P.phase === 'roll') enfocar(ptsJugador(c));
  }
}

/* ---------- tablero SVG ---------- */
const posVis = (c, i) => (P.ov && P.ov[c + ',' + i] !== undefined ? P.ov[c + ',' + i] : P.pieces[c][i]);
const estrellaPts = (x, y, R, r) => Array.from({ length: 10 }, (_, k) => { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r : R; return (x + Math.cos(a) * q).toFixed(2) + ',' + (y + Math.sin(a) * q).toFixed(2); }).join(' ');
// Colores del tablero (paleta estándar de día y noche) → variables CSS; las fichas llevan siempre el color de su esquina
const mezcla = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
function aplicarTablero() {
  const r = rootEl; if (!r || !asp) return;
  const p = PALETAS_DN.find(x => x.id === asp.valores.tablero) || PALETAS_DN[0], [acc, bg] = p.sw;
  const v = p.modo === 'oscuro' ? { bg: mezcla(bg, acc, .1), cell: mezcla(bg, acc, .28), line: mezcla(bg, acc, .6), star: acc, ink: '#EEF2FF' }
    : { bg, cell: mezcla(bg, '#ffffff', .7), line: mezcla(acc, bg, .45), star: mezcla(acc, bg, .2), ink: mezcla(acc, '#000000', .6) };
  for (const k in v) r.style.setProperty('--pz-' + k, v[k]);
  PC.forEach(c => r.style.setProperty('--pz-' + c, HEX[c]));
  if (p.modo === 'oscuro') r.dataset.noche = '1'; else delete r.dataset.noche;   // modo noche: toques de neón (CSS)
}
async function elegirFigura(i) {
  const c = PC[i], r = await elegirFichaComun({ api, titulo: `Ficha de ${esc(nombres[c] || PNAME[c])}`, figs: FIGURAS, fig: figDe(c), col: null, hexFijo: HEX[c] });
  if (!r) return; figs[c] = r.fig; api.setPref('figs', figs);
}
const hexDe = c => HEX[c];
let refTimer = 0;
const refrescar = () => { clearTimeout(refTimer); refTimer = setTimeout(() => { if (!rootEl) return; if (P) pintarJuego(); else { const t = rootEl.querySelector('.pzb'); if (t) t.innerHTML = pBoard(true); } }, 30); };
function ficha(_f, c, x, y, r) {
  const url = figuraTintada(figDe(c), hexDe(c), refrescar);
  if (url) { const w = r * 2.5; return `<ellipse cx="${x}" cy="${y + r * .95}" rx="${r * .8}" ry="${r * .22}" fill="#000" opacity=".22"/><image href="${url}" x="${(x - w / 2).toFixed(2)}" y="${(y - w * .62).toFixed(2)}" width="${w.toFixed(2)}" height="${w.toFixed(2)}" preserveAspectRatio="xMidYMid meet" class="fch" style="pointer-events:none;--g:var(--pz-${c})"/>`; }
  return `<circle cx="${x}" cy="${y}" r="${r}" style="fill:var(--pz-${c})" stroke="rgba(0,0,0,.55)" stroke-width=".8" stroke-linejoin="round"/>`;      // mientras se tiñe la figura
}
// Pastilla con el nombre del jugador, pegada al borde de su casa (arriba las de arriba, abajo las de abajo)
function pastilla(c, hx, hy, texto) {
  const t = texto.length > 12 ? texto.slice(0, 11) + '…' : texto, w = Math.min(44, Math.max(26, t.length * 3.6 + 11)), h = 9.5, r = 4, x = hx + 40 - w / 2, arriba = hy < 50;
  const y = arriba ? hy + 4 : hy + 76 - h;
  const d = arriba ? `M${x},${y}h${w}v${h - r}a${r},${r} 0 0 1 ${-r},${r}h${-(w - 2 * r)}a${r},${r} 0 0 1 ${-r},${-r}z` : `M${x},${y + h}h${w}v${-(h - r)}a${r},${r} 0 0 0 ${-r},${-r}h${-(w - 2 * r)}a${r},${r} 0 0 0 ${-r},${r}z`;
  return `<path d="${d}" fill="#141B3A" fill-opacity=".86" stroke="var(--pz-${c})" stroke-width=".9"/><text x="${hx + 40}" y="${y + h / 2 + 2.1}" text-anchor="middle" font-size="5.8" font-weight="800" fill="#fff" style="font-family:Nunito,sans-serif">${esc(t)}</text>`;
}
let uidTab = 0;
function pBoard(preview) {
  const U = ++uidTab;
  const cur = P && P.phase !== 'over' ? actual(P) : null, human = !!P && P.phase === 'move' && !esCPU(P, cur) && !P.anim, f = 0;
  let s = `<svg class="pzs" viewBox="0 0 190 190" role="img" aria-label="Tablero de parchís"><defs><clipPath id="cl${U}"><rect width="8.8" height="8.8" rx="2.2"/></clipPath><clipPath id="cc${U}"><rect width="72" height="72" rx="14"/></clipPath></defs><rect class="bg" width="190" height="190"/>`;
  // casas pequeñas y discretas: el protagonismo es del recorrido
  for (const c of PC) {
    const [hx, hy] = PHOUSE[c], cf = P ? P.cfg[c] : cfgSetup[c], on = !!cf;
    const etiqueta = on ? ((P ? P.names[c] : nombres[c]) || (cf === 'c' ? 'CPU' : 'Persona')) : '';
    s += `<g opacity="${on ? 1 : .3}"><g transform="translate(${hx + 4} ${hy + 4})" clip-path="url(#cc${U})"><image href="img/partxis/casa-${{am:'amarillo',az:'azul',ro:'rojo',ve:'verde'}[c]}.webp" width="72" height="72"/></g>
      ${cur === c ? `<rect class="turn" x="${hx + 4}" y="${hy + 4}" width="72" height="72" rx="14" fill="none" stroke-width="2.4" style="stroke:var(--pz-${c})"/>` : ''}
      ${on ? pastilla(c, hx, hy, etiqueta) : ''}</g>`;
  }
  // recorrido: casillas grandes, redondeadas y llamativas
  for (let n = 1; n <= 68; n++) {
    const [r, c] = PTRACK[n], st = PC.find(k => PSTART[k] === n), x = c * 10, y = r * 10;
    const nom = { am: 'amarillo', az: 'azul', ro: 'rojo', ve: 'verde' };
    const ENT = { 68: 'amarillo', 17: 'azul', 34: 'rojo', 51: 'verde' };
    const seg = !st && !ENT[n] && PSAFE.has(n);   // casilla segura turquesa: se tiñe con el color del tablero (día/noche)
    const img = st ? 'salida-color-' + nom[st] : ENT[n] ? 'segura-pasillo-' + ENT[n] : PSAFE.has(n) ? 'casilla-segura-turquesa' : 'casilla-piedra-' + (1 + (n % 2));
    s += `<g transform="translate(${x + .6} ${y + .6})"><g clip-path="url(#cl${U})" style="isolation:isolate">${seg ? '<rect width="8.8" height="8.8" style="fill:var(--pz-star)"/>' : ''}<image href="img/partxis/${img}.webp" width="8.8" height="8.8"${seg ? ' style="filter:grayscale(1) contrast(1.25) brightness(1.15);mix-blend-mode:hard-light"' : ''}/>${st || PSAFE.has(n) ? '' : '<rect class="veil" width="8.8" height="8.8"/>'}</g><rect class="celb" width="8.8" height="8.8" rx="2.2" fill="none" stroke-width=".5"/></g>`;
  }
  for (const c of PC) for (let k = 1; k <= 7; k++) { const [r, cc] = PCORR(c, k); s += `<g transform="translate(${cc * 10 + .6} ${r * 10 + .6})" clip-path="url(#cl${U})"><image href="img/partxis/pasillo-${{am:'amarillo',az:'azul',ro:'rojo',ve:'verde'}[c]}.webp" width="8.8" height="8.8"/></g>`; }
  s += `<image href="img/partxis/centro-meta.webp" x="80" y="80" width="30" height="30"/>`;
  if (!P) return s + '</svg>';
  ptsMov = [];
  const mvSet = new Set(human ? P.moves.map(m => m.c + m.i) : []);
  if (human) {           // casillas de destino: ficha fantasma + anillo giratorio (+💥 si se come)
    const seen = new Set();
    for (const m of P.moves) {
      const key = m.c + m.to; ptsMov.push(pXY(m.c, m.from, m.i), pXY(m.c, m.to, m.i));
      if (seen.has(key)) continue; seen.add(key);
      const [x, y] = pXY(m.c, m.to, m.i);
      s += `<g data-dest="${m.to}" style="cursor:pointer"><circle class="dst" cx="${x}" cy="${y}" r="6.3" style="stroke:var(--pz-${m.c});fill:var(--pz-${m.c});fill-opacity:.18"/><g opacity=".5">${ficha(f, m.c, x, y, m.to === 71 ? 3 : 4.2)}</g>
        ${m.cap ? `<image href="img/partxis/icono-captura.webp" x="${x + 1.5}" y="${y - 10}" width="9" height="9" style="pointer-events:none"/>` : ''}<circle cx="${x}" cy="${y}" r="8" fill="transparent"/></g>`;
    }
  }
  // fichas: dos en la misma casilla se dibujan una al lado de la otra
  const grp = {}, list = [];
  for (const c of P.order) P.pieces[c].forEach((_, i) => {
    const p = posVis(c, i);
    if (p >= 0 && p < 71) { const k = pKey(c, p); grp[k] = grp[k] || []; list.push({ c, i, p, k, n: grp[k].length }); grp[k].push(1); }
    else { const [x, y] = pXY(c, p, i); list.push({ c, i, p, x, y }); }
  });
  list.forEach(o => { if (o.k) { const [x, y] = pXY(o.c, o.p, o.i), two = grp[o.k].length === 2; o.x = x + (two ? (o.n ? 3.3 : -3.3) : 0); o.y = y; o.two = two; } });
  list.sort((a, b) => mvSet.has(a.c + a.i) - mvSet.has(b.c + b.i));
  for (const o of list) {
    const mv = mvSet.has(o.c + o.i), r = o.p === 71 ? 3 : o.p === -1 ? 5.1 : o.two ? 3.3 : 4.6;
    s += `<g ${mv ? `data-pc="${o.c},${o.i}" style="cursor:pointer"` : ''}>${mv ? `<circle class="mv" cx="${o.x}" cy="${o.y}" r="${r + 2.2}"/>` : ''}${ficha(f, o.c, o.x, o.y, r)}${mv ? `<circle cx="${o.x}" cy="${o.y}" r="${r + 3.5}" fill="transparent"/>` : ''}</g>`;
  }
  return s + '</svg>';
}

/* ---------- entrada ---------- */
function alCambiar(e) {
  if (e.target.id === 'pzLibre') { libre = e.target.checked; api.setPref('libre', libre); }
  if (e.target.id === 'pzParejas') { parejas = e.target.checked; api.setPref('parejas', parejas); }
}
function alEscribir(e) {
  const c = e.target.dataset && e.target.dataset.name; if (!c) return;
  nombres[c] = e.target.value.slice(0, 14); api.setPref('names', nombres);
}
// Doble toque en el tablero (vista 2D): Todo → Grande → Muy grande → Todo
let ultToque = null;
function dobleToque(e) {
  if (!P || !e.target.closest('#pzView') || e.target.closest('[data-pc],[data-dest]')) return;
  const ahora = Date.now(), u = ultToque; ultToque = { t: ahora, x: e.clientX, y: e.clientY };
  if (!u || ahora - u.t > 380 || Math.hypot(e.clientX - u.x, e.clientY - u.y) > 34) return;
  ultToque = null; zoomN = ZOOMS[(ZOOMS.indexOf(zoomN) + 1) % ZOOMS.length]; api.setPref('zoom', zoomN);
  const t = $('#pzTab'); if (t) t.style.width = zoom() * 100 + '%';
  api.aviso(zoomN === 1 ? 'Tablero: Todo' : zoomN === 1.4 ? 'Tablero: Grande' : 'Tablero: Muy grande');
  ultFoco = ''; pintarJuego();
}
function clic(e) {
  const pc = e.target.closest('[data-pc]');
  if (pc && P && P.phase === 'move' && !esCPU(P, actual(P)) && !P.anim) { const [c, i] = pc.dataset.pc.split(','), m = P.moves.find(m => m.c === c && m.i === +i); if (m) jugarMov(m); return; }
  const ds = e.target.closest('[data-dest]');
  if (ds && P && P.phase === 'move' && !esCPU(P, actual(P)) && !P.anim) { const m = P.moves.find(m => m.to === +ds.dataset.dest); if (m) jugarMov(m); return; }
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.cfg) { const [c, t] = b.dataset.cfg.split(','); cfgSetup[c] = t === 'n' ? null : t; api.setPref('cfg', cfgSetup); return rSetup(); }
  if (b.dataset.vel) { api.setPref('vel', b.dataset.vel); return modo === 'setup' ? rSetup() : pintarJuego(); }
  const ac = b.dataset.ac;
  if (ac === 'start') {
    if (PC.filter(c => cfgSetup[c]).length < 2) return;
    iniciarPartida();
  } else if (ac === 'setup') nuevaSetup();
  else if (ac === 'aspecto') asp.abrir(); else if (ac === 'reglas') reglas();
}
function iniciarPartida() {
  const nm = {}; PC.forEach(c => { if (cfgSetup[c] && nombres[c] && nombres[c].trim()) nm[c] = nombres[c].trim().slice(0, 14); });
  clearTimeout(timer); clearInterval(ivDado); clearInterval(ivAnim); rodando = false;
  P = nuevaPartida(cfgSetup, nm, { salidaLibre: libre, parejas: parejas && PC.every(c => cfgSetup[c]), nivel }); P.anim = false; modo = 'juego'; ultFoco = ''; guardar(); rJuego(); pintarJuego(); drive();
}
function reglas() { api.modal('Partxis', listaReglas()); }
