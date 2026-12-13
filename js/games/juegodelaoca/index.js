import { pieMenu } from '../../core/pie.js';
import { $, esc, esperar } from '../../core/dom.js';
import { mkRender } from '../../core/marcador.js';
import * as O from './motor.js';
import { gruposFichas } from '../../core/fichas.js';
import { resolver, elegirFicha as elegirFichaComun, DEF_COL, marcaHtml, pintarMarcas } from '../../core/fichasJug.js';
import { FIGURAS as FIGS_OCA, figuraTintada, fondoFigura } from '../../core/figuras.js';
import { grupoTableroDN } from '../../core/aspectos.js';

let animJ = -1;
import { crearDado3D, grupoDado } from '../../core/dado3d.js';
let S = null, api = null, asp = null, root = null, timer = null, reg = false, anim = false, vis = {}, dadosVis = null, msgEvento = '', D3 = null, tokD = 0;
// 🪿 Fichas: color de cada jugador (por su color de partida), tamaño y textura (js/core/fichas.js)
const DEF_FIG = ['peon', 'peon', 'peon', 'peon'];
let RES = resolver(null, DEF_FIG, DEF_COL, FIGS_OCA);
const paleta = () => { RES = resolver(cfg.fich, DEF_FIG, DEF_COL, FIGS_OCA); };
const colF = k => RES[k].hex, figF = k => RES[k].fig;
let cfg = { jug: [['Tú', 'h'], ['CPU 1', 'c'], ['CPU 2', 'n'], ['CPU 3', 'n']], dados: 1, pozo: 'rescate' };

/* ---------- validación / resumen ---------- */
export function validar(d) { const s = d && O.validar(d.s); return s ? { s, reg: !!d.reg } : null; }
export const migrarV1 = d => d;
export function resumen(d) {
  const s = d.s;
  if (s.fase === 'fin') return { texto: `Ganó ${s.jug[s.ganador].nombre}`, fin: true };
  const lider = s.jug.reduce((a, b) => (b.pos > a.pos ? b : a));
  return { texto: `${s.jug.length} jugadores · ${lider.nombre} va en la ${lider.pos}`, fin: false };
}

