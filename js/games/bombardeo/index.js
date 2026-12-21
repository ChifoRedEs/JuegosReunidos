import { mk, mkPon, mkAcc } from '../../core/marcador.js';
import { $, fmtTiempo } from '../../core/dom.js';
import { Cronometro } from '../../core/cronometro.js';
import { grupoTableroDN, grupoFondo, modoOscuro } from '../../core/aspectos.js';
import { NIVELES, LIMITES, maxMinas, medidas, nuevo, abrir, acorde, bandera, pista as pistaMotor, banderas, crearCache, crearMinasLogicas } from './motor.js';

const LVL = { facil: 'Fácil', medio: 'Medio', dificil: 'Difícil', personal: 'Editar' };
const RETO = 'medio';
const IMG = n => `<img class="em" src="img/bombardeo/${n}.webp" alt="" draggable="false">`;
let S = null, nivel = 'medio', api = null, asp = null, root = null, crono = null, cel = [], cache = crearCache(), modo = 'abrir', pst = null, pstT = null, press = null, onKey = null, pulsando = false, ultLargo = 0;

/* ---------- Apariencia · Tableros (fondo + Área de las casillas, de día y de noche) ----------
   Cada tablero = un fondo (img/cartas/tapetes/bombardeo-<id>[-noche].webp) + un Área (img/bombardeo/area/<área>[-noche].webp).
   El día/noche lo marca el modo de la app. El fondo y el Área son grupos ocultos que se rellenan solos al elegir el tablero (sinc). */
const TABLEROS = [['campo', 'Campo', 'cesped'], ['desierto', 'Desierto', 'arena'], ['volcanico', 'Volcán', 'rocas'], ['isla', 'Isla', 'playa'], ['puerto', 'Puerto', 'tablas'], ['ruinas', 'Ruinas', 'musgo'], ['alpes', 'Alpes', 'nieve']];
const AREA_DE = Object.fromEntries(TABLEROS.map(([id, , ar]) => [id, ar]));
const grupoTablerosBm = () => ({ clave: 'tableros', titulo: 'Tableros', icono: '🗺️', ventana: true, forma: 'tapete', def: 'azar', opciones: [
  { id: 'azar', nombre: 'Aleatorio', azar: true, icono: '🎲' }, ...TABLEROS.map(([id, nombre]) => ({ id, nombre, img: `img/bombardeo/mini-${id}.webp` }))] });
const grupoArea = () => ({ clave: 'area', titulo: 'Área', oculto: true, forma: 'figura', def: 'cesped',
  opciones: TABLEROS.flatMap(([, , ar]) => [ar, ar + '-noche'].map(id => ({ id, nombre: id, img: `img/bombardeo/area/${id}.webp` }))) });
// Pone el fondo y el Área que corresponden al tablero elegido y al modo (día / noche)
function sinc() {
  if (!asp || !root) return;
  const b = asp.valores.tableros; if (!AREA_DE[b]) return;
  const n = modoOscuro() ? '-noche' : '', t = `t-bombardeo-${b}${n}`, ar = AREA_DE[b] + n;
  if (asp.valores.tapete !== t) asp.elegir('tapete', t);
  if (asp.valores.area !== ar) asp.elegir('area', ar);
  root.dataset.bm = b; root.dataset.bmn = n ? '1' : '';
}

