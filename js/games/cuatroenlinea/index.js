import { crearDuelo } from '../../core/duelo.js';
import { VARIANTES, estadoInicial, jugadas, aplicar, validarEstado, ia, reglasHTML } from './reglas.js';
import { grupoFondo, grupoPersonaje, imgDeValores, grupoTableroDN, PALETAS_DN, coloresCasillas } from '../../core/aspectos.js';
import { gruposFichas, estilo } from '../../core/fichas.js';
import { gruposColorEstandar, hexFicha, variablesTintadas, variablesTexturas } from '../../core/tinte.js';

let tab = null, cols = [], discos = [], holes = [], prevN = -1, vAct = null;

// Color del plástico del tablero a partir del Tablero de día/noche elegido (las imágenes son grises y se tiñen con él)
const mezcla = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
function tinteTablero(id) {
  const p = PALETAS_DN.find(x => x.id === id) || PALETAS_DN[0], [acc, bg] = p.sw;
  return p.modo === 'oscuro' ? mezcla(bg, acc, .6) : mezcla(acc, '#ffffff', .35);
}
const DISENOS = [['anillo', 'Anillos'], ['estrella', 'Estrella'], ['corazon', 'Corazón'], ['girasol', 'Girasol']];
// Fondos (img/c4/fondo-*.webp, grises): cada uno se tiñe con un tono distinto del color del Tablero (de más claro a más intenso; de noche, de más oscuro a menos)
const FONDOS = [['arena', 'Arena'], ['lluvia', 'Lluvia'], ['panal', 'Panal'], ['puzzle', 'Puzzle']];
const TONO = { arena: .0, puzzle: .16, lluvia: .30, panal: .44 };
function tinteFondo(id, f) {
  const p = PALETAS_DN.find(x => x.id === id) || PALETAS_DN[0], [acc, bg] = p.sw, t = TONO[f] ?? 0;
  return p.modo === 'oscuro' ? mezcla(bg, acc, .08 + t * .6) : f === 'arena' ? mezcla(bg, '#ffffff', .45) : mezcla(bg, acc, t * .9);
}
function montar(cont, ctx, v) {
  const V = VARIANTES[v]; vAct = v; prevN = -1;
  let h = `<div class="c4w t1" style="--cols:${V.cols}" role="group" aria-label="Tablero de Cuatro en Línea, ${V.cols} columnas">`;
  for (let c = 0; c < V.cols; c++) {
    h += `<button type="button" class="col" data-c="${c}" aria-label="Columna ${c + 1}"><span class="pre"></span><span class="cells">`;
    for (let r = 0; r < V.filas; r++) h += `<span class="hole${r === 0 ? ' t' : ''}${r === V.filas - 1 ? ' b' : ''}${c === 0 ? ' l' : ''}${c === V.cols - 1 ? ' r' : ''}"><i class="d"></i></span>`;
    h += '</span></button>';
  }
  cont.innerHTML = h + '<i class="pt pt1"></i><i class="pt pt2"></i><i class="pt pt3"></i></div>';
  tab = cont.firstElementChild; cols = [...tab.querySelectorAll(':scope > .col')];
  holes = []; discos = [];
  for (let r = 0; r < V.filas; r++) for (let c = 0; c < V.cols; c++) { const hl = cols[c].querySelectorAll('.hole')[r]; holes[r * V.cols + c] = hl; discos[r * V.cols + c] = hl.firstElementChild; }
  tab.addEventListener('click', e => { const b = e.target.closest('.col'); if (b) ctx.jugar(+b.dataset.c); });
  tab.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const i = cols.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); cols[Math.min(V.cols - 1, Math.max(0, i + (e.key === 'ArrowLeft' ? -1 : 1)))].focus();
  });
}
function pintar(e, ctx, v) {
  if (!tab || v !== vAct) return;
  const V = VARIANTES[v], linea = new Set(e.fin ? e.fin.linea : []), emo = imgDeValores(ctx.valores()), est = estilo(ctx.valores());
  const raiz = tab.closest('.juego-cuatroenlinea') || tab;      // 🎨 Fichas: color de cada jugador (variables --r / --y), tamaño y textura (css/fichas.css)
  est.hex ? raiz.style.setProperty('--r', est.hex) : raiz.style.removeProperty('--r'); est.hex2 ? raiz.style.setProperty('--y', est.hex2) : raiz.style.removeProperty('--y');
  raiz.style.setProperty('--fx-esc', est.esc);
  { const va = ctx.valores(), cc = coloresCasillas(va.tablero), u = `img/c4/f-${DISENOS.some(d => d[0] === va.c4disco) ? va.c4disco : 'anillo'}.webp`,
      a = hexFicha(va.c4color, cc, 'w'), b = hexFicha(va.c4color2, cc, 'b'), tn = tinteTablero(va.tablero), fo = FONDOS.some(f => f[0] === va.c4fondo) ? va.c4fondo : 'arena';
    raiz.style.setProperty('--r', a); raiz.style.setProperty('--y', b);
    // variablesTintadas guarda UNA firma por elemento: todas las imágenes teñidas van en una sola llamada
    variablesTintadas(raiz, [['--c4-1', u, a], ['--c4-2', u, b], ['--c4-cell', 'img/c4/celda.webp', tn], ['--c4-pata', 'img/c4/pata.webp', tn]], [u, a, b, tn].join('|'));
    variablesTexturas(raiz, [['--c4-fondo', `img/c4/fondo-${fo}.webp`, tinteFondo(va.tablero, fo)]], fo + tinteFondo(va.tablero, fo)); }
  if (prevN < 0) prevN = e.n;
  for (let i = 0; i < V.cols * V.filas; i++) {
    const val = e.b[i], d = discos[i], hl = holes[i], r = i / V.cols | 0, c = i % V.cols;
    const pj = !!(emo && val && val === ctx.yo()), key = val + (i === e.ult ? 'u' : '') + (linea.has(i) ? 'g' : '') + (pj ? emo : '');
    if (d.dataset.k !== key) {
      const prev = +d.dataset.val || 0, cae = val && prev !== val && i === e.ult && e.n === prevN + 1;
      const conserva = val && prev === val && d.classList.contains('cae');
      d.innerHTML = pj ? `<img class="pji" src="${emo}" alt="">` : '';
      d.className = 'd fx' + (val ? ' p' + val : '') + (pj ? ' pj' : '') + (i === e.ult ? ' ult' : '') + (cae || conserva ? ' cae' : '');
      if (cae) d.style.setProperty('--f', r);
      d.dataset.k = key; d.dataset.val = val;
      hl.classList.toggle('gana', linea.has(i));
    }
  }
  cols.forEach((b, c) => {
    const lleno = e.b[c] !== 0;
    b.classList.toggle('lleno', lleno); b.classList.toggle('pista', ctx.pista === c);
    const libres = e.b.filter((z, i) => i % V.cols === c && !z).length;
    b.setAttribute('aria-label', `Columna ${c + 1}, ${lleno ? 'llena' : libres + ' libres'}`);
    if (lleno) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
  });
  tab.classList.toggle('on', ctx.puedeJugar());
  tab.classList.toggle('fin', !!e.fin && e.fin.w > 0);
  tab.classList.toggle('t1', e.turn === 1); tab.classList.toggle('t2', e.turn === 2);
  prevN = e.n;
}

