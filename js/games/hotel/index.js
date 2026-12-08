// Cumbre Blanca (código «hotel») · juego de compra y construcción de hoteles de montaña: compra parcelas, pide permisos de obras, levanta hoteles por fases,
// abre accesos en la Oficina de Montaña y cobra las noches de los rivales. Gana el último jugador en pie. Tablero SVG 7×13 con lago helado (dados) en el centro.
import { pieMenu } from '../../core/pie.js';
import { $, esc, esperar } from '../../core/dom.js';
import { COLORES, IDS_POCOS } from '../../core/fichas.js';
import { FIGURAS_CUMBRE, fondoFigura, figuraTintada, urlFigura } from '../../core/figuras.js';
import { DADO_PERMISO, HOTELES, IDS_HOTEL, nEdif, tarifa, COLORES_JUGADOR, FICHAS_DEF, IMG, DINERO_INICIAL, SALARIO, MAX_ENTRADAS, CASILLAS_DE, NOMBRE_CASILLA, INFO_TIPO, EXTRA_LEYENDA, TIPO, LADOS } from './datos.js';
import * as M from './motor.js';
import { LAGO_FR } from './vista2d.js';
import { crearDado3D, grupoDado } from '../../core/dado3d.js';
import { grupoTableroDN } from '../../core/aspectos.js';

const VELOCIDAD = { normal: { nombre: 'Normal', paso: 170, bot: 750, dado: 900 }, rapida: { nombre: 'Rápida', paso: 60, bot: 280, dado: 450 }, sin: { nombre: 'Sin animaciones', paso: 0, bot: 0, dado: 0 } };
const NIVELES = ['', 'Fácil', 'Normal', 'Difícil'];
let S = null, api = null, asp = null, root = null, vivo = false, V = null, tok3 = 0, ses = 0, bloqueado = false, sel = null, plan = {}, onKey = null, dadoVis = 0, pendiente = null;
let cfg = { jug: [['Tú', 'h'], ['CPU 1', 'c'], ['CPU 2', 'c'], ['CPU 3', 'n']], nivel: 2, limite: 0, vel: 'normal', fich: null };
const vel = () => VELOCIDAD[cfg.vel] || VELOCIDAD.normal;
let enPausa = false;
const pausa = async ms => { if (ms) await esperar(ms); while (enPausa && vivo) await esperar(120); };   // «Pausa / Salir» congela los turnos de la CPU y las animaciones
const eur = n => M.fmt(n);
const ic = n => `<img class="hti" src="${IMG(n)}" alt="" draggable="false">`;
const icInst = h => ic(HOTELES[h].img + '-inst');
const estrellas = h => { const e = S.hot[h].etapa; return e ? '★'.repeat(Math.min(5, e)) + (S.hot[h].inst ? icInst(h) : '') : ''; };

/* ---------- fichas de los jugadores: figura de nieve en gris teñida con el color elegido (botón «Fichas» de cada jugador) ---------- */
const FIGS = FIGURAS_CUMBRE, DEF_COL = ['rojo-m', 'azul-m', 'verde-m', 'amarillo-m'];
const COL_OPC = COLORES.filter(c => IDS_POCOS.includes(c.id) && !['blanco', 'plata', 'gris'].includes(c.id));
const hexId = id => (COLORES.find(c => c.id === id) || COLORES[0]).hex;
const figDe = k => { const v = cfg.fich && cfg.fich[k] && cfg.fich[k][0]; return FIGS.some(f => f.id === v) ? v : FICHAS_DEF[k]; };
const colorDe = k => { const v = cfg.fich && cfg.fich[k] && cfg.fich[k][1]; return COL_OPC.some(c => c.id === v) ? v : DEF_COL[k]; };
function paleta() {                                             // color efectivo de cada asiento (nunca dos iguales)
  const usados = new Set(), out = [];
  for (let k = 0; k < 4; k++) {
    let h = hexId(colorDe(k));
    if (usados.has(h)) h = [...DEF_COL.map(hexId), ...COL_OPC.map(c => c.hex)].find(x => !usados.has(x));
    usados.add(h); out.push(h);
  }
  return out;
}
let PAL = COLORES_JUGADOR.slice();
const kDe = p => (p.k != null ? p.k : S ? S.jug.indexOf(p) : 0);
const colK = k => PAL[k] || COLORES_JUGADOR[k], colP = p => colK(kDe(p));
const pz = (k, cls = '') => `<i class="figp htfg ${cls}" data-fig="${figDe(k)}" data-c="${colK(k)}"></i>`;
const pzP = (p, cls = '') => pz(kDe(p), cls);
function repintarFig(raiz = document) {                         // cada figura se pide una vez y se pinta sola al estar teñida (mientras, la neutra)
  raiz.querySelectorAll('.htfg').forEach(e => {
    const k = e.dataset.fig + '|' + e.dataset.c; if (e.dataset.k === k && e.classList.contains('fig')) return; e.dataset.k = k;
    if (!fondoFigura(e, e.dataset.fig, e.dataset.c, () => { if (e.dataset.k === k) fondoFigura(e, e.dataset.fig, e.dataset.c); })) e.style.backgroundImage = `url("${urlFigura(e.dataset.fig)}")`;
  });
}
// Ventana «Fichas» de un jugador: una de las 20 figuras y un color; solo cambia la suya.
async function elegirFicha(k) {
  const cuerpo = document.createElement('div'); let f = figDe(k), c = colorDe(k);
  const otros = new Set([0, 1, 2, 3].filter(i => i !== k && cfg.jug[i][1] !== 'n').map(i => colorDe(i)));
  const dibujar = () => {
    cuerpo.innerHTML = `<div class="htfichab grande" style="--c:${hexId(c)}"><i class="figp htfg" data-fig="${f}" data-c="${hexId(c)}"></i></div>
      <p class="htsub">Figura</p><div class="htfigs">${FIGS.map(x => `<button type="button" class="htfb ${x.id === f ? 'on' : ''}" data-f="${x.id}" aria-label="${esc(x.nombre)}" title="${esc(x.nombre)}"><i class="figp" style="background-image:url('${urlFigura(x.id)}')"></i></button>`).join('')}</div>
      <p class="htsub">Color</p><div class="htcols">${COL_OPC.map(x => `<button type="button" class="htcb ${x.id === c ? 'on' : ''}" data-k="${x.id}" aria-label="${esc(x.nombre)}" title="${esc(x.nombre)}${otros.has(x.id) ? ' (en uso)' : ''}" style="background:${x.hex}">${otros.has(x.id) ? '<small>•</small>' : ''}</button>`).join('')}</div>`;
    repintarFig(cuerpo);
  };
  cuerpo.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.f) f = b.dataset.f; else if (b.dataset.k) c = b.dataset.k; else return; dibujar(); });
  dibujar();
  const r = await dialogo(`Ficha de ${esc(cfg.jug[k][0] || 'Jugador ' + (k + 1))}`, cuerpo, ['Guardar', 'Cancelar']);
  if (r !== 'Guardar') return;
  cfg.fich = cfg.fich || FICHAS_DEF.map((x, i) => [x, DEF_COL[i]]); cfg.fich[k] = [f, c];
  api.setPref('cfg', cfg); PAL = paleta(); if (S) { pintar(); } else setup();
}
function dialogo(titulo, cuerpo, botones) {
  return new Promise(res => {
    const m = document.createElement('div'); m.className = 'modal htmodal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    const h = document.createElement('div'); h.className = 'hoja';
    h.innerHTML = `<h2>${titulo}</h2><div class="cuerpo"></div><div class="bar">${botones.map((b, i) => `<button type="button" class="btn ${i ? '' : 'on'}" data-b="${i}">${esc(b)}</button>`).join('')}</div>`;
    h.querySelector('.cuerpo').append(cuerpo); m.append(h); document.body.append(m);
    const fin = v => { if (!m.isConnected) return; m.remove(); document.removeEventListener('keydown', tecla); res(v); }, tecla = e => { if (e.key === 'Escape') fin(null); };
    h.addEventListener('click', e => { const x = e.target.closest('[data-b]'); if (x) fin(botones[+x.dataset.b]); }); m.addEventListener('click', e => { if (e.target === m) fin(null); }); document.addEventListener('keydown', tecla);
  });
}

