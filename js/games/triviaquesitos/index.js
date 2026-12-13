import { mkRender } from '../../core/marcador.js';
import { pieMenu } from '../../core/pie.js';
import { $, esc, esperar } from '../../core/dom.js';
import { grupoTableroDN } from '../../core/aspectos.js';
import { grupoFigura, figuraTintada } from '../../core/figuras.js';
import * as T from './motor.js';

const FORMAS = ['circulo', 'estrella', 'diamante', 'cuadrado'];
let S = null, api = null, asp = null, root = null, timer = null, rodando = false, cfg = { modo: 'opciones', nivel: 'medio', banco: 'mix', jug: [['Tú', 'h'], ['CPU 1', 'c'], ['CPU 2', 'c'], ['CPU 3', 'c']] }, reg = false;

/* ---------- validación / resumen ---------- */
export function validar(d) { const s = d && T.validar(d.s); return s ? { s, reg: !!d.reg } : null; }
export const migrarV1 = d => d;
export function resumen(d) {
  const s = d.s;
  return s.fase === 'fin' ? { texto: `${s.jug.length} jugadores · ganó ${s.jug[s.ganador].nombre}`, fin: true } : { texto: `${s.jug.length} jugadores · ronda ${s.ronda} · ${s.jug[s.turno].nombre}`, fin: false };
}

/* ---------- ciclo de vida ---------- */
export async function mount(r, a) {
  api = a; root = r; rodando = false;
  asp = api.aspecto([grupoTableroDN('Tablero'), grupoFigura({ clave: 'ficha', titulo: 'Fichas de los jugadores', def: 'canica' })], () => { if (S) pintar(); });
  await api.css(new URL('./triviaquesitos.css', import.meta.url));
  const c0 = api.pref('cfg', null); if (c0 && ['opciones', 'escribir'].includes(c0.modo) && T.NIVEL[c0.nivel] && Array.isArray(c0.jug) && c0.jug.length === 4) cfg = { ...c0, banco: T.BANCOS[c0.banco] ? c0.banco : 'mix', jug: c0.jug.map(([n, t]) => [String(n).slice(0, 14), ['h', 'c', 'n'].includes(t) ? t : 'c']) };
  const g = api.cargar(); S = g ? g.s : null; reg = g ? g.reg : false;
  root.addEventListener('click', clic); root.addEventListener('input', alEscribir); root.addEventListener('keydown', alTecla);
  api.barra({ nueva: async () => { if (S && S.fase !== 'fin' && !await api.confirmar('¿Abandonar la partida actual?')) return; clearTimeout(timer); empezar(); },
    salir: () => { clearTimeout(timer); api.borrar(); location.hash = '#/cat/palabras'; },
    pausar: () => clearTimeout(timer),
    reanudar: () => { if (S && S.fase !== 'fin') bucle(); },
    config: { valores: () => ({ jug: cfg.jug.map(j => [j[0], j[1]]), banco: cfg.banco, modo: cfg.modo, nivel: cfg.nivel }), grupos: v => [{ jugadores: true, clave: 'jug', seccion: 'Jugadores', icono: '👥', colores: T.COLORES_J, minimo: 2 }, { seccion: 'Partida', icono: '🎮', clave: 'banco', titulo: 'Preguntas', opciones: Object.entries(T.BANCOS) }, { seccion: 'Partida', clave: 'modo', titulo: 'Respuestas', opciones: [['opciones', '4 opciones'], ['escribir', 'Escribir']] }, { seccion: 'Dificultad', icono: '🧠', clave: 'nivel', titulo: 'Dificultad de la CPU', opciones: Object.entries(T.NIVEL).map(([k, x]) => [k, x.nombre]) }], aplicar: v => { cfg.jug = v.jug.map(([n, t]) => [n, t]); cfg.banco = v.banco; cfg.modo = v.modo; cfg.nivel = v.nivel; empezar(); } } });
  api.menu([{ texto: 'Nueva partida', accion: nuevaSetup }, { texto: '🎨 Apariencia', accion: () => asp.abrir() }, { texto: '📖 Reglas', accion: reglas }]);
  if (S) { armar(); pintar(); bucle(); } else setup();
}
export function unmount() { clearTimeout(timer); if (root) { root.removeEventListener('click', clic); root.removeEventListener('input', alEscribir); root.removeEventListener('keydown', alTecla); } S = null; asp = null; }
function guardar() { if (!S) return; const d = { s: S, reg }; const r = resumen(d); api.guardar(d, r.texto, r.fin); }