/* ---------- validación / resumen ---------- */
export function validar(d) {
  if (!d || typeof d !== 'object' || !Object.hasOwn(LVL, d.nivel)) return null;
  const c = medidas(d.nivel, d), N = c.w * c.h;
  if (d.nivel === 'personal' && (c.w !== d.w || c.h !== d.h || c.m !== d.m)) return null;
  if (!Array.isArray(d.rev) || d.rev.length !== N || !d.rev.every(v => v === 0 || v === 1 || v === 2)) return null;
  let minas = null;
  if (d.minas != null) {
    if (!Array.isArray(d.minas) || d.minas.length !== c.m || !d.minas.every(i => Number.isInteger(i) && i >= 0 && i < N) || new Set(d.minas).size !== c.m) return null;
    minas = d.minas.slice().sort((a, b) => a - b);
  } else if (d.rev.some(v => v !== 0)) return null;
  const fin = d.fin === 'gana' || d.fin === 'pierde' ? d.fin : null;
  if (minas && !fin && minas.some(i => d.rev[i] === 1)) return null;
  if (fin && !minas) return null;
  return { nivel: d.nivel, w: c.w, h: c.h, m: c.m, minas, rev: d.rev.slice(), fin, boom: Number.isInteger(d.boom) && d.boom >= -1 && d.boom < N ? d.boom : -1,
    t: Number.isInteger(d.t) && d.t >= 0 ? d.t : 0, pistas: Number.isInteger(d.pistas) && d.pistas >= 0 ? d.pistas : 0, reg: !!d.reg,
    sa: !!d.sa, reto: typeof d.reto === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.reto) ? d.reto : null };
}
export const migrarV1 = d => d;
export function resumen(d) {
  const nom = (d.reto ? '📅 Reto · ' : '') + (d.nivel === 'personal' ? `${d.w}×${d.h} · ${d.m} minas` : LVL[d.nivel]);
  if (d.fin) return { texto: `${nom} · ${d.fin === 'gana' ? '¡Ganaste!' : 'Boom'}`, fin: true };
  const a = d.rev.filter(v => v === 1).length, total = d.w * d.h - d.m;
  return { texto: `${nom} · ${Math.round(a / total * 100)}% despejado`, fin: false };
}