/* ---------- validación / resumen ---------- */
export function validar(d) { return M.validar(d) ? d : null; }
export const migrarV1 = () => null;
export function resumen(d) {
  if (d.fase === 'fin') return { texto: `Ganó ${d.jug[d.ganador].nombre}`, fin: true };
  const vivos = d.jug.filter(p => p.vivo), rico = vivos.reduce((a, b) => (M.patrimonio(d, d.jug.indexOf(b)) > M.patrimonio(d, d.jug.indexOf(a)) ? b : a));
  return { texto: `${vivos.length} jugadores · ronda ${d.ronda} · ${rico.nombre} va en cabeza`, fin: false };
}

/* ---------- ciclo de vida ---------- */
export async function mount(r, a) {
  api = a; root = r; vivo = true; bloqueado = false; V = null; sel = null; plan = {}; ses++;
  asp = api.aspecto([{ ...grupoTableroDN('Tablero') }, ...grupoDado()], () => { if (D3) D3.estilo(asp.valores); });
  await api.css(new URL('./hotel.css', import.meta.url));
  const c0 = api.pref('cfg', null);
  if (c0 && Array.isArray(c0.jug) && c0.jug.length === 4) cfg = { ...cfg, ...c0, vel: VELOCIDAD[c0.vel] ? c0.vel : 'normal', nivel: [1, 2, 3].includes(c0.nivel) ? c0.nivel : 2, jug: c0.jug.map(([n, t]) => [String(n).slice(0, 14), ['h', 'c', 'n'].includes(t) ? t : 'c']), fich: Array.isArray(c0.fich) ? c0.fich : null };
  PAL = paleta();
  const g = api.cargar(); S = g && M.validar(g) ? g : null;
  root.addEventListener('click', clic); root.addEventListener('input', alEscribir);
  onKey = e => { if (e.code === 'Space' && S && !bloqueado && S.fase === 'tirar' && !S.jug[S.turno].cpu && !/INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) { e.preventDefault(); humano({ t: 'tirar' }); } };
  document.addEventListener('keydown', onKey);
  api.barra({ nueva: async () => { if (S && S.fase !== 'fin' && !await api.confirmar('¿Abandonar la partida actual?')) return; bloqueado = false; enPausa = false; empezar(); },
    salir: () => { enPausa = false; ses++; bloqueado = false; api.borrar(); location.hash = '#/cat/tablero'; },
    pausar: () => { enPausa = true; },
    reanudar: () => { enPausa = false; },
    config: { valores: () => ({ jug: cfg.jug.map(j => [j[0], j[1]]), limite: cfg.limite, nivel: cfg.nivel, vel: cfg.vel }),
      grupos: () => [{ jugadores: true, clave: 'jug', seccion: 'Jugadores', icono: '👥', colores: [0, 1, 2, 3].map(k => hexId(colorDe(k))), minimo: 2, marca: i => pz(i), pintar: n => repintarFig(n), nota: `${eur(DINERO_INICIAL)} cada uno. Las personas se pasan el móvil por turnos.`,
          boton: { texto: '🎨 Fichas', accion: (i, v) => { cfg.jug = v.jug.map(([n, t]) => [n, t]); return elegirFicha(i); } } },
        { seccion: 'Partida', icono: '🎮', clave: 'limite', titulo: 'Duración', opciones: [[0, 'Hasta la quiebra'], [40, '40 rondas'], [80, '80 rondas']] },
        { seccion: 'Dificultad', icono: '🧠', clave: 'nivel', titulo: 'Dificultad de la CPU', opciones: [1, 2, 3].map(k => [k, NIVELES[k]]) },
        { seccion: 'Dificultad', clave: 'vel', titulo: 'Velocidad', opciones: Object.entries(VELOCIDAD).map(([k, x]) => [k, x.nombre]) }],
      aplicar: v => { enPausa = false; cfg.jug = v.jug.map(([n, t]) => [n, t]); cfg.limite = v.limite; cfg.nivel = v.nivel; cfg.vel = v.vel; ses++; bloqueado = false; api.borrar(); empezar(); } } });
  api.menu([{ texto: 'Nueva partida', accion: nuevaSetup }, { texto: '🏨 Hoteles', accion: () => hoteles() }, { texto: '🎨 Apariencia', accion: () => asp.abrir() }, { texto: '📖 Reglas', accion: reglas }]);
  if (S && S.fase !== 'fin') { armar(); pintar(); ciclo(); } else setup();
}
export function unmount() {
  vivo = false; enPausa = false; ses++; quitarDado(); cerrarVista(); document.removeEventListener('keydown', onKey);
  if (root) { root.removeEventListener('click', clic); root.removeEventListener('input', alEscribir); }
  document.querySelectorAll('.htmodal').forEach(m => m.remove());
  S = null; asp = null; bloqueado = false;
}