/* ---------- pantallas ---------- */
function setup() {
  S = null; clearTimeout(timer); const n = cfg.jug.filter(j => j[1] !== 'n').length;
  root.innerHTML = `<p class="note">¡Prepara la maleta! Recorre el mundo respondiendo preguntas de cultura general (tipo test o definiciones) y reúne los 6 sellos de tu pasaporte. Después, vuela al centro del mundo para la pregunta final.</p>
    ${cfg.jug.map(([nom, t], i) => `<div class="jugfila" style="--c:${T.COLORES_J[i]}"><span class="jf-dot"></span><input class="nom" data-name="${i}" maxlength="14" value="${esc(nom)}" aria-label="Nombre del jugador ${i + 1}"><div class="seg">${[['h', 'Persona'], ['c', 'CPU'], ['n', 'Nadie']].map(([k, l]) => `<button class="btn ${t === k ? 'on' : ''}" data-tipo="${i},${k}">${l}</button>`).join('')}</div></div>`).join('')}
    <div class="bar"><span class="lbl">Preguntas</span><div class="seg">${Object.entries(T.BANCOS).map(([k, l]) => `<button class="btn ${cfg.banco === k ? 'on' : ''}" data-banco="${k}">${l}</button>`).join('')}</div></div>
    <div class="bar"><span class="lbl">Respuestas</span><div class="seg"><button class="btn ${cfg.modo === 'opciones' ? 'on' : ''}" data-modo="opciones">4 opciones</button><button class="btn ${cfg.modo === 'escribir' ? 'on' : ''}" data-modo="escribir">Escribir</button></div></div>
    <div class="bar"><span class="lbl">Dificultad de la CPU</span><div class="seg">${Object.entries(T.NIVEL).map(([k, v]) => `<button class="btn ${cfg.nivel === k ? 'on' : ''}" data-niv="${k}">${v.nombre}</button>`).join('')}</div></div>
    ${pieMenu({ deshabilitado: n < 2 })}
    <p class="note">Viajes y Destinos, Folklore y Tradiciones, Cuentos y Monumentos, Relatos y Museos, Naturaleza y Cultura y Curiosidades del Mundo.</p>`;
}
function armar() {
  root.innerHTML = `<div class="mk" id="tvJ"></div><svg class="tvb" id="tvB" viewBox="0 0 700 1000" role="img" aria-label="Tablero ovalado de Pasaporte"></svg><div class="tvpanel" id="tvP"></div><div class="tvov" id="tvQ" hidden></div><ul class="tvlog" id="tvL"></ul>
    ${api.barraHtml()}`;
}
async function nuevaSetup() { if (S && S.fase !== 'fin' && !await api.confirmar('¿Abandonar la partida actual?')) return; clearTimeout(timer); api.borrar(); setup(); }
function empezar() {
  const jugadores = cfg.jug.map(([nombre, t]) => ({ nombre: nombre.trim() || 'Jugador', cpu: t === 'c', activo: t !== 'n' })).filter(j => j.activo);
  api.setPref('cfg', cfg); S = T.crear({ nCat: 6, modo: cfg.modo, nivel: cfg.nivel, banco: cfg.banco, jugadores }); reg = false; armar(); pintar(); guardar(); bucle();
}