/* ---------- ciclo de vida ---------- */
export async function mount(r, a) {
  api = a; root = r; modo = 'abrir'; pst = null; press = null; pulsando = false;
  const gF = { ...grupoFondo('#bmTab'), oculto: true, def: 't-bombardeo-campo' };
  asp = api.aspecto([grupoTablerosBm(), gF, { ...grupoTableroDN(), oculto: true }, grupoArea()],
    () => { sinc(); cel.forEach(b => { b.dataset.k = ''; }); pintar(); });
  sinc();
  await api.css(new URL('./bombardeo.css', import.meta.url));
  const g = api.cargar();
  nivel = g ? g.nivel : (Object.hasOwn(LVL, api.pref('nivel', 'medio')) ? api.pref('nivel', 'medio') : 'medio');
  S = g ? { ...g } : { ...nuevo(nivel, dims()), nivel, t: 0, pistas: 0, reg: false, sa: api.pref('sa', true) };
  cache = crearCache();
  root.innerHTML = `<div id="bmReto"></div>
    ${mk([{ id: 'bmMinas', l: 'Bombas', v: '0' }, { id: 'bmBan', l: 'Banderas', v: '0' }, { id: 'bmT', l: 'Tiempo', v: '0:00' }])}
    <div class="bm" id="bmTab" role="group" aria-label="Campo de minas"></div>
    <div class="msg" id="bmMsg" role="status" aria-live="polite"></div>
    ${mkAcc([{ ac: 'abrir', ic: '👆', t: 'Abrir', pr: false }, { ac: 'bandera', ic: '🚩', t: 'Bandera', pr: false }, { ac: 'pista', ic: '💡', t: 'Pista' }], 'bmAcc')}${api.barraHtml()}`;
  $('#bmAcc').addEventListener('click', e => { const b = e.target.closest('[data-ac]'); if (!b) return; e.stopPropagation(); if (b.disabled) return; const id = b.dataset.ac; if (id === 'pista') pista(); else { modo = id; pintar(); } });
  root.addEventListener('click', clic);
  const tab = $('#bmTab');
  tab.addEventListener('pointerdown', pDown); tab.addEventListener('pointerup', pUp); tab.addEventListener('pointercancel', pCancel); tab.addEventListener('pointerleave', pCancel);
  // El menú contextual (clic derecho de ratón) pone/quita la bandera. En pantalla táctil la pulsación larga ya la gestiona pDown: se ignora aquí el contextmenu que el móvil lanza a la vez (si no, quitaba la bandera recién puesta).
  tab.addEventListener('contextmenu', e => { e.preventDefault(); if (pulsando || Date.now() - ultLargo < 1500 || e.pointerType === 'touch') return; const b = e.target.closest('.bc'); if (b) accion(+b.dataset.i, 'bandera'); });
  onKey = teclado; tab.addEventListener('keydown', onKey);
  api.barra({ nueva: () => nueva(S.nivel),
    salir: () => { location.hash = '#/cat/logica'; },
    crono: () => crono,
    config: { valores: () => { const dd = S.nivel === 'personal' ? { w: S.w, h: S.h, m: S.m } : dims(); const m = medidas('personal', dd); return { nivel: S.nivel, sa: !!api.pref('sa', true), w: m.w, h: m.h, dens: [10, 15, 20, 25, 30].reduce((a, p) => Math.abs(p - 100 * m.m / (m.w * m.h)) < Math.abs(a - 100 * m.m / (m.w * m.h)) ? p : a, 15) }; }, grupos: v => [{ clave: 'nivel', titulo: 'Dificultad', opciones: Object.entries(LVL).map(([k, l]) => [k, `${l}${NIVELES[k] ? ` ${NIVELES[k].w}×${NIVELES[k].h}` : ''}`]) }, { clave: 'w', titulo: 'Ancho', desplegable: true, visible: v.nivel === 'personal', opciones: [5, 8, 10, 12, 14, 16, 18, 20].map(x => [x, String(x)]) }, { clave: 'h', titulo: 'Alto', desplegable: true, visible: v.nivel === 'personal', opciones: [5, 8, 10, 12, 16, 20, 24].map(x => [x, String(x)]) }, { clave: 'dens', titulo: 'Minas', desplegable: true, visible: v.nivel === 'personal', opciones: [[10, 'Pocas'], [15, 'Normal'], [20, 'Muchas'], [25, 'Muchísimas'], [30, 'Máximo']] }, { clave: 'sa', titulo: 'Tipo de campo', nota: 'Sin adivinar: el campo siempre se puede despejar con lógica, sin arriesgar. Clásicos: puede que alguna vez haya que adivinar.', opciones: [[true, '🧠 Sin adivinar'], [false, '🎲 Clásicos']] }], aplicar: v => { api.setPref('sa', v.sa); if (v.nivel === 'personal') api.setPref('dims', medidas('personal', { w: v.w, h: v.h, m: Math.max(1, Math.min(maxMinas(v.w, v.h), Math.round(v.w * v.h * v.dens / 100))) })); nueva(v.nivel, true); } } });
  api.menu([{ texto: 'Nueva partida', accion: () => nueva(S.nivel) }, { texto: '📅 Reto del día', accion: () => nueva(RETO, false, true) }, { texto: '🎨 Apariencia', accion: () => asp.abrir() }, { texto: '📖 Reglas', accion: reglas }]);
  crono = new Cronometro(() => { if (S) { S.t = crono.s; pintarTiempo(); if (crono.s % 15 === 0) guardar(); } });
  construir(); arrancar(); pintar();
}
export function unmount() {
  if (S && crono) { S.t = crono.s; guardar(); }
  if (crono) crono.detener();
  clearTimeout(pstT); clearTimeout(press && press.lp);
  if (root) root.removeEventListener('click', clic);
  S = null; crono = null; cel = []; asp = null; press = null;
}
function arrancar() { crono.s = S.t; if (S.minas && !S.fin) crono.iniciar(); else crono.detener(); }