function guardar() { if (!S) return; const r = resumen(S); api.guardar(S, r.texto, r.fin); }

/* ---------- inicio ---------- */
function setup() {
  S = null; quitarDado(); cerrarVista(); sel = null; plan = {};
  const n = cfg.jug.filter(j => j[1] !== 'n').length;
  root.innerHTML = `<p class="note">Compra las parcelas junto a la pista, pide <b>permisos de obras</b> y levanta tus hoteles de montaña fase a fase. Abre <b>accesos</b> al cruzar la Oficina de Montaña: cada vez que un rival cae en uno, te paga las noches. Gana el último jugador que no se arruine${cfg.limite ? ` (o quien tenga más patrimonio tras ${cfg.limite} rondas)` : ''}.</p>
    ${cfg.jug.map(([nom, t], i) => `<div class="jugfila" style="--c:${colK(i)}"><span class="htfichab" aria-hidden="true">${pz(i)}</span><input class="nom" data-name="${i}" maxlength="14" value="${esc(nom)}" aria-label="Nombre del jugador ${i + 1}"><div class="seg">${[['h', 'Persona'], ['c', 'CPU'], ['n', 'Nadie']].map(([k, l]) => `<button class="btn ${t === k ? 'on' : ''}" data-tipo="${i},${k}">${l}</button>`).join('')}</div>${t === 'n' ? '' : `<button class="btn htfbtn" data-ficha="${i}" aria-label="Elegir la ficha de ${esc(nom)}">🎨 Fichas</button>`}</div>`).join('')}
    <div class="bar"><span class="lbl">Duración</span><div class="seg">${[[0, 'Hasta la quiebra'], [40, '40 rondas'], [80, '80 rondas']].map(([v, l]) => `<button class="btn ${cfg.limite === v ? 'on' : ''}" data-limite="${v}">${l}</button>`).join('')}</div></div>
    <div class="bar"><span class="lbl">Dificultad de la CPU</span><div class="seg">${[1, 2, 3].map(k => `<button class="btn ${cfg.nivel === k ? 'on' : ''}" data-nivel="${k}">${NIVELES[k]}</button>`).join('')}</div></div>
    <div class="bar"><span class="lbl">Velocidad</span><div class="seg">${Object.entries(VELOCIDAD).map(([k, v]) => `<button class="btn ${cfg.vel === k ? 'on' : ''}" data-vel="${k}">${v.nombre}</button>`).join('')}</div></div>
    ${pieMenu({ deshabilitado: n < 2 })}
    <p class="note">${n < 2 ? 'Hacen falta al menos 2 jugadores.' : `${n} jugadores, ${eur(DINERO_INICIAL)} cada uno. Las personas se pasan el móvil por turnos.`}</p>`;
  repintarFig(root);
}
async function nuevaSetup() {
  if (S && S.fase !== 'fin' && !await api.confirmar('¿Abandonar la partida actual?')) return;
  ses++; bloqueado = false; enPausa = false; api.borrar(); setup();
}
function empezar() {
  const act = cfg.jug.filter(j => j[1] !== 'n'); if (act.length < 2) return;
  api.setPref('cfg', cfg); ses++;
  S = M.crear({ n: act.length, nombres: act.map(([n], i) => n.trim() || `Jugador ${i + 1}`), asientos: cfg.jug.map((j, i) => (j[1] !== 'n' ? i : -1)).filter(i => i >= 0), cpu: act.map(j => j[1] === 'c'), nivel: cfg.nivel, limite: cfg.limite, semilla: (Math.random() * 4294967296) >>> 0 });
  sel = null; plan = {}; armar(); pintar(); guardar(); ciclo();
}

/* ---------- pantalla de juego ---------- */
function armar() {
  nLog = S ? S.log.length : 0; quitarDado(); cerrarVista();
  root.innerHTML = `<div class="htjug" id="htJug"></div>
    <div class="htfase" id="htTurno"></div>
    <div class="htvista" id="htVista"><div class="htcarga" id="htCarga">Preparando el tablero…</div><div class="htdado" id="htDado" style="left:${(LAGO_FR.x * 100).toFixed(2)}%;top:${(LAGO_FR.y * 100).toFixed(2)}%;width:${(LAGO_FR.w * 100).toFixed(2)}%;height:${(LAGO_FR.h * 100).toFixed(2)}%"></div></div>
    <div class="htpanel" id="htPanel" hidden><div class="htacc" id="htAcc"></div></div>
    <div class="msg htmsg" id="htMsg" role="status" aria-live="polite"></div>
    <div class="mk mka htdos"><button class="btn" data-ac="leyenda">📖 Leyenda</button><button class="btn" data-ac="hoteles">🏨 Hoteles</button><button class="btn" data-ac="historial">📜 Historial</button></div>${api.barraHtml()}`;
  iniciarVista(); iniciarDado();
}
let D3 = null, tokD = 0;
// El dado es siempre del color de la ficha del jugador al que le toca; solo cambia al empezar su turno (o al tirar él), nunca por otros repintados
function colorDado(j) { return colP(S.jug[j]); }
function temaDado() { if (D3 && S && S.fase !== 'fin') D3.color(colorDado(S.turno)); }
function quitarDado() { tokD++; if (D3) { D3.destruir(); D3 = null; } }
async function iniciarDado() {
  const t = ++tokD, host = $('#htDado'); if (!host || !S) return;
  const d = await crearDado3D(host, { n: 1, zoom: 1.0, etiqueta: 'Dado: toca para tirar', alClic: () => { if (S && !bloqueado && S.fase === 'tirar' && !S.jug[S.turno].cpu) humano({ t: 'tirar' }); } });
  if (t !== tokD || !d) { if (d) d.destruir(); return; }
  D3 = d; D3.estilo(asp.valores); temaDado(); if (S) pintar();
}
function cerrarVista() { tok3++; if (V) { V.destruir(); V = null; } }
async function iniciarVista() {
  const t = ++tok3, host = $('#htVista'); if (!host) return;
  try {
    const { crearHotel2D } = await import('./vista2d.js'); if (t !== tok3 || !root) return;
    const c = $('#htCarga'); if (c) c.remove();
    const v = crearHotel2D(host); host.insertBefore(v.svg, host.firstChild); v.alTocar = alTocar; V = v; pintar();
  } catch (e) { console.error(e); const c = $('#htCarga'); if (c) c.textContent = 'No se ha podido dibujar el tablero.'; }
}

