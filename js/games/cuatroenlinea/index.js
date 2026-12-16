import { crearDuelo } from '../../core/duelo.js';
import { VARIANTES, estadoInicial, jugadas, aplicar, validarEstado, ia, reglasHTML } from './reglas.js';
import { grupoFondo, grupoPersonaje, imgDeValores, grupoTableroDN, PALETAS_DN } from '../../core/aspectos.js';
import { gruposFichas, estilo } from '../../core/fichas.js';
import { gruposColor, variablesTintadas, hexDe, matDe, MATERIALES } from '../../core/tinte.js';

let tab = null, cols = [], discos = [], holes = [], prevN = -1, vAct = null;

// Color del plástico del tablero a partir del Tablero de día/noche elegido (las imágenes son grises y se tiñen con él)
const mezcla = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
function tinteTablero(id) {
  const p = PALETAS_DN.find(x => x.id === id) || PALETAS_DN[0], [acc, bg] = p.sw;
  return p.modo === 'oscuro' ? mezcla(bg, acc, .6) : mezcla(acc, '#ffffff', .35);
}
const DISENOS = ['anillo', 'estrella', 'corazon', 'girasol'];
function montar(cont, ctx, v) {
  const V = VARIANTES[v]; vAct = v; prevN = -1;
  let h = `<div class="c4w t1" style="--cols:${V.cols}" role="group" aria-label="Tablero de Cuatro en Línea, ${V.cols} columnas">`;
  for (let c = 0; c < V.cols; c++) {
    h += `<button type="button" class="col" data-c="${c}" aria-label="Columna ${c + 1}"><span class="pre"></span><span class="cells">`;
    for (let r = 0; r < V.filas; r++) h += `<span class="hole${r === 0 ? ' t' : ''}${r === V.filas - 1 ? ' b' : ''}${c === 0 ? ' l' : ''}${c === V.cols - 1 ? ' r' : ''}"><i class="d"></i></span>`;
    h += '</span></button>';
  }
  cont.innerHTML = h + '</div>';
  tab = cont.firstElementChild; cols = [...tab.children];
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
  { const va = ctx.valores(), m = matDe(va.c4mat), a = va.c4color || 'coral', b = va.c4color2 || 'mostaza', u = DISENOS.includes(va.c4disco) ? `img/c4/f-${va.c4disco}.webp` : `img/fichas/n/${m}-disco.webp`;
    raiz.style.setProperty('--r', hexDe(a)); raiz.style.setProperty('--y', hexDe(b));
    const tn = tinteTablero(va.tablero);      // una sola llamada: variablesTintadas guarda UNA firma por elemento
    variablesTintadas(raiz, [['--c4-1', u, hexDe(a)], ['--c4-2', u, hexDe(b)], ['--c4-cell', 'img/c4/celda.webp', tn], ['--c4-pata', 'img/c4/pata.webp', tn]], [m, a, b, va.c4disco, tn].join('|')); }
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
  aspecto: [{ ...{ ...grupoFondo('#duTab'), def: 't-n-mesa-juegos-1' }, tt: true },
    { ...grupoTableroDN('Tablero'), tt: true },
    ...gruposColor({ clave: 'c4', lados: ['Primer jugador', 'Segundo jugador'], defs: ['coral', 'mostaza'], titulo: 'Color de las fichas' }),
    { clave: 'c4mat', titulo: 'Material de las fichas', def: 'liso', opciones: MATERIALES },
    { clave: 'c4disco', titulo: 'Diseño de las fichas', icono: '🔴', ventana: true, forma: 'figura', def: 'lisa', opciones: [{ id: 'lisa', nombre: 'Lisa (según material)', img: 'img/fichas/n/liso-disco.webp' }, { id: 'anillo', nombre: 'Anillos', img: 'img/c4/f-anillo.webp' }, { id: 'estrella', nombre: 'Estrella', img: 'img/c4/f-estrella.webp' }, { id: 'corazon', nombre: 'Corazón', img: 'img/c4/f-corazon.webp' }, { id: 'girasol', nombre: 'Girasol', img: 'img/c4/f-girasol.webp' }] },
  ],
  estadoInicial, jugadas, aplicar, validarEstado, ia, reglasHTML, vista: { montar, pintar },
});
export const { mount, unmount, validar, resumen } = duelo;
export const migrarV1 = d => d;