/* ---------- ciclo de vida ---------- */
export async function mount(r, a) {
  api = a; root = r; anim = false; vis = {}; dadosVis = null; msgEvento = '';
  asp = api.aspecto([...grupoDado(), grupoTableroDN('Tablero'), ...gruposFichas({ titulo: 'Fichas', icono: '🪿', color: false, formas: false })], () => { if (D3) D3.estilo(asp.valores); if (!S) return; pintar(); });
  await api.css(new URL('../../../css/fichas.css', import.meta.url));
  await api.css(new URL('./juegodelaoca.css', import.meta.url));
  const c0 = api.pref('cfg', null);
  if (c0 && Array.isArray(c0.jug) && c0.jug.length === 4 && [1, 2].includes(c0.dados)) cfg = { ...cfg, ...c0, fich: Array.isArray(c0.fich) ? c0.fich.slice(0, 4) : null, jug: c0.jug.map(([n, t]) => [String(n).slice(0, 14), ['h', 'c', 'n'].includes(t) ? t : 'n']) };
  paleta();
  const g = api.cargar(); S = g ? g.s : null; reg = g ? g.reg : false;
  root.addEventListener('click', clic); root.addEventListener('input', alEscribir);
  api.barra({ nueva: async () => { if (S && S.fase !== 'fin' && !await api.confirmar('¿Abandonar la partida actual?')) return; clearTimeout(timer); anim = false; empezar(); },
    salir: () => { clearTimeout(timer); anim = false; api.borrar(); location.hash = '#/cat/tablero'; },
    pausar: () => clearTimeout(timer),
    reanudar: () => { if (S && S.fase !== 'fin') bucle(); },
    config: { valores: () => ({ jug: cfg.jug.map(j => [j[0], j[1]]), dados: cfg.dados, pozo: cfg.pozo }),
      grupos: () => [{ jugadores: true, clave: 'jug', seccion: 'Jugadores', icono: '👥', colores: [0, 1, 2, 3].map(i => colF(i)), minimo: 2, marca: i => marcaHtml(figF(i), colF(i)), pintar: n => pintarMarcas(n), boton: { texto: '🎨 Fichas', accion: async (i, v) => { cfg.jug = v.jug.map(([n, t]) => [n, t]); await elegirFichaOca(i); } }, nota: 'Las personas se pasan el móvil por turnos.' },
        { seccion: 'Reglas', icono: '📏', clave: 'dados', titulo: 'Dados', opciones: [[1, '1 dado'], [2, '2 dados']], nota: 'Con 2 dados, si en la primera tirada sacas 6 y 3 vas a la 26; con 5 y 4, a la 53.' },
        { seccion: 'Reglas', clave: 'pozo', titulo: 'Pozo', opciones: [['rescate', 'Hasta que te rescaten'], ['turnos', '2 turnos']] }],
      aplicar: v => { cfg.jug = v.jug.map(([n, t]) => [n, t]); cfg.dados = v.dados; cfg.pozo = v.pozo; clearTimeout(timer); anim = false; quitarDado(); api.borrar(); empezar(); } } });
  api.menu([{ texto: 'Nueva partida', accion: nuevaSetup }, { texto: '🎨 Apariencia', accion: () => asp.abrir() }, { texto: '📖 Reglas', accion: reglas }]);
  if (S) { armar(); pintar(); bucle(); } else setup();
}
export function unmount() { quitarDado(); clearTimeout(timer); if (root) { root.removeEventListener('click', clic); root.removeEventListener('input', alEscribir); } S = null; asp = null; anim = false; }
function guardar() { if (!S) return; const d = { s: S, reg }; const r = resumen(d); api.guardar(d, r.texto, r.fin); }