/* ---------- pintado ---------- */
const txtFase = {
  tirar: 'Tira el dado', ayto: 'Oficina de Montaña: puedes comprar accesos', compra: 'Parcela en venta', obras: 'Permiso de obras', entLibre: '¡Pase libre!', faseLibre: '¡Cuadrilla de invierno: construye gratis!', deuda: 'Deuda: hay que vender', subasta: 'Subasta', fin: 'Fin de la partida',
};
const estadoV = () => ({ ...S, jug: S.jug.map(p => ({ ...p, color: colP(p), img: figuraTintada(figDe(kDe(p)), colP(p), () => { if (V && S) pintarV(); }) || urlFigura(figDe(kDe(p))) })) });
const pintarV = () => { V.fichas({ esc: 1 }); V.pintar(estadoV()); };
function pintar() {
  if (!S || !$('#htJug')) return;
  const j = M.actor(S), tj = S.turno;
  if ((S.fase === 'ayto' || S.fase === 'entLibre') && !(sel && sel.h) && !S.jug[j].cpu) { const hs = [...new Set(M.legales(S).entradas.map(o => o.h))]; if (hs.length === 1) sel = { h: hs[0] }; }
  $('#htJug').innerHTML = S.jug.map((p, i) => `<div class="htj ${i === tj && S.fase !== 'fin' ? 'turno' : ''} ${p.vivo ? '' : 'fuera'} ${i === S.ganador ? 'gana' : ''}" style="--c:${colP(p)}" data-j="${i}"><span class="htji">${pzP(p)}</span><b>${esc(p.nombre)}${p.cpu ? ' 🤖' : ''}</b><span class="htdin">${eur(p.dinero)}</span>
    <small>${p.vivo ? M.titulos(S, i).map(h => `${HOTELES[h].nombre} ${estrellas(h)}`).join(' · ') || 'Sin hoteles' : 'Eliminado'}</small>
    <span class="htchips">${M.titulos(S, i).map(h => `<i style="background:${HOTELES[h].color}" title="${HOTELES[h].nombre}"></i>`).join('')}</span></div>`).join('');
  const p = S.jug[tj];
  $('#htTurno').innerHTML = S.fase === 'fin' ? `🏆 <b>${esc(S.jug[S.ganador].nombre)}</b> gana<small>${esc(S.motivo)}</small>`
    : `<span class="htfn">${pzP(p)} <b>${esc(p.nombre)}</b></span>${S.jug[j].cpu ? 'pensando…' : txtFase[S.fase]}${S.fase === 'subasta' ? ` · puja ${esc(S.jug[j].nombre)}` : ''}<small>Ronda ${S.ronda}${S.limite ? '/' + S.limite : ''}${dadoVis ? ` · 🎲 ${dadoVis}` : ''}</small>`;
  const ah = accionesHTML(j); $('#htAcc').innerHTML = ah;
  $('#htPanel').hidden = S.jug[j].cpu || bloqueado || !ah || (S.fase === 'tirar' && !M.legales(S).inst.length);
  if (D3) { if (S.fase === 'tirar') temaDado(); D3.activar(S.fase === 'tirar' && !S.jug[j].cpu && !bloqueado, `Toca el dado para tirar · ${p.nombre}`); }
  if (S.log.length !== nLog) { nLog = S.log.length; if (S.log.length) aviso(S.log[S.log.length - 1]); }
  if (V) { pintarV(); V.resaltar(resaltados()); }
  repintarFig(root);
}
function resaltados() {
  if (S.fase === 'fin' || bloqueado) return {};
  const L = M.legales(S), h = {};
  if (S.jug[M.actor(S)].cpu) return h;
  if ((S.fase === 'ayto' || S.fase === 'entLibre') && sel && sel.h) h.casillas = L.entradas.filter(o => o.h === sel.h).map(o => o.sq);
  if (S.fase === 'compra') h.lotes = L.lotes.map(o => o.h);
  if (S.fase === 'obras') h.lotes = Object.keys(plan).filter(k => plan[k] > 0);
  if (S.fase === 'faseLibre') h.lotes = L.obras.map(o => o.h);
  if (S.fase === 'subasta') h.lotes = [S.sub.h];
  return h;
}
function accionesHTML(j) {
  if (S.fase === 'fin') return '<button class="btn on grande" data-ac="nueva">Nueva partida</button>';
  const p = S.jug[j], L = M.legales(S);
  if (p.cpu) return `<small class="htesp">${esc(p.nombre)} está pensando…</small>`;
  if (bloqueado) return '<small class="htesp">…</small>';
  const B = (ac, txt, on = true, dis = false) => `<button class="btn ${on ? 'on' : ''}" data-ac="${ac}" ${dis ? 'disabled' : ''}>${txt}</button>`;
  switch (S.fase) {
    case 'tirar': return L.inst.map(o => B('inst:' + o.h, `${icInst(o.h)} Instalación ${HOTELES[o.h].nombre} · ${eur(o.coste)}`, false)).join('');
    case 'ayto': case 'entLibre': {
      const hs = [...new Set(L.entradas.map(o => o.h))], gr = S.fase === 'entLibre';
      return `<p class="htex">${gr ? 'Acceso gratis' : 'Compra un acceso por hotel con edificio principal'}. Elige hotel y toca una casilla resaltada del camino.</p>`
        + hs.map(h => `<button class="btn ${sel && sel.h === h ? 'on' : ''}" data-ac="ent:${h}"><i class="htpt" style="background:${HOTELES[h].color}"></i>${HOTELES[h].nombre} · ${gr ? 'gratis' : eur(HOTELES[h].entrada)}</button>`).join('')
        + (sel && sel.h ? B('entauto', 'Elegir por mí', false) : '') + B('saltar', gr ? 'No poner' : 'Ahora no', false);
    }
    case 'compra': return L.lotes.map(o => B('comprar:' + o.h, `${o.forzosa ? ic('oficina') + ' Compra obligatoria' : ic('cartel') + ' Comprar'} ${HOTELES[o.h].nombre} · ${eur(o.precio)}`)).join('') + B('saltar', 'No comprar', false);
    case 'obras': {
      const filas = L.obras.map(o => { const n = plan[o.h] || 0, rest = nEdif(o.h) - o.etapa; return `<div class="htplan"><span><i class="htpt" style="background:${HOTELES[o.h].color}"></i><b>${HOTELES[o.h].nombre}</b> · ${o.etapa === 0 ? 'edificio principal' : 'ampliación ' + o.etapa} <small>${eur(o.coste)}</small></span><span class="htcont"><button class="btn" data-ac="plan-:${o.h}" ${n ? '' : 'disabled'} aria-label="Quitar una fase">−</button><b>${n}</b><button class="btn" data-ac="plan+:${o.h}" ${n < rest && planCoste(o.h) <= p.dinero ? '' : 'disabled'} aria-label="Añadir una fase">＋</button></span></div>`; }).join('');
      const arr = planArr(), c = arr.length ? M.costePlan(S, j, arr) : 0;
      return `<p class="htex">Declara qué quieres construir y tira el dado de permiso: <b>concedido</b> (pagas), <b>Alud</b> denegado, <b>H</b> cuadrilla gratis, <b>×2</b> temporal a doble precio.</p>${filas}` + B('permiso', `🎲 Pedir permiso de obras · ${eur(c)}`, true, !arr.length) + B('saltar', 'No construir', false);
    }
    case 'faseLibre': return L.obras.map(o => B('fase:' + o.h, `${ic('sello-h')} ${HOTELES[o.h].nombre} · ${o.etapa === 0 ? 'edificio principal' : 'ampliación ' + o.etapa}`)).join('') + B('saltar', 'No construir', false);
    case 'deuda': return `<p class="htex neg">Debes <b>${eur(S.deuda.cant)}</b>${S.deuda.a >= 0 ? ' a ' + esc(S.jug[S.deuda.a].nombre) : ' al banco'}. Elige un hotel para subastarlo (se vende entero; si nadie puja, se derriba).</p>`
      + L.vender.map(h => B('vender:' + h, `${ic('mazo')} ${HOTELES[h].nombre} ${estrellas(h)} · invertido ${eur(M.invertido(S, h))}`, false)).join('');
    case 'subasta': {
      const B2 = S.sub, mj = B2.mejor, q = S.jug[j], ops = [L.min, L.min + 300, L.min + 600].filter((x, i, a) => a.indexOf(x) === i);
      return `<p class="htex">Subasta de <b>${HOTELES[B2.h].nombre}</b> ${estrellas(B2.h)} · ${mj ? `mejor puja ${eur(mj.cant)} (${esc(S.jug[mj.j].nombre)})` : 'sin pujas'}. <b>${esc(q.nombre)}</b> tiene ${eur(q.dinero)}.</p>`
        + ops.map(x => B('puja:' + x, `Pujar ${eur(x)}`, x === L.min, x > q.dinero)).join('') + B('retirar', 'Retirarse', false);
    }
  }
  return '';
}
const planArr = () => Object.entries(plan).flatMap(([h, n]) => Array(n).fill(h));
const planCoste = h => { const a = planArr(); a.push(h); return M.costePlan(S, M.actor(S), a); };

