// Vista 2D (SVG) de Cumbre Blanca: tablero 7×13 con casillas 5:4, lago helado en el centro (zona de los dados),
// hoteles con sus fases como imágenes y fichas teñidas. API: mover, pintar(S), resaltar({casillas,lotes}), fichas, recolor, destruir, alTocar.
import { INFO_TIPO, CAJA, MAPA, CAMINO, N, TIPO, HOTELES, IDS_HOTEL, TERRENOS, ANCLAS, LADOS, LAGO, LINEA_BANCO, LINEA_AYTO, nEdif, IMG } from './datos.js';

export const U = 50, V = 40, M = 7;                       // ancho y alto de casilla; margen del marco
export const GEOM = { w: MAPA.W * U + 2 * M, h: MAPA.H * V + 2 * M };
// Rectángulo del lago dentro del tablero, en fracciones (para colocar el dado HTML encima)
export const LAGO_FR = { x: (LAGO.c0 * U + M + 4) / GEOM.w, y: (LAGO.f0 * V + M + 4) / GEOM.h, w: ((LAGO.c1 - LAGO.c0 + 1) * U - 8) / GEOM.w, h: ((LAGO.f1 - LAGO.f0 + 1) * V - 8) / GEOM.h };
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, at = {}, txt) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; return e; };
const im = (n, x, y, w, h = w, at = {}) => el('image', { href: IMG(n), x, y, width: w, height: h, preserveAspectRatio: 'xMidYMid meet', 'pointer-events': 'none', ...at });
const rnd = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const PINOS = ['pino-alto', 'pino-ancho', 'pino-joven'];

