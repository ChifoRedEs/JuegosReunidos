// Ventana «Fichas» común a todos los juegos de 3-4 jugadores (Cumbre Blanca, Aeropuerto, Pasaporte, Juego de la Oca, Ruleta Millonaria):
// cada jugador elige su figura y su color; los colores no se repiten entre los jugadores de la partida.
//   resolver(fich, defFig, defCol, figs) → [{ fig, id, hex }] por asiento (ya sin repetidos)  ·  elegirFicha({ api, titulo, figs, fig, col, usados }) → Promise<{ fig, col } | null>
import { COLORES } from './fichas.js';
import { FIGURAS, urlFigura, fondoFigura } from './figuras.js';
import { el } from './dom.js';

// 16 colores = dos filas completas de 8
export const IDS_FICHA = ['marfil', 'negro', 'dorado', 'bronce', 'rojo-m', 'naranja-m', 'amarillo-m', 'lima-m', 'verde-m', 'turquesa-m', 'azul-m', 'violeta-m', 'rosa-m', 'azul-o', 'verde-o', 'rojo-o'];
export const COL_OPC = IDS_FICHA.map(id => COLORES.find(c => c.id === id));
export const FIGS = FIGURAS.filter(f => f.dir !== 'p');               // animales y vehículos (tienen peana)
export const DEF_COL = ['rojo-m', 'azul-m', 'verde-m', 'amarillo-m'];
export const hexDe = id => (COLORES.find(c => c.id === id) || COLORES[0]).hex;

export function resolver(fich, defFig, defCol = DEF_COL, figs = FIGS) {
  const usados = new Set(), out = [];
  for (let k = 0; k < 4; k++) {
    const f = fich && fich[k] && fich[k][0], c = fich && fich[k] && fich[k][1];
    const fig = figs.some(x => x.id === f) ? f : defFig[k];
    let id = COL_OPC.some(x => x.id === c) ? c : defCol[k], hex = hexDe(id);
    if (usados.has(hex)) { const o = [...defCol.map(i => COL_OPC.find(x => x.id === i) || { id: i, hex: hexDe(i) }), ...COL_OPC].find(x => !usados.has(x.hex)); id = o.id; hex = o.hex; }
    usados.add(hex); out.push({ fig, id, hex });
  }
  return out;
}

export function elegirFicha({ api, titulo, figs = FIGS, fig, col, usados = [], hexFijo = null }) {   // hexFijo: sin selector de color (la figura se tiñe siempre de ese color)
  return new Promise(res => {
    let f = fig, c = col, salida = null; const otros = new Set(usados);
    const cuerpo = el('div', { class: 'fj' });
    const dibujar = () => {
      const hex = hexFijo || hexDe(c), nf = figs.length % 6 === 0 ? 6 : figs.length % 5 === 0 ? 5 : 6;
      cuerpo.innerHTML = `<div class="fj-prev" style="--c:${hex}"><i class="fj-fig" data-fig="${f}" data-c="${hex}"></i></div>
        <p class="fj-sub">Figura</p><div class="fj-figs" style="--n:${nf}">${figs.map(x => `<button type="button" class="fj-fb ${x.id === f ? 'on' : ''}" data-f="${x.id}" aria-label="${x.nombre}" title="${x.nombre}"><i style="background-image:url('${urlFigura(x.id)}')"></i></button>`).join('')}</div>
        ${hexFijo ? '' : `<p class="fj-sub">Color</p><div class="fj-cols">${COL_OPC.map(x => { const uso = otros.has(x.id) && x.id !== c; return `<button type="button" class="fj-cb ${x.id === c ? 'on' : ''}" data-k="${x.id}" aria-label="${x.nombre}${uso ? ' (lo usa otro jugador)' : ''}" title="${x.nombre}${uso ? ' (lo usa otro jugador)' : ''}" style="background:${x.hex}" ${uso ? 'disabled' : ''}></button>`; }).join('')}</div>`}`;
      const p = cuerpo.querySelector('.fj-fig'); if (!fondoFigura(p, f, hex, () => { if (p.isConnected && p.dataset.fig === f && p.dataset.c === hex) fondoFigura(p, f, hex); })) p.style.backgroundImage = `url("${urlFigura(f)}")`;
    };
    cuerpo.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.f) f = b.dataset.f; else if (b.dataset.k) c = b.dataset.k; else return; dibujar(); });
    dibujar();
    const ok = el('button', { type: 'button', class: 'btn on' }, 'Guardar'), no = el('button', { type: 'button', class: 'btn' }, 'Cancelar');
    const cerrar = api.ventana(titulo, [cuerpo], [ok, no], () => res(salida));
    const h = [...document.querySelectorAll('.modal.cfg-modal .hoja')].pop(); if (h) h.classList.add('fj-hoja');   // ocupa todo el alto disponible (margen de 16 px abajo, como a los lados)
    ok.addEventListener('click', () => { salida = { fig: f, col: c }; cerrar(); }); no.addEventListener('click', () => cerrar());
  });
}

// Marca de ficha para las filas de Configurar partida: <i class="fj-m" data-fig data-c> y pintarMarcas(raiz) la tiñe (g.marca / g.pintar de api.config)
export const marcaHtml = (fig, hex, cls = '') => `<i class="fj-m ${cls}" data-fig="${fig}" data-c="${hex}"></i>`;
export function pintarMarcas(raiz = document) {
  raiz.querySelectorAll('.fj-m').forEach(e => {
    const k = e.dataset.fig + '|' + e.dataset.c; if (e.dataset.k === k && e.classList.contains('fig')) return; e.dataset.k = k;
    if (!fondoFigura(e, e.dataset.fig, e.dataset.c, () => { if (e.dataset.k === k) fondoFigura(e, e.dataset.fig, e.dataset.c); })) e.style.backgroundImage = `url("${urlFigura(e.dataset.fig)}")`;
  });
}