/* ---------- partida ---------- */
const hayProgreso = () => S && S.minas && !S.fin;
// Medidas del tablero personalizado (preferencia)
function dims() { const p = api.pref('dims', null); return p && typeof p === 'object' ? p : { w: 10, h: 12, m: 18 }; }
async function nueva(niv, forzar = false, reto = false) {
  if (reto && S && S.reto === api.reto.fecha()) { api.aviso(S.fin ? 'Ya has jugado el reto de hoy' : 'Ya estás jugando el reto de hoy'); return; }
  if (reto && api.reto.hecho()) { api.aviso('Ya has completado el reto de hoy'); return; }
  if (!forzar && hayProgreso() && !await api.confirmar('¿Empezar una partida nueva? Perderás la actual.')) return;
  nivel = niv; if (!reto) api.setPref('nivel', niv);
  if (crono) crono.detener();
  if (asp) { asp.sortear(); sinc(); }   // «Aleatorio»: un tablero distinto en cada partida nueva
  S = { ...nuevo(niv, dims()), nivel: niv, t: 0, pistas: 0, reg: false, sa: reto ? true : api.pref('sa', true), reto: reto ? api.reto.fecha() : null }; cache = crearCache(); pst = null;
  if (reto) {                                       // el reto: minas fijas para todos y se empieza abriendo el centro
    const centro = (S.h >> 1) * S.w + (S.w >> 1);
    S.minas = api.reto.generar(() => crearMinasLogicas(S.w, S.h, S.m, centro, 60000).minas);
    abrir(S, centro, cache);
  }
  crono = new Cronometro(crono.alTick, 0); construir(); arrancar(); pintar(); guardar();
}
function guardar() { if (!S) return; const d = { nivel: S.nivel, minas: S.minas, rev: S.rev, fin: S.fin, boom: S.boom, t: S.t, pistas: S.pistas, reg: S.reg, sa: !!S.sa, reto: S.reto || null, ...(S.nivel === 'personal' ? { w: S.w, h: S.h, m: S.m } : {}) }; const r = resumen({ ...d, w: S.w, h: S.h, m: S.m }); api.guardar(d, r.texto, r.fin); }
function accion(i, tipo) {
  if (!S || S.fin) return;
  const sinMinas = !S.minas;
  let hizo = false;
  if (tipo === 'bandera') hizo = bandera(S, i);
  else if (S.rev[i] === 1) hizo = acorde(S, i, cache);
  else if (S.rev[i] === 0) hizo = abrir(S, i, cache);
  if (!hizo) { if (tipo !== 'bandera') api.sonido('error'); return; }
  if (sinMinas && S.minas) { crono.iniciar(); }
  pst = null;
  api.sonido(tipo === 'bandera' ? 'click' : 'mover'); api.vibrar(tipo === 'bandera' ? 15 : 6);
  if (S.fin && !S.reg) {
    S.reg = true; crono.detener(); S.t = crono.s;
    api.registrar({ res: S.fin === 'gana' ? 'victoria' : 'derrota', tiempo: S.t, variante: S.reto ? 'Reto del día' : S.nivel === 'personal' ? `${S.w}×${S.h} · ${S.m} minas` : LVL[S.nivel], limpio: S.pistas === 0 });
    if (S.reto && S.fin === 'gana' && api.reto.completar(S.reto)) setTimeout(() => api.aviso('📅 ¡Reto del día completado!'), 300);
    api.sonido(S.fin === 'gana' ? 'ganar' : 'perder'); api.vibrar(S.fin === 'gana' ? [60, 40, 60] : [120]);
  }
  pintar(); guardar();
}
function pista() {
  if (!S || S.fin) return;
  const p = pistaMotor(S, cache); if (!p) { api.aviso('No hay nada que sugerir'); return; }
  S.pistas++; pst = p; clearTimeout(pstT); pstT = setTimeout(() => { pst = null; if (S) pintar(); }, 4500);
  api.sonido('ok'); pintar(); guardar();
}

