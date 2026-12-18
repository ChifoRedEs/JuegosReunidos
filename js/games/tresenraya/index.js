import { crearDuelo } from '../../core/duelo.js';
import { grupoTableroDN, PALETAS_DN, coloresCasillas } from '../../core/aspectos.js';
import { estilo } from '../../core/fichas.js';
import { FICHAS_JUG, gruposColorEstandar, hexFicha, variablesTintadas } from '../../core/tinte.js';
import { VARIANTES, estadoInicial, jugadas, aplicar, validarEstado, ia, reglasHTML } from './reglas.js';

let cel = [], tab = null, prevN = -1, vAct = null;

// Color del plástico del tablero a partir del Tablero de día/noche elegido (las imágenes son grises y se tiñen con él)
const mezcla = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
function tinteTablero(id) {
  const p = PALETAS_DN.find(x => x.id === id) || PALETAS_DN[0], [acc, bg] = p.sw;
  return p.modo === 'oscuro' ? mezcla(bg, acc, .6) : mezcla(acc, '#ffffff', .35);
}
// Diseños de ficha (img/tresenraya/f-*.webp, grises neutros que se tiñen con el color de cada jugador)
const DISENOS = [['cruz', 'Cruz'], ['aro', 'Aro'], ['estrella', 'Estrella'], ['corazon', 'Corazón'], ['sol', 'Sol'], ['luna', 'Luna'], ['girasol', 'Girasol'], ['diamante', 'Diamante']];
function montar(cont, ctx, v) {
  const n = VARIANTES[v].n; vAct = v; prevN = -1;
  cont.innerHTML = `<div class="trb" style="--n:${n}" role="group" aria-label="Tablero de ${n} por ${n}">${Array.from({ length: n * n }, (_, i) => `<button type="button" class="tc" data-e="${(i < n ? 't' : '') + (i >= n * (n - 1) ? 'b' : '') + (i % n === 0 ? 'l' : '') + (i % n === n - 1 ? 'r' : '')}" data-i="${i}"></button>`).join('')}</div>`;
  { const m = document.getElementById('duMsg'), ac = cont.parentElement.querySelector('.mka');   // texto de turno: bajo el tablero, sobre Deshacer/Pista
    if (m && ac && m.nextElementSibling !== ac && m.parentElement === ac.parentElement) ac.parentElement.insertBefore(m, ac); }
  tab = cont.firstElementChild; cel = [...tab.children];
  tab.addEventListener('click', e => { const b = e.target.closest('.tc'); if (b) ctx.jugar(+b.dataset.i); });
  tab.addEventListener('keydown', e => {
    const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]; if (!d) return;
    const i = cel.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault();
    const r = Math.min(n - 1, Math.max(0, (i / n | 0) + d[0])), c = Math.min(n - 1, Math.max(0, i % n + d[1]));
    cel[r * n + c].focus();
  });
}
function pintar(e, ctx, v) {
  if (!tab || v !== vAct) return;
  const V = VARIANTES[v], n = V.n, linea = new Set(e.fin ? e.fin.linea : []), est = estilo(ctx.valores());
  const raiz = tab.closest('.juego-tresenraya') || tab;      // 🎨 Fichas: color de cada jugador (--tr-x / --tr-o) y tamaño
  raiz.style.setProperty('--fx-esc', est.esc);
  { const va = ctx.valores(), cc = coloresCasillas(va.tablero), tn = tinteTablero(va.tablero), dis = k => `img/tresenraya/f-${DISENOS.some(d => d[0] === va[k]) ? va[k] : k === 'trdisco' ? 'cruz' : 'aro'}.webp`,
      u1 = dis('trdisco'), u2 = dis('trdisco2'), a = hexFicha(va.trcolor, cc, 'w', va.trcolor2), b = hexFicha(va.trcolor2, cc, 'b', va.trcolor);
    raiz.style.setProperty('--tr-x', a); raiz.style.setProperty('--tr-o', b);
    // variablesTintadas guarda UNA firma por elemento: todas las imágenes teñidas van en una sola llamada
    variablesTintadas(raiz, [['--tr-1', u1, a], ['--tr-2', u2, b], ['--tr-cell', 'img/tresenraya/celda.webp', tn]], [u1, u2, a, b, tn].join('|')); }
  if (prevN < 0) prevN = e.n;
  for (let i = 0; i < n * n; i++) {
    const val = e.b[i], b = cel[i], cambio = b.dataset.v !== String(val);
    if (cambio) { b.dataset.v = val; b.innerHTML = val ? `<i class="mki p${val}"></i>` : ''; }
    const viejo = V.max && val && e.q[val - 1].length >= V.max && e.q[val - 1][0] === i;
    const nuevo = val && i === e.ult && e.n === prevN + 1;
    b.className = 'tc' + (val ? ' l' : '') + (i === e.ult ? ' u' : '') + (linea.has(i) ? ' g' : '') + (viejo ? ' v' : '') + (ctx.pista === i ? ' p' : '')
      + ((cambio && nuevo) || (!cambio && b.classList.contains('n')) ? ' n' : '');
    b.setAttribute('aria-label', `Fila ${(i / n | 0) + 1}, columna ${i % n + 1}, ${val ? (val === 1 ? 'Jugador UNO' : 'Jugador DOS') : 'vacía'}`);
    if (val) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
  }
  tab.classList.toggle('on', ctx.puedeJugar());
  tab.classList.toggle('fin', !!e.fin && e.fin.w > 0);
  tab.classList.toggle('t1', e.turn === 1); tab.classList.toggle('t2', e.turn === 2);
  prevN = e.n;
}

const duelo = crearDuelo({
  id: 'tresenraya', css: [new URL('../../../css/fichas.css', import.meta.url), new URL('./tresenraya.css', import.meta.url)], iaModulo: new URL('./reglas.js', import.meta.url).href, variantes: VARIANTES, nombres: ['Jugador UNO', 'Jugador DOS'], jugadores: ['Jugador UNO', 'Jugador DOS'],
  chip: n => `<i class="ch tr${n}"></i>`,
  pares: [['trdisco', 'trdisco2'], ['trcolor', 'trcolor2']],
  aspecto: [grupoTableroDN('Tablero'),
    // «Fichas · Primer/Segundo jugador»: cada jugador elige su diseño (8 miniaturas, 2 filas de 4) y su color (11 colores + «Aleatorio») por separado
    ...[['trdisco', 'UNO'], ['trdisco2', 'DOS']].map(([clave, lado], i) => ({ clave, ...FICHAS_JUG[clave.endsWith('2') ? 1 : 0], etiqueta: 'Diseño', forma: 'figura', def: i ? 'aro' : 'cruz', opciones: DISENOS.map(([id, nombre]) => ({ id, nombre, img: `img/tresenraya/f-${id}.webp` })) })),
    ...gruposColorEstandar({ clave: 'tr', lados: ['Jug. UNO', 'Jug. DOS'], defs: ['coral', 'mostaza'], titulo: 'Fichas' }).map((g, i) => ({ ...g, ...FICHAS_JUG[i], junto: ['trdisco', 'trdisco2'][i], etiqueta: 'Color' })),
  ],
  estadoInicial, jugadas, aplicar, validarEstado, ia, reglasHTML, vista: { montar, pintar },
});
export const { mount, unmount, validar, resumen } = duelo;
export const migrarV1 = d => d;