/* ---------- animación ---------- */
const flash = (j, txt, cl) => { const e = document.querySelector(`.htj[data-j="${j}"]`); if (!e) return; const f = document.createElement('span'); f.className = 'htflash ' + cl; f.textContent = txt; e.append(f); setTimeout(() => f.remove(), 1300); };
async function animar(evs) {
  const v = vel(), s = ses;
  for (const e of evs) {
    if (!vivo || s !== ses) return;
    switch (e.t) {
      case 'dado': api.sonido('dado'); dadoVis = e.v; if (D3) { D3.color(colP(S.jug[e.j])); await D3.tirar([e.v], v.dado); await pausa(v.dado ? 350 : 0); } else await pausa(v.dado / 2); break;
      case 'mover': api.sonido('mover'); if (V) await V.mover(e.j, e.camino, v.paso); break;
      case 'cobra': flash(e.j, '+' + eur(e.cant) + (e.doble ? ' ×2' : ''), 'pos'); api.sonido('ok'); await pausa(v.paso * 3); break;
      case 'paga': flash(e.j, '−' + eur(e.cant), 'neg'); if (e.a >= 0) flash(e.a, '+' + eur(e.cant), 'pos'); api.sonido('click'); await pausa(v.paso * 3); break;
      case 'permiso': await dadoObras(e.cara); api.sonido(e.cara === 'rojo' ? 'error' : 'ok'); aviso(`<img class="htdp" src="${IMG({ verde: 'dado-concedido', rojo: 'dado-alud', H: 'dado-cuadrilla', x2: 'dado-temporal' }[e.cara])}" alt=""> ${{ verde: 'Concedido', rojo: '¡Alud! Permiso DENEGADO', H: 'Cuadrilla de invierno: GRATIS', x2: 'Temporal: a DOBLE precio' }[e.cara]}`, true); await pausa(v.paso * 6); break;
      case 'estancia': aviso(`${S.jug[e.j].nombre} se aloja ${e.noches} noche${e.noches > 1 ? 's' : ''} en ${HOTELES[e.h].nombre}: ${eur(e.coste)}`); await pausa(v.paso * 4); break;
      case 'compra': case 'obra': case 'inst': case 'entrada': case 'vendido': api.sonido('ok'); if (V) pintarV(); await pausa(v.paso * 3); break;
      case 'demolido': case 'quiebra': api.sonido('perder'); await pausa(v.paso * 4); break;
      case 'extra': aviso('¡Un 6! Vuelve a tirar.'); break;
      case 'fin': api.sonido('ganar'); if (!S.reg) { S.reg = true; api.registrar({ res: S.jug[S.ganador] && !S.jug[S.ganador].cpu ? 'victoria' : 'derrota', variante: `${S.jug.length} jugadores` }); } break;
    }
  }
}
let nLog = 0, tAviso = 0;
// Dado de permiso de obras: cubo en el lago con sus 6 caras (3 concedido, alud, cuadrilla, temporal), que rueda y se para en el resultado
const IMG_PERMISO = { verde: 'dado-concedido', rojo: 'dado-alud', H: 'dado-cuadrilla', x2: 'dado-temporal' };
const POS_CARA = ['', 'rotateY(180deg)', 'rotateY(90deg)', 'rotateY(-90deg)', 'rotateX(90deg)', 'rotateX(-90deg)'];
async function dadoObras(cara) {
  const host = $('#htDado'); if (!host) return;
  const idx = DADO_PERMISO.map((c, i) => c === cara ? i : -1).filter(i => i >= 0), f = idx[Math.floor(Math.random() * idx.length)];
  const d3 = host.querySelector('.dado3d'); if (d3) d3.style.visibility = 'hidden';
  const esc3 = document.createElement('div'); esc3.className = 'htcubo-esc';
  esc3.innerHTML = `<div class="htcubo">${DADO_PERMISO.map((c, i) => `<img style="transform:${POS_CARA[i]} translateZ(var(--hc))" src="${IMG(IMG_PERMISO[c])}" alt="" draggable="false">`).join('')}</div>`;
  host.append(esc3); const cubo = esc3.firstChild;
  cubo.style.transform = 'rotateX(-25deg) rotateY(-30deg)'; void cubo.offsetWidth;
  const g = [0, 180, -90, 90, -90, 90][f], fin = f < 4 ? `rotateX(720deg) rotateY(${1080 + g}deg)` : `rotateX(${720 + g}deg) rotateY(1080deg)`;
  cubo.style.transition = 'transform 1.5s cubic-bezier(.2,.7,.25,1)'; cubo.style.transform = fin;
  api.sonido('dado'); await pausa(2500);
  esc3.remove(); if (d3) d3.style.visibility = '';
}
if (typeof window !== 'undefined') window.__htDadoObras = cara => dadoObras(cara);   // gancho de pruebas
function aviso(t, html) { const m = $('#htMsg'); if (!m) return; if (html) m.innerHTML = t; else m.textContent = t; m.classList.add('on'); clearTimeout(tAviso); tAviso = setTimeout(() => m.classList.remove('on'), 2600); }