/* ---------- pantalla de inicio ---------- */
function setup() {
  S = null; clearTimeout(timer); quitarDado();
  const n = cfg.jug.filter(j => j[1] !== 'n').length;
  root.innerHTML = `<p class="note">El clásico de toda la vida: tira el dado, salta de oca a oca, cruza puentes y evita la posada, el pozo, el laberinto, la cárcel y la muerte. Gana quien llegue <b>justo</b> a la casilla 63.</p>
    ${cfg.jug.map(([nom, t], i) => `<div class="jugfila" style="--c:${colF(i)}"><span class="jf-dot">${marcaHtml(figF(i), colF(i))}</span><input class="nom" data-name="${i}" maxlength="14" value="${esc(nom)}" aria-label="Nombre del jugador ${i + 1}"><button class="btn" data-ficha="${i}" aria-label="Ficha del jugador">🎨 Fichas</button><div class="seg">${[['h', 'Persona'], ['c', 'CPU'], ['n', 'Nadie']].map(([k, l]) => `<button class="btn ${t === k ? 'on' : ''}" data-tipo="${i},${k}">${l}</button>`).join('')}</div></div>`).join('')}
    <div class="bar"><span class="lbl">Dados</span><div class="seg"><button class="btn ${cfg.dados === 1 ? 'on' : ''}" data-dados="1">1 dado</button><button class="btn ${cfg.dados === 2 ? 'on' : ''}" data-dados="2">2 dados</button></div></div>
    <div class="bar"><span class="lbl">Pozo</span><div class="seg"><button class="btn ${cfg.pozo === 'rescate' ? 'on' : ''}" data-pozo="rescate">Hasta que te rescaten</button><button class="btn ${cfg.pozo === 'turnos' ? 'on' : ''}" data-pozo="turnos">2 turnos</button></div></div>
    ${pieMenu({ deshabilitado: n < 2 })}
    <p class="note">${n < 2 ? 'Hacen falta al menos 2 jugadores.' : `${n} jugadores. Las personas se pasan el móvil por turnos.`}${cfg.dados === 2 ? ' Con 2 dados, si en la primera tirada sacas 6 y 3 vas a la 26; con 5 y 4, a la 53.' : ''}</p>`;
}
// Paredes: un lado de una casilla es pared salvo que al otro lado esté la casilla anterior o la siguiente del camino
const MAPA = (() => { const m = new Map(); O.ESPIRAL.forEach(([f, c], n) => m.set(f + ',' + c, n)); for (let f = O.JARDIN.fila; f < O.JARDIN.fila + O.JARDIN.filas; f++) for (let c = O.JARDIN.col; c < O.JARDIN.col + O.JARDIN.cols; c++) m.set(f + ',' + c, 99); return m; })();
function celdaHtml(n) {
  const [f, c] = O.ESPIRAL[n], pared = (df, dc) => { const m = MAPA.get((f + df) + ',' + (c + dc)); return m == null || Math.abs(m - n) > 1 || m === 99; };
  const t = pared(-1, 0), d = pared(1, 0), iz = pared(0, -1), de = pared(0, 1);
  const k = O.CASILLAS[n], img = O.imgCasilla(n), cls = n === 0 ? 'salida' : k ? k.tipo : '';
  const nom = n === 0 ? 'Salida' : k ? k.nombre : '';
  return `<div class="occ ${cls} ${n % 2 ? 'imp' : ''}" ${img ? `data-z="${n}" role="button" tabindex="0"` : ''} style="grid-row:${f + 1};grid-column:${c + 1};border-width:${[t, de, d, iz].map(x => (x ? 'var(--B)' : '0')).join(' ')};" title="${n === 0 ? 'Salida' : k ? `${n} · ${nom}` : n}">${n === 0 ? '' : `<span class="num">${n}</span>`}${img ? `<img class="ocimg" src="img/oca/${img}.webp" alt="${nom}" draggable="false">` : ''}</div>`;
}
function armar() {
  quitarDado();
  const J = O.JARDIN;
  root.innerHTML = `<div class="ocjug" id="ocJug"></div>
    <div class="ocmsg" id="ocMsg" role="status" aria-live="polite"></div>
    <div class="octab" id="ocTab">${O.ESPIRAL.map((_, n) => celdaHtml(n)).join('')}<div class="ocjardin" style="grid-row:${J.fila + 1} / span ${J.filas};grid-column:${J.col + 1} / span ${J.cols}"><div class="ocdado" id="ocDado"></div></div><div class="ocfichas" id="ocFichas"></div></div>
    <div id="ocFin"></div>
    <ul class="oclog" id="ocLog"></ul>
    ${api.barraHtml()}`;
  iniciarDado();
}
function quitarDado() { tokD++; if (D3) { D3.destruir(); D3 = null; } }
async function iniciarDado() {
  const t = ++tokD, host = $('#ocDado'); if (!host || !S) return;
  const d = await crearDado3D(host, { n: S.dados, etiqueta: 'Toca el dado para tirar', alClic: () => { if (S && !S.jug[S.turno].cpu) tirar(); } });
  if (t !== tokD || !d) { if (d) d.destruir(); return; }
  D3 = d; D3.estilo(asp.valores); if (S) pintar();
}
// Ventana al caer en una casilla: imagen grande + texto, con «Aceptar» y ✕. Devuelve una promesa que se resuelve al cerrarla.
function aviso(tipo, n, texto) {
  const k = tipo === 'rebote' ? { nombre: 'Rebote' } : tipo === 'fin' ? { nombre: 'Jardín de la Oca' } : O.CASILLAS[n]; const img = tipo === 'rebote' ? 'rebote' : O.imgCasilla(n);
  if (!k || !img) return Promise.resolve();
  return new Promise(res => api.modal(`${k.nombre}${tipo === 'rebote' ? '' : ` · casilla ${n}`}`, `<div class="oczoom"><img src="img/oca/${img}.webp" alt="${esc(k.nombre)}" draggable="false"><p>${esc(texto || O.REGLA[tipo] || '')}</p></div>`, { boton: 'Aceptar', x: true, alCerrar: res }));
}
async function nuevaSetup() { if (S && S.fase !== 'fin' && !await api.confirmar('¿Abandonar la partida actual?')) return; clearTimeout(timer); anim = false; quitarDado(); api.borrar(); setup(); }
function empezar() {
  const jugadores = cfg.jug.map(([nombre, t], k) => ({ nombre: nombre.trim() || O.NOMBRES_COLOR[k], cpu: t === 'c', color: k, t })).filter(j => j.t !== 'n');
  if (jugadores.length < 2) return;
  api.setPref('cfg', cfg); S = O.crear({ jugadores, dados: cfg.dados, pozo: cfg.pozo }); reg = false; vis = {}; dadosVis = null; msgEvento = '';
  armar(); pintar(); guardar(); bucle();
}