/* ---------- tablero SVG (ovalado 7:10: anillo de 36 casillas + 6 radios + centro) ---------- */
const VW = 700, VH = 1000, CX = 350, CY = 500, RX = 292, RY = 442, R0 = 80;
const GEO = (() => {                                                   // posición (x,y,ángulo) de cada casilla, repartidas a igual distancia sobre la elipse
  const M = 4000, pts = [], acum = [0]; for (let k = 0; k <= M; k++) { const t = -Math.PI / 2 + k / M * 2 * Math.PI; pts.push([CX + RX * Math.cos(t), CY + RY * Math.sin(t), t]); if (k) acum.push(acum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); }
  const L = acum[M], n = [];
  for (let i = 0; i < T.ANILLO; i++) { const d = i * L / T.ANILLO; let k = 0; while (acum[k + 1] < d) k++; const f = (d - acum[k]) / (acum[k + 1] - acum[k]), x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, y = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f; n.push({ x, y, ang: Math.atan2(pts[k + 1][1] - pts[k][1], pts[k + 1][0] - pts[k][0]) }); }
  for (let k = 0; k < 6; k++) {                                        // radios: de cada nudo hacia el centro (j = 0 junto al nudo)
    const H = n[k * 6], dx = CX - H.x, dy = CY - H.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, ex = CX - ux * R0, ey = CY - uy * R0, ang = Math.atan2(dy, dx);
    for (let j = 0; j < 4; j++) { const f = (j + 1) / 4.7; n[36 + k * 4 + j] = { x: H.x + (ex - H.x) * f, y: H.y + (ey - H.y) * f, ang }; }
  }
  n[T.CENTRO] = { x: CX, y: CY, ang: 0 }; return n;
})();
const estrella = (x, y, R) => Array.from({ length: 10 }, (_, k) => { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? R * .5 : R; return `${(x + Math.cos(a) * q).toFixed(1)},${(y + Math.sin(a) * q).toFixed(1)}`; }).join(' ');
function ficha(forma, x, y, col, ini, activa) {
  const url = figuraTintada(forma, col, () => { if (S) pintar(); });
  if (url) { const w = activa ? 27 : 23; return `<ellipse cx="${x}" cy="${y + w * .34}" rx="${w * .34}" ry="${w * .1}" fill="#000" opacity=".25"/>${activa ? `<circle cx="${x}" cy="${y}" r="${w * .62}" fill="none" stroke="${col}" stroke-width="2" opacity=".7"/>` : ''}<image href="${url}" x="${(x - w / 2).toFixed(1)}" y="${(y - w * .6).toFixed(1)}" width="${w}" height="${w}" preserveAspectRatio="xMidYMid meet" style="pointer-events:none"/>`; }
  const R = activa ? 9.5 : 8, cl = activa ? 'tok act' : 'tok';
  const f = forma === 'estrella' ? `<polygon class="${cl}" points="${estrella(x, y, R + 2)}" fill="${col}" stroke-linejoin="round"/>` : forma === 'diamante' ? `<polygon class="${cl}" points="${x},${y - R - 1.5} ${x + R + 1},${y} ${x},${y + R + 1.5} ${x - R - 1},${y}" fill="${col}" stroke-linejoin="round"/>` : forma === 'cuadrado' ? `<rect class="${cl}" x="${x - R + .5}" y="${y - R + .5}" width="${(R - .5) * 2}" height="${(R - .5) * 2}" rx="3" fill="${col}"/>` : `<circle class="${cl}" cx="${x}" cy="${y}" r="${R}" fill="${col}"/>`;
  return f + `<text class="toc" x="${x}" y="${y + 3}">${esc(ini)}</text>`;
}
const IMG = 'img/pasaporte/', CK = ['viajes', 'cuentos', 'naturaleza', 'relatos', 'folklore', 'curiosidades'];
const DECO = ['avion', 'globo-aerostatico', 'tren', 'barco', 'piramides', 'torre', 'taj', 'reloj', 'rosa-vientos'];
const DEFS = '<defs><clipPath id="tvcc" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".47"/></clipPath><clipPath id="tvcr" clipPathUnits="objectBoundingBox"><rect width="1" height="1" rx=".16"/></clipPath><clipPath id="tvct"><rect width="700" height="1000" rx="10"/></clipPath></defs>';
const DECOS = (() => {                                                 // 9 adornos en los huecos entre radios: uno por hueco (cerca del anillo) y tres más pequeños hacia el centro
  const ang = k => Math.atan2(GEO[k * 6].y - CY, GEO[k * 6].x - CX), r = [];
  for (let k = 0; k < 6; k++) { let a0 = ang(k), a1 = ang((k + 1) % 6); while (a1 < a0) a1 += 2 * Math.PI; const m = (a0 + a1) / 2, d = Math.hypot(RX * Math.cos(m), RY * Math.sin(m)); r.push({ x: CX + Math.cos(m) * d * .6, y: CY + Math.sin(m) * d * .6, w: 92 }); }
  [0, 2, 4].forEach(k => { const b = r[k]; r.push({ x: CX + (b.x - CX) * 1.3, y: CY + (b.y - CY) * 1.3, w: 52 }); });
  return r;
})();
const sector = (r1, r2, a0, a1) => { const P = (r, a) => [CX + r * Math.cos(a), CY + r * Math.sin(a)], [x0, y0] = P(r2, a0), [x1, y1] = P(r2, a1), [x2, y2] = P(r1, a1), [x3, y3] = P(r1, a0); return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r2} ${r2} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}A${r1} ${r1} 0 0 0 ${x3.toFixed(1)} ${y3.toFixed(1)}Z`; };
function tablero() {
  const cats = T.categorias(), yo = S.jug[S.turno], humano = !yo.cpu && S.fase === 'mover';
  let h = `${DEFS}<rect class="tbg" width="${VW}" height="${VH}" rx="10"/><image href="${IMG}fondo-mapa.webp" width="${VW}" height="${VH}" preserveAspectRatio="xMidYMid slice" opacity=".4" clip-path="url(#tvct)" style="pointer-events:none"/><ellipse class="tvia" cx="${CX}" cy="${CY}" rx="${RX}" ry="${RY}" fill="none" stroke-width="64"/>`;
  for (let k = 0; k < 6; k++) { const H = GEO[k * 6], E = GEO[36 + k * 4 + 3]; h += `<line class="tvia" x1="${H.x.toFixed(1)}" y1="${H.y.toFixed(1)}" x2="${CX}" y2="${CY}" stroke-width="14"/>`; }
  DECOS.forEach((d, k) => { h += `<image href="${IMG}deco-${DECO[k]}.webp" x="${(d.x - d.w / 2).toFixed(1)}" y="${(d.y - d.w / 2).toFixed(1)}" width="${d.w}" height="${d.w}" clip-path="url(#tvcc)" opacity=".92" style="pointer-events:none"/>`; });
  for (let i = 0; i < T.NODOS - 1; i++) {
    const c = T.casilla(S, i), g = GEO[i], x = g.x.toFixed(1), y = g.y.toFixed(1), rot = (g.ang * 180 / Math.PI).toFixed(1);
    if (c.tipo === 'sello') { const col = cats[c.cat].color, tiene = yo.q[c.cat]; h += `<circle cx="${x}" cy="${y}" r="35" fill="${col}" class="sq"/><image href="${IMG}sello-${CK[c.cat]}.webp" x="${(g.x - 36).toFixed(1)}" y="${(g.y - 36).toFixed(1)}" width="72" height="72" clip-path="url(#tvcc)"/>${tiene ? `<circle cx="${(g.x + 24).toFixed(1)}" cy="${(g.y - 24).toFixed(1)}" r="11" fill="#12B76A" stroke="#fff" stroke-width="3"/><text x="${(g.x + 24).toFixed(1)}" y="${(g.y - 19).toFixed(1)}" class="chk">✓</text>` : ''}`; continue; }
    const s = i >= T.ANILLO ? 38 : 48, col = c.tipo === 'repite' ? 'var(--tb-alt)' : cats[c.cat].color;
    if (c.tipo === 'repite') { h += `<circle class="sq" cx="${x}" cy="${y}" r="${s / 2}" fill="${col}"/><image href="${IMG}vuelo-directo.webp" x="${(g.x - s / 2 - 1).toFixed(1)}" y="${(g.y - s / 2 - 1).toFixed(1)}" width="${s + 2}" height="${s + 2}" clip-path="url(#tvcc)"/>`; continue; }
    h += `<rect class="sq" x="${(g.x - s / 2).toFixed(1)}" y="${(g.y - s / 2).toFixed(1)}" width="${s}" height="${s}" rx="${s * .16}" fill="${col}"/><image href="${IMG}casilla-${CK[c.cat]}-${i % 2 + 1}.webp" x="${(g.x - s / 2).toFixed(1)}" y="${(g.y - s / 2).toFixed(1)}" width="${s}" height="${s}" clip-path="url(#tvcr)"/>`;
  }
  // centro: sellos del jugador en turno
  h += `<circle class="hub" cx="${CX}" cy="${CY}" r="${R0}"/><image href="${IMG}centro-mundo.webp" x="${CX - 46}" y="${CY - 46}" width="92" height="92" clip-path="url(#tvcc)" opacity=".38" style="pointer-events:none"/>`;
  const dc = 2 * Math.PI / 6, enFinal = yo.centro && (S.fase === 'pregunta' || S.fase === 'resultado') && S.pregunta && S.pregunta.final;
  cats.forEach((cat, k) => { const tiene = enFinal ? yo.final.includes(k) : yo.q[k]; h += `<path d="${sector(46, 74, -Math.PI / 2 + k * dc + .04, -Math.PI / 2 + (k + 1) * dc - .04)}" fill="${tiene ? cat.color : 'none'}" stroke="${cat.color}" stroke-width="3" opacity="${tiene ? 1 : .45}"/>`; });
  h += `<text class="hn" x="${CX}" y="${CY + 2}">${esc(yo.nombre)}</text><text class="hs" x="${CX}" y="${CY + 20}">${yo.centro ? `final ${yo.final.length}/6` : `${yo.q.filter(Boolean).length}/6 sellos`}</text>`;
  // fichas (se dibujan a doble tamaño porque el tablero es más grande que antes)
  const porCasilla = {}; S.jug.forEach((p, j) => { (porCasilla[p.pos] = porCasilla[p.pos] || []).push(j); });
  S.jug.forEach((p, j) => { const grupo = porCasilla[p.pos], k = grupo.indexOf(j), g = GEO[p.pos], dx = grupo.length > 1 ? (k - (grupo.length - 1) / 2) * 24 : 0; h += `<g transform="translate(${(g.x + dx).toFixed(1)} ${g.y.toFixed(1)}) scale(2.1)">${ficha(asp.valores.ficha, 0, 0, T.COLORES_J[j], p.nombre.trim()[0] ? p.nombre.trim()[0].toUpperCase() : '?', j === S.turno && S.fase !== 'fin')}</g>`; });
  if (humano) S.destinos.forEach(d => { const g = GEO[d]; h += `<circle class="dest" data-nodo="${d}" cx="${g.x.toFixed(1)}" cy="${g.y.toFixed(1)}" r="38"><title>Ir aquí</title></circle>`; });
  $('#tvB').innerHTML = h;
}

/* ---------- pintado ---------- */
function pintar() {
  if (!S || !$('#tvB')) return;
  const cats = T.categorias(), yo = S.jug[S.turno];
  mkRender($('#tvJ'), S.jug.map((p, j) => ({ l: p.nombre + (p.centro ? ' 🏆' : ''), v: `${p.q.filter(Boolean).length}/6`, on: j === S.turno && S.fase !== 'fin', st: `border-color:${T.COLORES_J[j]}` })));
  tablero();
  $('#tvL').innerHTML = S.log.map(l => `<li>${esc(l)}</li>`).join('');
  panel();
}
function panel() {
  const p = $('#tvP'), ov = $('#tvQ'), yo = S.jug[S.turno], cats = T.categorias(), cpu = yo.cpu;
  if (ov && S.fase !== 'pregunta' && S.fase !== 'resultado') { ov.hidden = true; ov.innerHTML = ''; }
  if (S.fase === 'fin') {
    const ganador = S.jug[S.ganador];
    p.innerHTML = `<div class="tvres"><img class="tvgan" src="${IMG}ganador.webp" alt="" draggable="false"><h3>🏆 ¡Gana ${esc(ganador.nombre)}!</h3><table>${S.jug.map((j, k) => `<tr><td>${esc(j.nombre)}</td><td>${j.q.filter(Boolean).length} sellos · ${S.aciertos[k]} aciertos · ${S.fallos[k]} fallos</td></tr>`).join('')}</table></div>`; return;
  }
  if (S.fase === 'tirar') {
    p.innerHTML = rodando ? '<div class="tvdado">🎲 …</div>' : yo.centro ? (cpu ? `<div class="msg">${esc(yo.nombre)} juega la ronda final en el centro…</div>` : `<div class="tvfin0">🏆 Ronda final: acierta <b>${6} preguntas seguidas</b>, una de cada categoría. Si fallas una, lo intentas de nuevo en tu próximo turno.</div><div class="bar" style="justify-content:center"><button class="btn on" data-ac="centro">🏆 Empezar la ronda final</button></div>`)
      : cpu ? `<div class="msg">${esc(yo.nombre)} tira el dado…</div>` : '<div class="mk mka"><button class="btn on" data-ac="tirar">🎲 Tirar el dado</button></div>';
  } else if (S.fase === 'mover') {
    p.innerHTML = `<div class="tvdado">🎲 ${S.dado}</div>` + (cpu ? `<div class="msg" style="text-align:center">${esc(yo.nombre)} elige su destino…</div>` : `<div class="msg" style="text-align:center">Toca una de las casillas que parpadean en el tablero (los radios cruzan hasta el otro lado)</div>`);
  } else {
    const q = S.pregunta, cat = cats[q.cat], resuelta = S.fase === 'resultado';
    let cuerpo = '';
    if (S.modo === 'opciones') cuerpo = `<div class="ops">${q.opciones.map((o, i) => `<button class="op ${resuelta ? (i === q.correcta ? 'ok' : i === q.respuesta ? 'mal' : '') : ''}" data-op="${i}" ${resuelta || cpu ? 'disabled' : ''}>${'ABCD'[i]}. ${esc(o)}</button>`).join('')}</div>`;
    else cuerpo = resuelta ? '' : (cpu ? '' : `<div class="esc"><input id="tvTxt" type="text" autocomplete="off" autocapitalize="sentences" placeholder="${q.fuente === 'c' ? 'Escribe la respuesta…' : 'Escribe el término…'}" aria-label="Tu respuesta"><div class="tvdir"><button class="btn" data-ac="nosé">No lo sé</button><button class="btn on" data-ac="resp">Responder</button></div></div>`);
    const extraFin = !q.final || !resuelta ? '' : q.acierto ? (yo.final.length + 1 >= 6 ? ' · ¡Ronda final completada!' : ` · ¡Vas ${yo.final.length + 1}/${6}! Siguiente categoría…`) : ' · Ronda final fallida: lo intentarás de nuevo en tu próximo turno';
    const fb = resuelta ? `<div class="fb ${q.acierto ? 'ok' : 'mal'}">${q.acierto ? '✔ ¡Correcto!' : '✘ Incorrecto'}${extraFin} · ${S.modo === 'escribir' || !q.acierto ? `Respuesta: ${esc(q.resp)}` : esc(q.resp)}${S.modo === 'escribir' && q.respuesta ? `<br><small style="color:var(--mut)">Tu respuesta: ${esc(String(q.respuesta))}</small>` : ''}</div>` : '';
    const html = `<div class="tvq" style="--c:${cat.color}"><img class="tvban" src="${IMG}banner-${CK[q.cat]}.webp" alt="" draggable="false"><div class="cab"><span>${cat.icono} ${cat.nombre}${q.final ? ` · FINAL ${yo.final.length + 1}/${6}` : ''}</span><small>${q.fuente === 'c' ? '❓ Pregunta' : '📖 ' + esc(q.tema)}</small></div>${q.final ? progresoFinal(yo, cats, q, resuelta) : ''}<div class="def">${esc(q.def)}</div>${cuerpo}${fb}</div>${resuelta && !cpu ? `<div class="bar" style="justify-content:center"><button class="btn on" data-ac="seguir">${q.final && q.acierto && yo.final.length + 1 < 6 ? 'Siguiente pregunta final' : 'Continuar'}</button></div>` : ''}${cpu && !resuelta ? `<div class="msg" style="text-align:center">${esc(yo.nombre)} piensa…</div>` : ''}`;
    const gana = resuelta && q.acierto && !q.final && (() => { const c = T.casilla(S, yo.pos); return c.tipo === 'sello' && !yo.q[c.cat] ? cats[c.cat].nombre : ''; })();
    p.innerHTML = '';
    ov.innerHTML = `<div class="tvov-in">${html}${gana ? `<div class="tvsello"><img class="tvest" src="${IMG}sello-estampado.webp" alt="">🛂 ¡Sello de ${esc(gana)} conseguido!</div>` : ''}</div>`; ov.hidden = false;
    if (!resuelta && !cpu && S.modo === 'escribir') setTimeout(() => { const i = $('#tvTxt'); if (i) i.focus({ preventScroll: true }); }, 50);
  }
}

function progresoFinal(yo, cats, q, resuelta) {
  return `<div class="tvfin" aria-label="Progreso de la ronda final">${cats.map((c, k) => { const hecha = yo.final.includes(k) || (resuelta && q.acierto && k === q.cat), actual = k === q.cat && !hecha, fallada = resuelta && !q.acierto && k === q.cat;
    return `<b class="${hecha ? 'on' : ''}${actual && !fallada ? ' act' : ''}${fallada ? ' mal' : ''}" style="--qc:${c.color}" title="${c.nombre}">${hecha ? '✓' : fallada ? '✕' : c.icono}</b>`; }).join('')}</div>`;
}

/* ---------- flujo ---------- */
function bucle() {
  clearTimeout(timer); if (!S) return;
  if (S.fase === 'fin') return cierre();
  const yo = S.jug[S.turno];
  if (S.fase === 'tirar' && yo.cpu) timer = setTimeout(tirarDado, 800);
  else if (S.fase === 'mover' && yo.cpu) timer = setTimeout(() => { T.mover(S, T.cpuDestino(S)); api.sonido('mover'); pintar(); guardar(); bucle(); }, 1100);
  else if (S.fase === 'pregunta' && yo.cpu) timer = setTimeout(() => { T.responder(S, T.cpuRespuesta(S)); api.sonido(S.pregunta.acierto ? 'ok' : 'error'); pintar(); guardar(); bucle(); }, 1700);
  else if (S.fase === 'resultado' && yo.cpu) timer = setTimeout(seguir, 2300);
}
async function tirarDado() {
  if (!S || S.fase !== 'tirar' || rodando) return;
  clearTimeout(timer); rodando = true; api.sonido('dado'); pintar();
  const d = $('#tvP'); for (let k = 0; k < 5; k++) { if (!S) return; if (d) d.innerHTML = `<div class="tvdado">🎲 ${1 + Math.floor(Math.random() * 6)}</div>`; await esperar(90); }
  rodando = false; if (!S) return; T.tirar(S); pintar(); guardar(); bucle();
}
function seguir() { if (!S || S.fase !== 'resultado') return; T.continuar(S); pintar(); guardar(); bucle(); }
function cierre() {
  if (!reg) {
    reg = true; const humanos = S.jug.filter(j => !j.cpu), gan = S.jug[S.ganador];
    api.registrar({ res: humanos.length === 1 ? (!gan.cpu ? 'victoria' : 'derrota') : 'partida', variante: `${S.jug.length} jugadores · 6 sellos` });
    api.sonido(!gan.cpu ? 'ganar' : 'perder'); if (!gan.cpu) api.vibrar([60, 40, 60]);
  }
  pintar(); guardar();
}
function responder(r) { if (!S || S.fase !== 'pregunta' || S.jug[S.turno].cpu) return; T.responder(S, r); api.sonido(S.pregunta.acierto ? 'ok' : 'error'); if (S.pregunta.acierto) api.vibrar(20); pintar(); guardar(); bucle(); }
function alEscribir(e) { if (e.target.dataset && e.target.dataset.name != null) { cfg.jug[+e.target.dataset.name][0] = e.target.value.slice(0, 14); } }
function alTecla(e) { if (e.key === 'Enter' && e.target.id === 'tvTxt') { e.preventDefault(); responder(e.target.value.trim() || null); } }
function clic(e) {
  const b = e.target.closest('button,[data-nodo]'); if (!b) return; const d = b.dataset;
  if (d.tipo) { const [i, k] = d.tipo.split(','); cfg.jug[+i][1] = k; return setup(); }
  if (d.modo) { cfg.modo = d.modo; return setup(); } if (d.banco) { cfg.banco = d.banco; return setup(); } if (d.niv) { cfg.nivel = d.niv; return setup(); }
  if (d.nodo != null && S && S.fase === 'mover' && !S.jug[S.turno].cpu) { if (T.mover(S, +d.nodo)) { api.sonido('mover'); pintar(); guardar(); bucle(); } return; }
  if (d.op != null) return responder(+d.op);
  const a = d.ac;
  if (a === 'start') empezar(); else if (a === 'aspecto') asp.abrir(); else if (a === 'reglas') reglas(); else if (a === 'nueva') nuevaSetup(); else if (a === 'setup') { api.borrar(); setup(); }
  else if (a === 'tirar' || a === 'centro') tirarDado(); else if (a === 'seguir') seguir();
  else if (a === 'resp') responder(($('#tvTxt') && $('#tvTxt').value.trim()) || null); else if (a === 'nosé') responder(null);
}
function reglas() {
  api.modal('Pasaporte', `<ul><li>De 2 a 4 jugadores (personas o CPU). En tu turno <b>tiras el dado</b> y viajas esa cantidad de casillas: tocas una de las casillas que parpadean para elegir tu destino.</li>
    <li>El tablero es un anillo con <b>6 radios</b> que lo cruzan hasta el centro del mundo. Puedes entrar en un radio desde su casilla de sello y <b>atajar por el centro</b> hacia el otro lado (no puedes dar media vuelta en mitad del camino).</li>
    <li>El color de la casilla decide la categoría: Viajes y Destinos, Folklore y Tradiciones, Cuentos y Monumentos, Relatos y Museos, Naturaleza y Cultura o Curiosidades del Mundo. Te dan una pregunta (4 opciones o escribiendo la respuesta).</li>
    <li>Si <b>aciertas</b> vuelves a tirar; si fallas, pasa el turno. Las casillas <b>✈️ Vuelo directo</b> te dejan tirar otra vez sin pregunta.</li>
    <li>Si aciertas en una casilla de <b>sello</b> (el círculo grande con el icono de la categoría), sellas tu pasaporte en esa categoría.</li>
    <li>Con los <b>6 sellos</b> vuelas al centro del mundo y juegas la <b>ronda final</b>: una pregunta de <b>cada categoría</b>, seguidas y sin fallar. Si las aciertas todas, ganas. Si fallas una, pasa el turno y en tu <b>siguiente turno</b> vuelves a intentarlo desde el principio.</li>
    <li>Escribiendo, no importan las mayúsculas ni las tildes, valen las alternativas entre paréntesis y se perdonan erratas leves.</li>
    <li>Las preguntas no se repiten hasta agotar cada categoría.</li></ul>`);
}