/* ---------- control del turno ---------- */
async function ejecutar(d) {
  const s = ses; bloqueado = true; pintar();
  let r = M.decidir(S, d);
  if (!r.ok) { api.sonido('error'); if (S.jug[M.actor(S)].cpu) { console.error('Decisión de CPU inválida', d, r.msg); r = M.decidir(S, fallback()); } if (!r.ok) { bloqueado = false; pintar(); return false; } }
  await animar(r.ev); if (!vivo || s !== ses) return false;
  bloqueado = false; if (r.ev.some(e => e.t === 'turno' || e.t === 'extra')) { dadoVis = 0; sel = null; plan = {}; }
  sel = ['ayto', 'entLibre'].includes(S.fase) ? sel : null; if (S.fase !== 'obras') plan = {};
  pintar(); guardar(); return true;
}
const fallback = () => ({ tirar: { t: 'tirar' }, deuda: { t: 'vender', h: M.titulos(S, S.turno)[0] }, subasta: { t: 'retirar' } }[S.fase] || { t: 'saltar' });
let corriendo = false;
async function ciclo() {
  if (corriendo) return; corriendo = true; const s = ses;
  try {
    while (vivo && s === ses && S && S.fase !== 'fin') {
      const j = M.actor(S); if (!S.jug[j].cpu) break;
      pintar(); await pausa(vel().bot); if (!vivo || s !== ses) return;
      if (!(await ejecutar(M.cpuDecide(S)))) break;
    }
  } finally { if (s === ses) corriendo = false; }
  if (vivo && s === ses && S) { pintar(); if (S.fase === 'fin') final(); }
}
async function humano(d) {
  if (bloqueado || corriendo || !S || S.fase === 'fin') return; if (S.jug[M.actor(S)].cpu) return;
  if (!(await ejecutar(d))) return; ciclo(); if (S && S.fase === 'fin') final();
}
function final() { api.sonido('ganar'); }