/* ---------- pintado ---------- */
const posDe = j => (vis[j] != null ? vis[j] : S.jug[j].pos);
function colocarFichas() {
  const el = $('#ocFichas'); if (!el) return;
  const porCasilla = {}; S.jug.forEach((_, j) => { const p = posDe(j); (porCasilla[p] = porCasilla[p] || []).push(j); });
  if (!el.children.length) el.innerHTML = S.jug.map((J, j) => `<span class="ocf fx" data-f="${j}" style="--c:${colF(J.color)}"></span>`).join('');
  S.jug.forEach((J, j) => {
    const p = posDe(j), [f, c] = O.ESPIRAL[p], grupo = porCasilla[p], k = grupo.indexOf(j), m = grupo.length;
    const dx = m > 1 ? (k % 2 ? .22 : -.22) : 0, dy = m > 2 ? (k < 2 ? -.2 : .2) : m === 2 ? 0 : 0;
    const f0 = el.querySelector(`[data-f="${j}"]`); f0.style.setProperty('--c', colF(J.color));
    f0.textContent = ''; fondoFigura(f0, figF(J.color), colF(J.color), colocarFichas);
    f0.style.left = `${(c + .5 + dx) / O.COLS * 100}%`; f0.style.top = `${(f + .58 + dy) / O.FILAS * 100}%`;
    f0.classList.toggle('turno', j === (anim ? animJ : S.turno) && (S.fase === 'tirar' || anim)); f0.classList.toggle('mueve', vis[j] != null);
  });
}
function pintar() {
  if (!S || !$('#ocTab')) return;
  const tj = anim ? animJ : S.turno;
  mkRender($('#ocJug'), S.jug.map((J, j) => ({ lh: `<span style="color:${colF(J.color)}">●</span> ${esc(J.nombre)}${J.cpu ? ' 🤖' : ''}`, v: J.pozo ? '🕳️' : J.pierde ? `⏸ ${J.pierde}` : (posDe(j) === 0 ? 'Salida' : posDe(j)), on: j === tj && (S.fase === 'tirar' || anim) })));
  colocarFichas();
  const J = S.jug[anim ? animJ : S.turno], humano = !J.cpu;
  if (D3) { D3.color(colF(J.color)); if (!anim) D3.poner(S.ultima ? S.ultima.dados : null); D3.activar(!anim && S.fase === 'tirar' && humano, ''); }
  const m = $('#ocMsg');
  if (S.fase === 'fin') m.innerHTML = `🏆 <b>¡${esc(S.jug[S.ganador].nombre)} ${S.jug[S.ganador].nombre === 'Tú' ? 'llegas al jardín de la Oca y ganas' : 'llega al jardín de la Oca y gana'}!</b>`;
  else if (msgEvento) m.innerHTML = msgEvento;
  else m.innerHTML = humano ? `Turno de <b style="color:${colF(J.color)}">${esc(J.nombre)}</b>: ¡tira el dado!` : `${esc(J.nombre)} va a tirar…`;
  $('#ocFin').innerHTML = S.fase === 'fin' ? '' : '';
  $('#ocLog').innerHTML = S.log.map(l => `<li>${esc(l)}</li>`).join('');
}