/* ---------- pintado ---------- */
function construir() {
  const tab = $('#bmTab'); tab.style.setProperty('--w', S.w);
  tab.innerHTML = Array.from({ length: S.w * S.h }, (_, i) => `<button type="button" class="bc h" data-i="${i}" aria-label="Fila ${(i / S.w | 0) + 1}, columna ${i % S.w + 1}, oculta"></button>`).join('');
  cel = [...tab.children];
}
function pintarTiempo() { if (S) mkPon('bmT', fmtTiempo(S.t)); }
function pintar() {
  if (!S) return;
  const N = S.minas ? cache.get(S) : null, fin = S.fin;
  for (let i = 0; i < cel.length; i++) {
    const v = S.rev[i], esM = N && N.esM[i], num = N ? N.num[i] : 0;
    let cls = 'bc', html = '', lab = 'oculta';
    if (v === 1) {
      cls += ' r'; if (esM) { cls += i === S.boom ? ' boom' : ''; html = IMG(i === S.boom ? 'explosion' : 'bomba'); lab = 'mina'; }
      else if (num) { cls += ' n' + num; html = num; lab = String(num); } else lab = 'vacía';
    } else if (v === 2) {
      if (fin === 'pierde' && !esM) { cls += ' h mal'; html = IMG('errada'); lab = 'bandera errónea'; }
      else { cls += ' h'; html = IMG('bandera'); lab = 'bandera'; }
    } else if (fin === 'pierde' && esM) { cls += ' r'; html = IMG('bomba'); lab = 'mina'; }
    else cls += ' h';
    if (v === 1 && !esM && !num) cls += ' vac';
    if (pst && pst.i === i) cls += ' pst' + (pst.tipo === 'mina' ? ' mina' : '');
    const key = cls + '|' + html; const b = cel[i];
    if (b.dataset.k !== key) { b.dataset.k = key; b.className = cls; b.innerHTML = html; b.setAttribute('aria-label', `Fila ${(i / S.w | 0) + 1}, columna ${i % S.w + 1}, ${lab}`); }
  }
  $('#bmTab').classList.toggle('fin', !!fin);
  pintarReto();
  mkPon('bmMinas', S.m); mkPon('bmBan', banderas(S));
  pintarTiempo();
  { const pad = $('#bmAcc'); for (const k of ['abrir', 'bandera']) { const b = pad.querySelector(`[data-ac="${k}"]`); b.classList.toggle('on', modo === k); b.setAttribute('aria-pressed', String(modo === k)); } pad.querySelector('[data-ac="pista"]').disabled = !!fin; }
  const m = $('#bmMsg'); m.className = 'msg' + (fin === 'gana' ? ' win' : fin === 'pierde' ? ' err' : '');
  m.textContent = fin === 'gana' ? `¡Despejado en ${fmtTiempo(S.t)}!` : fin === 'pierde' ? '¡Boom! Pulsa Nueva partida para jugar otra vez.' : pst ? (pst.tipo === 'mina' ? 'Pista: aquí hay una mina.' : 'Pista: esta casilla es segura.') : modo === 'abrir' ? 'Toca para abrir · mantén pulsado para poner bandera.' : 'Toca para poner bandera · mantén pulsado para abrir.';
}