export function crearHotel2D(cont) {
  const V2 = { alTocar: null, svg: null };
  const svg = el('svg', { viewBox: `${-M} ${-M} ${GEOM.w} ${GEOM.h}`, class: 'ht2d', role: 'img', 'aria-label': 'Tablero de Cumbre Blanca' });
  svg.style.cssText = 'width:100%;height:100%;display:block;touch-action:manipulation';
  cont.append(svg); V2.svg = svg;
  svg.append(el('defs', {}), el('rect', { x: -M, y: -M, width: GEOM.w, height: GEOM.h, rx: 16, fill: '#e4eef8' }),
    el('image', { href: IMG('fondo'), x: -M, y: -M, width: GEOM.w, height: GEOM.h, preserveAspectRatio: 'xMidYMid slice', opacity: .9, 'pointer-events': 'none' }));
  svg.firstChild.innerHTML = '<filter id="hsh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="1.4" stdDeviation="1.1" flood-opacity=".3"/></filter>';
  const capaLote = el('g'), capaCam = el('g'), capaLago = el('g'), capaEdif = el('g'), capaEnt = el('g'), capaRes = el('g'), capaTok = el('g'), capaTxt = el('g');
  svg.append(capaLote, capaLago, capaCam, capaEdif, capaEnt, capaRes, capaTok, capaTxt);
  const px = (r, c) => [c * U, r * V];
  // lago helado
  const lx = LAGO.c0 * U + 4, ly = LAGO.f0 * V + 4, lw = (LAGO.c1 - LAGO.c0 + 1) * U - 8, lh = (LAGO.f1 - LAGO.f0 + 1) * V - 8;
  capaLago.append(im('lago', lx - 6, ly - 6, lw + 12, lh + 12, { preserveAspectRatio: 'none' }));
  // terrenos
  const celdas = {};
  for (const id of IDS_HOTEL) {
    celdas[id] = [];
    for (const [r, c] of TERRENOS[id]) {
      const [x, y] = px(r, c), col = HOTELES[id].color;
      capaLote.append(el('rect', { x, y, width: U, height: V, fill: col, 'fill-opacity': .18, 'data-lote': id }));
      const e = el('rect', { x: x + 1, y: y + 1, width: U - 2, height: V - 2, fill: 'none', stroke: col, 'stroke-opacity': .6, 'stroke-dasharray': '3 3', 'stroke-width': 1.2, 'pointer-events': 'none' });
      capaLote.append(e); celdas[id].push(e);
    }
  }
  // camino
  CAMINO.forEach(([r, c], i) => {
    const [x, y] = px(r, c), g = el('g', { 'data-sq': i }), t = TIPO[i], I = INFO_TIPO[t];
    g.append(el('rect', { x: x + 1.5, y: y + 1.5, width: U - 3, height: V - 3, rx: 6, fill: '#fff', stroke: '#b8cadb', 'stroke-width': 1.2, filter: 'url(#hsh)' }));
    if (t !== 'N') {
      g.append(el('rect', { x: x + 1.5, y: y + 1.5, width: U - 3, height: 12, rx: 6, fill: I.color }), el('rect', { x: x + 1.5, y: y + 7, width: U - 3, height: 7, fill: I.color }),
        el('text', { x: x + U / 2, y: y + 11, 'text-anchor': 'middle', 'font-size': I.corto.length > 7 ? 6.2 : 7.6, 'font-weight': 900, fill: '#fff', 'pointer-events': 'none' }, I.corto));
      if (I.ico) g.append(im(I.ico, x + U / 2 - 12, y + 15, 24, 23));
    } else g.append(el('path', { d: `M${x + 14} ${y + 24} q5.5 -6 11 0 t11 0`, fill: 'none', stroke: '#b6c9db', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'pointer-events': 'none' }));
    capaCam.append(g);
  });
  // Taquilla de forfaits y Oficina de Montaña: línea que se cruza entre dos casillas
  const linea = (i, color, ico) => {
    const [r1, c1] = CAMINO[i], [r2, c2] = CAMINO[(i + 1) % N], mx = (c1 + c2 + 1) * U / 2, my = (r1 + r2 + 1) * V / 2, h = c2 !== c1;
    capaCam.append(el('rect', { x: h ? mx - 3 : mx - U / 2, y: h ? my - V / 2 : my - 3, width: h ? 6 : U, height: h ? V : 6, fill: color, 'pointer-events': 'none' }));
    capaTxt.append(el('circle', { cx: mx, cy: my, r: 11, fill: '#fff', stroke: color, 'stroke-width': 2.4, 'pointer-events': 'none' }), im(ico, mx - 9, my - 9, 18));
  };
  linea(LINEA_BANCO, '#F2B600', 'taquilla'); linea(LINEA_AYTO, '#2F9BFF', 'oficina');
  // rótulos de hotel
  const rotulos = {}, barras = {};
  for (const id of IDS_HOTEL) {
    const ts = TERRENOS[id], r0 = Math.min(...ts.map(t => t[0])), r1 = Math.max(...ts.map(t => t[0])), c0 = Math.min(...ts.map(t => t[1])), c1 = Math.max(...ts.map(t => t[1]));
    const vert = c1 === c0 && r1 - r0 > 2, cx = (c0 + c1 + 1) * U / 2, cy = (r0 + r1 + 1) * V / 2;
    const t = el('text', { x: vert ? cx + 4 : cx, y: cy + 3, 'text-anchor': 'middle', 'font-size': id === 'boom' ? 7.4 : id === 'waik' ? 9.6 : 8.8, 'font-weight': 800, fill: '#1d2f40', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3, 'pointer-events': 'none' }, HOTELES[id].nombre);
    if (vert) t.setAttribute('transform', `rotate(-90 ${cx} ${cy})`);
    const b = el('g', { 'pointer-events': 'none', display: 'none' }), rb = el('rect', { x: c0 * U + 3, y: r0 * V + 3, width: 30, height: 11, rx: 5.5, fill: '#888', stroke: '#fff', 'stroke-width': 1.2 }), tb = el('text', { x: c0 * U + 18, y: r0 * V + 11.4, 'text-anchor': 'middle', 'font-size': 8, 'font-weight': 900, fill: '#fff' });
    b.append(rb, tb); capaTxt.append(t, b); rotulos[id] = t; barras[id] = { g: b, rect: rb, txt: tb, x: c0 * U + 3 };
  }
  const rectAncla = ([r0, c0, r1, c1], m = 2) => ({ x: c0 * U + m, y: r0 * V + m, width: (c1 - c0 + 1) * U - 2 * m, height: (r1 - r0 + 1) * V - 2 * m });
  // fichas
  const toks = [];
  let escF = 1;
  const posTok = (j, pos, n) => { const [r, c] = CAMINO[pos]; const off = pos === 0 && n > 1 ? (j - (n - 1) / 2) * 11 : 0; return [c * U + U / 2 + off, r * V + V / 2 + 2]; };
  const ponTok = (j, x, y) => { const g = toks[j]; if (g) g.setAttribute('transform', `translate(${x},${y})`); };
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  let nJ = 4;
  V2.mover = async (j, camino, ms = 190) => {
    const g = toks[j]; if (!g) return; g.dataset.anim = '1';
    for (let k = 1; k < camino.length; k++) { const [x, y] = posTok(j, camino[k], nJ); ponTok(j, x, y); await esperar(Math.min(ms, 150)); }
    g.dataset.anim = '';
  };
  V2.fichas = e => { escF = e.esc || 1; };
  const firma = {};
  V2.pintar = S => {
    nJ = S.jug.length;
    S.jug.forEach((p, j) => {
      let g = toks[j];
      if (!g) { g = toks[j] = el('g', { class: 'htfich', 'pointer-events': 'none' }); g.append(el('ellipse', { cx: 0, cy: 11, rx: 12, ry: 3, fill: '#0004' }), el('circle', { r: 12, fill: 'none' }), el('image', {})); capaTok.append(g); }
      const w = (nJ > 1 && p.pos === 0 ? 27 : 33) * escF, im2 = g.lastChild, ring = g.children[1];
      ring.setAttribute('fill', p.img ? 'none' : p.color); ring.setAttribute('r', w / 2 - 2); ring.setAttribute('stroke', p.img ? 'none' : '#fff'); ring.setAttribute('stroke-width', 2);
      if (p.img) { im2.setAttribute('href', p.img); im2.setAttribute('x', -w / 2); im2.setAttribute('y', -w / 2 - 3); im2.setAttribute('width', w); im2.setAttribute('height', w); im2.removeAttribute('display'); } else im2.setAttribute('display', 'none');
      if (!g.dataset.anim) { const [x, y] = posTok(j, p.pos, nJ); ponTok(j, x, y); }
      capaTok.append(g);                                    // la ficha del turno por encima
    });
    for (const id of IDS_HOTEL) {
      const Hh = S.hot[id], D = HOTELES[id], sig = Hh.dueno + '|' + Hh.etapa + '|' + Hh.inst;
      const dueno = Hh.dueno >= 0 ? S.jug[Hh.dueno] : null, sg2 = sig + '|' + (dueno ? dueno.color : '');
      if (firma[id] === sg2) continue;
      firma[id] = sg2;
      for (const e of [...capaEdif.querySelectorAll(`[data-h="${id}"]`)]) e.remove();
      const gg = el('g', { 'data-h': id }), an = ANCLAS[id], ne = nEdif(id), ocupa = new Set();
      for (let k = 0; k < Hh.etapa; k++) { const [a, b, c, d] = an[k]; for (let r = a; r <= c; r++) for (let cc = b; cc <= d; cc++) ocupa.add(r + ',' + cc); }
      let n = 0;
      for (const [r, c] of TERRENOS[id]) {
        if (ocupa.has(r + ',' + c)) continue; n++; const a = rnd(r * 7 + c * 3 + n), b = rnd(r * 5 + c + 9), s = 22 + a * 8;
        gg.append(im(PINOS[Math.floor(a * 3) % 3], c * U + 4 + b * (U - s - 8), r * V + 2 + a * 6, s, s * 1.15, { filter: 'url(#hsh)' }));
      }
      for (let k = 0; k < Hh.etapa; k++) gg.append(im(k === 0 ? D.img : D.img + '-amp', ...Object.values(rectAncla(an[k])), { filter: 'url(#hsh)' }));
      if (Hh.inst) {
        const ai = an[ne], comparte = an.slice(0, ne).some(x => x.join() === ai.join()), a = rectAncla(ai);
        if (comparte) gg.append(im(D.img + '-inst', a.x + a.width - 20, a.y + a.height - 18, 22, 20, { filter: 'url(#hsh)' }));
        else gg.append(im(D.img + '-inst', a.x, a.y, a.width, a.height, { filter: 'url(#hsh)' }));
      }
      capaEdif.append(gg);
      for (const e of celdas[id]) { e.setAttribute('stroke', dueno ? dueno.color : D.color); e.setAttribute('stroke-width', dueno ? 2.6 : 1.2); e.setAttribute('stroke-opacity', dueno ? 1 : .6); e.removeAttribute('stroke-dasharray'); if (!dueno) e.setAttribute('stroke-dasharray', '3 3'); }
      const bq = barras[id], estr = '★'.repeat(Math.min(5, Hh.etapa));
      bq.g.setAttribute('display', Hh.etapa ? '' : 'none'); rotulos[id].setAttribute('display', Hh.etapa ? 'none' : '');
      bq.rect.setAttribute('fill', dueno ? dueno.color : '#888'); bq.rect.setAttribute('width', 8 + estr.length * 6.4); bq.txt.setAttribute('x', bq.x + (8 + estr.length * 6.4) / 2); bq.txt.textContent = estr;
    }
    capaEnt.replaceChildren();
    for (let sq = 0; sq < N; sq++) {
      const h = S.entDe[sq]; if (!h) continue; const l = LADOS[sq].find(x => x.h === h), d = l ? l.d : [-1, 0];
      const x = CAMINO[sq][1] * U + U / 2 + d[1] * 21, y = CAMINO[sq][0] * V + V / 2 + d[0] * 16, vt = d[0] !== 0, dn = S.hot[h].dueno >= 0 ? S.jug[S.hot[h].dueno] : null;
      const g = el('g', { transform: `translate(${x},${y})`, 'pointer-events': 'none' });
      g.append(el('rect', { x: vt ? -10 : -3, y: vt ? -3 : -9, width: vt ? 20 : 6, height: vt ? 6 : 18, rx: 1.6, fill: HOTELES[h].color, stroke: '#fff', 'stroke-width': 1.6 }), el('circle', { r: 2.6, fill: dn ? dn.color : '#fff', stroke: '#fff', 'stroke-width': .8 }));
      capaEnt.append(g);
    }
  };
  V2.resaltar = (cfg = {}) => {
    capaRes.replaceChildren();
    for (const sq of cfg.casillas || []) { const [r, c] = CAMINO[sq]; capaRes.append(el('rect', { x: c * U + 2, y: r * V + 2, width: U - 4, height: V - 4, rx: 7, fill: '#FFC21A', 'fill-opacity': .22, stroke: '#FFC21A', 'stroke-width': 3.5, class: 'h2-pulso', 'data-sq': sq })); }
    for (const h of cfg.lotes || []) for (const [r, c] of TERRENOS[h]) capaRes.append(el('rect', { x: c * U + 1, y: r * V + 1, width: U - 2, height: V - 2, fill: '#FFC21A', 'fill-opacity': .3, stroke: '#FFC21A', 'stroke-width': 2, class: 'h2-pulso', 'data-lote': h }));
  };
  svg.addEventListener('click', e => {
    if (!V2.alTocar) return; const a = e.target.closest('[data-sq]'); if (a) return V2.alTocar({ tipo: 'casilla', id: +a.dataset.sq });
    const b = e.target.closest('[data-lote]'); if (b) V2.alTocar({ tipo: 'lote', id: b.dataset.lote });
  });
  V2.recolor = () => {}; V2.camara = () => {}; V2.destruir = () => svg.remove();
  return V2;
}