/* ---------- tirar y animar ---------- */
async function tirar() {
  if (!S || anim || S.fase !== 'tirar') return;
  anim = true; clearTimeout(timer); msgEvento = '';
  const j = S.turno, J = S.jug[j], desde = J.pos, r = O.tirar(S); animJ = j;
  if (!r) { anim = false; return; }
  const lento = matchMedia('(prefers-reduced-motion: reduce)').matches;
  vis = { [j]: desde };
  // dados girando
  api.sonido('dado');
  if (D3) { D3.color(colF(J.color)); await D3.tirar(r.dados, lento ? 0 : 900); if (!S) return; } else await esperar(lento ? 0 : 450);
  dadosVis = null; msgEvento = `${esc(J.nombre)} ${J.nombre === 'Tú' ? 'sacas' : 'saca'} <b>${r.dados.join(' + ')}${r.dados.length > 1 ? ` = ${r.dados[0] + r.dados[1]}` : ''}</b>`; pintar();
  // avance casilla a casilla
  for (const p of r.camino) { vis[j] = p; colocarFichas(); api.sonido('click'); await esperar(lento ? 40 : 170); if (!S) return; }
  // efectos especiales
  for (const e of r.eventos) {
    msgEvento = `<span class="ocrima">${CASILLA_ICO(e)} ${esc(e.texto)}</span>`; pintar();
    api.sonido(['muerte', 'carcel', 'pozo', 'laberinto', 'posada'].includes(e.tipo) ? 'error' : e.tipo === 'rebote' ? 'click' : 'ok');
    if (['oca', 'puente', 'dados'].includes(e.tipo)) api.vibrar(30);
    await esperar(lento ? 100 : 350); if (!S) return;
    await aviso(e.tipo, e.de, e.texto); if (!S) return;
    if (e.a !== e.de && e.tipo !== 'rebote') { vis[j] = e.a; colocarFichas(); await esperar(lento ? 150 : 500); if (!S) return; }
  }
  if (r.fin) { await aviso('fin', 63, `¡${J.nombre} ${J.nombre === 'Tú' ? 'llegas' : 'llega'} al jardín de la Oca y ${J.nombre === 'Tú' ? 'ganas' : 'gana'}!`); if (!S) return; }
  vis = {}; anim = false;
  if (!r.eventos.length) msgEvento = '';
  if (r.otra) msgEvento = `${msgEvento ? msgEvento + '<br>' : ''}<b>¡${esc(J.nombre)} ${J.nombre === 'Tú' ? 'vuelves' : 'vuelve'} a tirar!</b>`;
  pintar(); guardar(); bucle();
}
const CASILLA_ICO = e => imgOca(e.tipo, 'ocri');
// Casillas especiales: ilustraciones IA (img/oca)
function imgOca(tipo, cl = 'ocimg') { const f = O.IMG_OCA[tipo]; return f ? `<img class="${cl}" src="img/oca/${f}.webp" alt="" draggable="false">` : ''; }
function ampliar(n) {
  const k = n === 0 ? { tipo: 'salida', nombre: 'Salida' } : O.CASILLAS[n], img = O.imgCasilla(n); if (!k || !img) return;
  api.modal(`${k.nombre}${n ? ` · casilla ${n}` : ''}`, `<div class="oczoom"><img src="img/oca/${img}.webp" alt="${esc(k.nombre)}" draggable="false"><p>${esc(O.REGLA[k.tipo] || '')}</p></div>`);
}
function bucle() {
  clearTimeout(timer); if (!S || anim) return;
  if (S.fase === 'fin') return cierre();
  if (S.jug[S.turno].cpu && (api.pensando() || true)) timer = setTimeout(tirar, 1100);
}
function cierre() {
  if (!reg) {
    reg = true; const humanos = S.jug.filter(j => !j.cpu), gan = S.jug[S.ganador];
    api.registrar({ res: humanos.length === 1 ? (!gan.cpu ? 'victoria' : 'derrota') : 'partida', variante: `${S.jug.length} jugadores · ${S.dados} dado${S.dados > 1 ? 's' : ''}` });
    api.sonido(!gan.cpu || humanos.length !== 1 ? 'ganar' : 'perder'); api.vibrar([60, 40, 60]);
  }
  pintar(); guardar();
}