function pintarReto() {
  const r = $('#bmReto'); if (!r || !S) return;
  const hoy = api.reto.fecha(), hecho = api.reto.hecho(), jugando = S.reto === hoy && !S.fin, k = `${hoy}|${hecho}|${jugando}`;
  if (r.dataset.k === k) return; r.dataset.k = k;
  r.innerHTML = `<div class="reto ${hecho ? 'hecho' : ''}"><span>${hecho ? '✅' : '📅'}</span><div><b>Reto del día · ${api.reto.texto(hoy)}</b>${hecho ? 'Completado. Vuelve mañana para otro.' : jugando ? 'Estás jugando el reto: el mismo campo para todo el mundo, sin adivinar.' : 'Un campo medio sin adivinar, el mismo para todos hoy. Solo tienes un intento.'}</div>${hecho || jugando || (S.reto === hoy) ? '' : '<button class="btn on" data-ac="reto">Jugar</button>'}</div>`;
}
/* ---------- entrada: toque, pulsación larga y acorde ---------- */
function pDown(e) {
  const b = e.target.closest('.bc'); if (!b || !S || S.fin || e.button > 0) return;
  const i = +b.dataset.i; pulsando = true;
  const lp = setTimeout(() => { if (press) { press.largo = true; ultLargo = Date.now(); api.vibrar(25); accion(i, modo === 'abrir' ? 'bandera' : 'abrir'); } }, 380);
  press = { i, lp, largo: false };
}
function pUp(e) {
  pulsando = false; if (!press) return;
  const p = press; press = null; clearTimeout(p.lp);
 
  if (p.largo) return;
  const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.bc'); if (!b || +b.dataset.i !== p.i) return;
  accion(p.i, modo === 'abrir' ? 'abrir' : 'bandera');
}
function pCancel() { pulsando = false; if (press) { clearTimeout(press.lp); press = null; } }
function teclado(e) {
  const b = e.target.closest('.bc'); if (!b || !S) return;
  const i = +b.dataset.i, w = S.w;
  const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -w, ArrowDown: w }[e.key];
  if (d) { e.preventDefault(); const c = i % w + (e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0), j = i + d; if (c >= 0 && c < w && j >= 0 && j < cel.length) cel[j].focus(); return; }
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); accion(i, modo === 'abrir' ? 'abrir' : 'bandera'); }
  else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); accion(i, 'bandera'); }
}
function clic(e) {
  const b = e.target.closest('button'); if (!b || !S) return;
  const d = b.dataset;
  if (d.niv) { if (d.niv !== S.nivel) nueva(d.niv); }
  else if (d.sa) { api.setPref('sa', d.sa === '1'); if (!S.minas) S.sa = d.sa === '1'; pintar(); api.aviso(d.sa === '1' ? 'Los próximos tableros se podrán resolver sin adivinar' : 'Tableros clásicos: a veces toca arriesgar'); }
  else if (d.ac === 'pers') {
    const v = {}; root.querySelectorAll('[data-dim]').forEach(i => { v[i.dataset.dim] = parseInt(i.value, 10); });
    const c = medidas('personal', v);
    if (c.w !== v.w || c.h !== v.h || c.m !== v.m) api.aviso(`Ancho ${LIMITES.w.join('–')}, alto ${LIMITES.h.join('–')} y como mucho ${maxMinas(c.w, c.h)} minas`);
    api.setPref('dims', c); nueva('personal');
  }
  else if (d.ac === 'reto') nueva(RETO, false, true);
  else if (d.modo) { modo = d.modo; pintar(); }
  else if (d.ac === 'nueva') nueva(S.nivel);
  else if (d.ac === 'pista') pista();
  else if (d.ac === 'aspecto') asp.abrir();
}
function reglas() {
  api.modal('Bombardeo', `<ul><li>Abre todas las casillas que no tienen mina. Cada número indica cuántas minas hay en las 8 casillas de alrededor.</li>
    <li>Tu <b>primer toque nunca es una mina</b>.</li>
    <li>Con <b>🧠 Sin adivinar</b> (por defecto) cada tablero se puede despejar entero por lógica desde tu primer toque; con <b>🎲 Clásicos</b> a veces toca arriesgar.</li>
    <li><b>Editar</b> (tablero propio): elige ancho, alto y número de minas. <b>Reto del día</b>: el mismo campo para todo el mundo, con un solo intento.</li>
    <li><b>Toca</b> para abrir y <b>mantén pulsado</b> para poner o quitar una bandera (o cambia el modo «Al tocar»).</li>
    <li>Toca un número que ya tiene sus banderas puestas para abrir de golpe el resto de casillas de su alrededor.</li>
    <li>💡 <b>Pista</b>: deduce una casilla segura o una mina con lo que ya ves (con pistas no cuenta el récord de tiempo).</li>
    <li>En 🎨 Apariencia cambias el fondo y los colores del tablero.</li></ul>`);
}