/* ---------- entrada ---------- */
function alEscribir(e) { const i = e.target.dataset.name; if (i != null) { cfg.jug[+i][0] = e.target.value; api.setPref('cfg', cfg); } }
function clic(e) {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tipo) { const [i, t] = d.tipo.split(','); cfg.jug[+i][1] = t; api.setPref('cfg', cfg); return setup(); }
  if (d.limite != null && d.limite !== '') { cfg.limite = +d.limite; api.setPref('cfg', cfg); return setup(); }
  if (d.nivel) { cfg.nivel = +d.nivel; api.setPref('cfg', cfg); return setup(); }
  if (d.ficha != null && d.ficha !== '') return elegirFicha(+d.ficha);
  if (d.vel) { cfg.vel = d.vel; api.setPref('cfg', cfg); return S ? pintar() : setup(); }
  const a = d.ac; if (!a) return; const [k, arg] = a.split(':');
  switch (k) {
    case 'start': return empezar();
    case 'aspecto': return asp.abrir();
    case 'reglas': return reglas();
    case 'nueva': return nuevaSetup();
    case 'hoteles': return hoteles();
    case 'leyenda': return leyenda();
    case 'historial': return historial();
    case 'tirar': return humano({ t: 'tirar' });
    case 'inst': return humano({ t: 'instalacion', h: arg });
    case 'saltar': return humano({ t: 'saltar' });
    case 'comprar': return humano({ t: 'comprar', h: arg });
    case 'fase': return humano({ t: 'fase', h: arg });
    case 'vender': return humano({ t: 'vender', h: arg });
    case 'retirar': return humano({ t: 'retirar' });
    case 'puja': return humano({ t: 'pujar', cant: +arg });
    case 'permiso': return humano({ t: 'obras', plan: planArr() });
    case 'plan+': if (planCoste(arg) >= 0) plan[arg] = (plan[arg] || 0) + 1; return pintar();
    case 'plan-': plan[arg] = Math.max(0, (plan[arg] || 0) - 1); return pintar();
    case 'ent': {
      if (bloqueado) return; sel = { h: arg }; pintar();
      const ops = M.legales(S).entradas.filter(o => o.h === arg); if (ops.length === 1) humano({ t: 'entrada', h: arg, sq: ops[0].sq }); return;
    }
    case 'entauto': {
      if (!sel) return; const j = M.actor(S), ops = M.legales(S).entradas.filter(o => o.h === sel.h).sort((x, y) => M.puntuaEntrada(S, j, y.sq) - M.puntuaEntrada(S, j, x.sq));
      if (ops[0]) humano({ t: 'entrada', h: sel.h, sq: ops[0].sq }); return;
    }
  }
}
function alTocar(t) {
  if (!S) return;
  if (t.tipo === 'casilla') {
    if (!bloqueado && (S.fase === 'ayto' || S.fase === 'entLibre') && sel && sel.h && !S.jug[M.actor(S)].cpu) {
      const o = M.legales(S).entradas.find(x => x.h === sel.h && x.sq === t.id); if (o) return humano({ t: 'entrada', h: sel.h, sq: t.id });
    }
    return leyenda(TIPO[t.id], t.id);
  }
  if (t.tipo === 'lote') modal(`${HOTELES[t.id].nombre}`, fichaHotel(t.id));
}