const duelo = crearDuelo({
  id: 'cuatroenlinea', css: [new URL('../../../css/fichas.css', import.meta.url), new URL('./cuatroenlinea.css', import.meta.url)], iaModulo: new URL('./reglas.js', import.meta.url).href, variantes: VARIANTES, nombres: ['Rojo', 'Amarillo'],
  chip: n => `<i class="ch c4${n}"></i>`,
  aspecto: [{ ...{ ...grupoFondo('#duTab'), def: 'ninguno' }, tt: true },
    { ...grupoTableroDN('Tablero'), tt: true },
    { clave: 'c4fondo', titulo: 'Fondo', icono: '🌄', forma: 'figura', def: 'arena', ocultarSi: { clave: 'tapete', empieza: 't-' }, opciones: FONDOS.map(([id, nombre]) => ({ id, nombre, img: `img/c4/mini-${id}.webp` })) },
    // «Fichas»: un solo desplegable con el diseño (4 miniaturas en una fila) y, debajo, el color de cada jugador (11 colores + «Según el tablero»)
    { clave: 'c4disco', titulo: 'Fichas', etiqueta: 'Diseño', icono: '🔴', forma: 'figura', def: 'anillo', opciones: DISENOS.map(([id, nombre]) => ({ id, nombre, img: `img/c4/f-${id}.webp` })) },
    ...gruposColorEstandar({ clave: 'c4', lados: ['Primer jugador', 'Segundo jugador'], defs: ['coral', 'mostaza'], titulo: 'Fichas' }).map(g => ({ ...g, junto: 'c4disco', etiqueta: g.titulo.replace('Fichas · ', 'Color · ') })),
  ],
  estadoInicial, jugadas, aplicar, validarEstado, ia, reglasHTML, vista: { montar, pintar },
});
export const { mount, unmount, validar, resumen } = duelo;
export const migrarV1 = d => d;