/* ---------- entrada ---------- */
function alEscribir(e) { if (e.target.dataset && e.target.dataset.name != null) cfg.jug[+e.target.dataset.name][0] = e.target.value.slice(0, 14); }
async function elegirFichaOca(k) {
  const r = await elegirFichaComun({ api, titulo: `Ficha de ${esc(cfg.jug[k][0] || 'Jugador ' + (k + 1))}`, figs: FIGS_OCA, fig: figF(k), col: RES[k].id, usados: [0, 1, 2, 3].filter(i => i !== k && cfg.jug[i][1] !== 'n').map(i => RES[i].id) });
  if (!r) return;
  cfg.fich = cfg.fich || DEF_FIG.map((f, i) => [f, DEF_COL[i]]); cfg.fich[k] = [r.fig, r.col]; paleta(); api.setPref('cfg', cfg);
}
function clic(e) {
  const z = e.target.closest('[data-z]'); if (z && !e.target.closest('button')) return ampliar(+z.dataset.z);
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.ficha != null) { elegirFichaOca(+d.ficha).then(() => { if (!S) setup(); }); return; }
  if (d.tipo) { const [i, k] = d.tipo.split(','); cfg.jug[+i][1] = k; return setup(); }
  if (d.dados) { cfg.dados = +d.dados; return setup(); }
  if (d.pozo) { cfg.pozo = d.pozo; return setup(); }
  const a = d.ac;
  if (a === 'start') empezar(); else if (a === 'aspecto') asp.abrir(); else if (a === 'reglas') reglas(); else if (a === 'nueva') nuevaSetup();
  else if (a === 'setup') { api.borrar(); setup(); } else if (a === 'otra') { api.borrar(); empezar(); }
}
function reglas() {
  api.modal('Juego de la Oca', `<ul><li>Por turnos, cada jugador tira el dado y avanza su ficha. Gana quien llegue <b>exactamente</b> a la casilla 63; si te pasas, rebotas hacia atrás lo que sobre.</li>
    <li>${imgOca('oca','ocri')} <b>Oca</b> (5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54 y 59): «de oca a oca y tiro porque me toca». Saltas a la siguiente oca y vuelves a tirar.</li>
    <li>${imgOca('puente','ocri')} <b>Puente</b> (6 y 12): «de puente a puente y tiro porque me lleva la corriente».</li>
    <li>${imgOca('dados','ocri')} <b>Dados</b> (26 y 53): «de dado a dado y tiro porque me ha tocado».</li>
    <li>${imgOca('posada','ocri')} <b>Posada</b> (19): pierdes 1 turno. ${imgOca('carcel','ocri')} <b>Cárcel</b> (56): pierdes 2 turnos.</li>
    <li>${imgOca('pozo','ocri')} <b>Pozo</b> (31): no sales hasta que otro jugador caiga y te rescate (o 2 turnos, según la opción elegida).</li>
    <li>${imgOca('laberinto','ocri')} <b>Laberinto</b> (42): vuelves a la 30. ${imgOca('muerte','ocri')} <b>Muerte</b> (58): vuelves a la casilla 1.</li>
    <li>Con 2 dados: en la primera tirada, 6 y 3 te llevan a la 26 y 5 y 4 a la 53.</li></ul>`);
}