/* ---------- fichas de hotel y diálogos ---------- */
function fichaHotel(h) {
  const D = HOTELES[h], H = S.hot[h], n = nEdif(h), dueno = H.dueno >= 0 ? S.jug[H.dueno] : null;
  const fila = (nom, coste, renta, hecho) => `<tr class="${hecho ? 'hecho' : ''}"><td>${hecho ? '✅' : '▫️'} ${nom}</td><td>${eur(coste)}</td><td>${renta ? eur(renta) : '—'}</td></tr>`;
  return `<div class="htcarta" style="--g:${D.color}"><div class="htcab"><img class="htcabimg" src="${IMG(D.img)}" alt="" draggable="false">${D.nombre}<small>${dueno ? 'Propietario: ' + esc(dueno.nombre) : 'Terreno libre'} · ${H.etapa ? '★'.repeat(Math.min(5, H.etapa)) : 'sin edificar'}${H.inst ? ' · ' + icInst(h) : ''}</small></div>
    <table class="tabla"><thead><tr><th></th><th>Coste</th><th>Noche</th></tr></thead><tbody>
      ${fila('Terreno', D.tierra, 0, H.dueno >= 0)}
      ${D.edif.map((e, k) => fila(k === 0 ? 'Edificio principal' : 'Ampliación ' + k, e.c, e.r, H.etapa > k)).join('')}
      ${fila('Instalación de ocio', D.inst.c, D.inst.r, H.inst)}
    </tbody></table></div>
    <p class="note">Acceso: ${eur(D.entrada)} (máximo ${MAX_ENTRADAS}). Accesos abiertos: <b>${H.ents.length}</b>. Si un rival cae en uno, paga noches × tarifa actual: <b>${eur(M.tarifaDe(S, h))}</b>/noche.${H.dueno >= 0 && H.etapa === 0 ? ' El terreno vacío puede comprarse a mitad de precio por otro jugador que caiga en una casilla de compra junto a él.' : ''}</p>`;
}
const SVG_PISTA = `<svg class="hti htpista" viewBox="0 0 64 64" aria-hidden="true"><path d="M-2 52 C14 40 18 30 30 28 S50 22 66 8 V66 H-2Z" fill="#F4F8FF" stroke="#2C3E5C" stroke-width="3" stroke-linejoin="round"/><path d="M6 60 C20 46 26 38 36 34 S54 28 62 20" fill="none" stroke="#6E88AE" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 9"/><path d="M-2 40 C10 30 20 20 30 18 S48 12 66 -2" fill="none" stroke="#2C3E5C" stroke-width="3" stroke-linecap="round"/><path d="M42 44 l5 -12 5 12z M49 46 l4 -9 4 9z" fill="#2E7D5B" stroke="#1B4D38" stroke-width="2" stroke-linejoin="round"/></svg>`;
function leyenda(resalta, sq) {
  const aqui = S && S.fase !== 'fin' ? TIPO[S.jug[S.turno].pos] : null, tipo = resalta || aqui, cont = document.createElement('div');
  const items = [...Object.entries(INFO_TIPO).map(([k, I]) => ({ k, ico: I.ico, corto: I.corto || 'PISTA', nombre: I.nombre, desc: I.desc, color: I.color })), ...EXTRA_LEYENDA.map(e => ({ k: '', ico: e.ico, corto: '', nombre: e.nombre, desc: e.desc, color: e.color }))];
  let extra = '';
  if (sq != null) { const h = S && S.entDe[sq]; extra = `<p class="note">Casilla tocada: <b>${esc(NOMBRE_CASILLA(sq))}</b>${h ? ` · Acceso de <b>${HOTELES[h].nombre}</b>${S.hot[h].dueno >= 0 ? ' (de ' + esc(S.jug[S.hot[h].dueno].nombre) + ')' : ''}` : ''}.</p>`; }
  const sw = it => `<span class="htlsw" style="background:${it.color}"><b>${it.ico === 'pista' ? SVG_PISTA : it.ico ? ic(it.ico) : ''}</b>${it.corto ? `<small>${it.corto}</small>` : ''}</span>`;
  cont.innerHTML = extra + `<div class="htgrid c3">${items.map((it, i) => `<button type="button" class="htcel ${it.k && it.k === tipo ? 'on' : ''}" data-i="${i}">${sw(it)}<span class="htnom">${it.nombre}</span></button>`).join('')}</div><p class="note">Toca una casilla o marca para ver su explicación.</p>`;
  cont.addEventListener('click', e => { const b = e.target.closest('.htcel'); if (!b) return; const it = items[+b.dataset.i];
    modal(it.nombre, `<div class="htley1">${sw(it)}<p>${it.desc}</p>${it.k && it.k === aqui ? '<em>← estás aquí</em>' : ''}</div>`); });
  modal('📖 Leyenda de casillas', cont);
}
function hoteles() {
  if (!S) return;
  const cont = document.createElement('div');
  cont.innerHTML = `<div class="htgrid c4">${IDS_HOTEL.map(h => { const H = S.hot[h], d = H.dueno >= 0 ? S.jug[H.dueno] : null;
    return `<button type="button" class="htcel ht-h" data-h="${h}" aria-label="${HOTELES[h].nombre}"><span class="htmin"><img src="${IMG(HOTELES[h].img)}" alt="" draggable="false"><span class="htpl" style="background:${HOTELES[h].color}">${HOTELES[h].nombre}</span>${d ? `<i class="htdue" style="background:${colP(d)}"></i>` : ''}</span><small class="htsub2">${d ? esc(d.nombre) : 'libre'}${estrellas(h) ? ' ' + estrellas(h) : ''}<br>${eur(M.tarifaDe(S, h))}/noche</small></button>`; }).join('')}</div><p class="note">Toca un hotel para ver su ficha: precios, ampliaciones, accesos y tarifa.</p>`;
  cont.addEventListener('click', e => { const b = e.target.closest('.htcel'); if (!b || !S) return; const h = b.dataset.h; modal(`<i class="htpt" style="background:${HOTELES[h].color}"></i>${HOTELES[h].nombre}`, fichaHotel(h)); });
  modal('🏨 Hoteles', cont);
}
function historial() {
  if (!S) return;
  modal('📜 Historial', `<ul class="htlog">${S.log.slice(-80).reverse().map(t => `<li>${esc(t)}</li>`).join('')}</ul>`);
}
function modal(titulo, cuerpo) {
  const m = document.createElement('div'); m.className = 'modal htmodal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
  const h = document.createElement('div'); h.className = 'hoja'; h.innerHTML = `<h2>${titulo}</h2><div class="cuerpo"></div><div class="bar"><button type="button" class="btn on">Cerrar</button></div>`;
  const c = h.querySelector('.cuerpo'); if (typeof cuerpo === 'string') c.innerHTML = cuerpo; else c.append(cuerpo);
  m.append(h); document.body.append(m);
  const fin = () => { m.remove(); document.removeEventListener('keydown', tecla); }, tecla = e => { if (e.key === 'Escape') fin(); };
  h.querySelector('.btn').addEventListener('click', fin); m.addEventListener('click', e => { if (e.target === m) fin(); }); document.addEventListener('keydown', tecla);
}
function reglas() {
  api.modal('Cumbre Blanca', `<ul>
    <li><b>Objetivo</b>: ser el último jugador en pie. Cada uno empieza con ${eur(DINERO_INICIAL)} y su ficha en la Taquilla de forfaits (la salida).</li>
    <li>Tira el dado en el lago helado y avanza por la pista. Las fichas no comparten casilla (si está ocupada, avanzas a la siguiente libre). Con un <b>6</b> vuelves a tirar al terminar.</li>
    <li>${ic('taquilla')} <b>Taquilla de forfaits</b> (la salida): al pasar de largo cobras ${eur(SALARIO)}, y si caes justo encima, el doble: ${eur(SALARIO * 2)} (con 3-4 jugadores, deja de pagar cuando quedan dos).</li>
    <li>${ic('cartel')} <b>Parcela en venta</b>: compras el terreno de un hotel pegado a esa casilla (uno por turno). No puedes construir en él hasta tu siguiente turno. Si el terreno de un rival sigue <b>vacío</b>, puedes quedártelo por la mitad del precio (compra obligatoria).</li>
    <li>${ic('mazo')} <b>Permiso de obras</b>: necesitas algún terreno. Declaras lo que construyes (edificio principal, luego ampliaciones, en orden) y tiras el dado de permiso: <b>concedido</b> (pagas), <b>Alud</b> denegado, <b>H</b> cuadrilla gratis, <b>×2</b> temporal a doble precio. Si te lo conceden, tienes que construir y pagar (si no llegas, subastas hoteles).</li>
    <li><b>Instalaciones de ocio</b>: con el hotel completo, antes de tirar puedes comprar su instalación (sin permiso). Sube mucho la tarifa.</li>
    <li>${ic('oficina')} Al cruzar la <b>Oficina de Montaña</b> compras un <b>acceso</b> por cada hotel con edificio principal (en una casilla de la pista junto a su terreno; máximo ${MAX_ENTRADAS}, uno por casilla). ${ic('pase')} En «Pase libre» lo pones gratis; ${ic('cuadrilla')} «Cuadrilla de invierno» te regala un edificio.</li>
    <li><b>Estancias</b>: si caes en un acceso de un hotel ajeno, tiras el dado para saber las noches y pagas noches × tarifa por noche del hotel (según lo construido).</li>
    <li><b>Deudas</b>: si no puedes pagar, subastas hoteles enteros entre los demás (sin precio mínimo). Si nadie puja, el hotel se derriba. Sin dinero ni hoteles, quedas eliminado.</li>
    <li>Cada jugador elige su ficha (20 figuras de nieve) y su color en <b>🎨 Fichas</b>. Los precios son una versión propia de los de 1986 a menor escala; el trazado es propio y se ha simplificado el «robo» de accesos y el reparto de dinero.</li>
  </ul>`);
}
