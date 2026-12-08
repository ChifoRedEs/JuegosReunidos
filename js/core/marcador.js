// Marcador común de todos los juegos: una sola fila de tarjetas del mismo alto que se reparten el ancho de la pantalla.
// Uso: mk([{ id: 'sdCrono', l: 'Tiempo', v: '0:00' }, …]) para pintarlo y mkPon('sdCas', '12/81') para actualizar un valor.
import { esc } from './dom.js';
export const mk = (tarjetas, extra = '') => `<div class="mk ${extra}" role="group" aria-label="Marcador">${tarjetas.map(t =>
  `<div class="mk-c${t.on ? ' on' : ''}"><b${String(t.v ?? '').length > 9 ? ' class="l"' : ''} id="${esc(t.id || '')}">${esc(t.v ?? '')}</b><small>${esc(t.l)}</small></div>`).join('')}</div>`;
export const mkPon = (id, v) => { const e = document.getElementById(id); if (e && e.textContent !== String(v)) { e.textContent = v; e.classList.toggle('l', String(v).length > 9); } };
// Pinta tarjetas en un contenedor que ya existe (jugadores que cambian de número según la partida). 'lh' permite HTML propio y de confianza en la etiqueta.
export const mkRender = (cont, tarjetas) => { if (!cont) return; cont.className = 'mk'; cont.setAttribute('role', 'group'); cont.setAttribute('aria-label', 'Marcador');
  cont.innerHTML = tarjetas.map(t => `<div class="mk-c${t.on ? ' on' : ''}"${t.st ? ` style="${esc(t.st)}"` : ''}><b${String(t.v ?? '').length > 9 ? ' class="l"' : ''}>${esc(t.v ?? '')}</b><small>${t.lh || esc(t.l)}</small></div>`).join(''); };

/* Refleja un elemento de mensaje (que el juego sigue escribiendo) en una línea de texto
   simple bajo las tarjetas. El original se oculta; la copia hereda win/err. */
export function espejo(origen, destino){
  const o = document.querySelector(origen), d = document.querySelector(destino);
  if (!o || !d) return;
  o.style.display = 'none';
  const c = () => { d.innerHTML = o.innerHTML; d.className = 'mk-txt ' + ((o.className.match(/\b(win|err)\b/) || [''])[0]); };
  new MutationObserver(c).observe(o, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  c();
}

// Solo las tarjetas (HTML) para juegos que repintan su marcador entero (`vh` = valor con HTML propio y de confianza).
export const mkHtml = ts => ts.map(t => `<div class="mk-c${t.on ? ' on' : ''}"${t.st ? ` style="${esc(t.st)}"` : ''}><b${t.vh === undefined && String(t.v ?? '').length > 9 ? ' class="l"' : ''}>${t.vh !== undefined ? t.vh : esc(t.v ?? '')}</b><small>${esc(t.l)}</small></div>`).join('');

/* Tarjetas-botón (ayudas, acciones y mandos bajo el tablero): mismo diseño y altura que las tarjetas de datos.
   items: [{ ac:'undo', ic:'↶', t:'Deshacer', on?:true, pr?:true }] · id: id del contenedor (los juegos lo usan para sus escuchas). */
export const mkAcc = (items, id = '') => `<div class="mk mka${items.length > 4 ? ' n5' : ''}"${id ? ` id="${id}"` : ''} role="group" aria-label="Acciones">${items.map(i =>
  `<button type="button" class="mk-c${i.on ? ' on' : ''}" data-ac="${i.ac}"${i.pr !== undefined ? ` aria-pressed="${i.pr}"` : ''}><b class="ic">${i.ic}</b><small>${i.t}</small></button>`).join('')}</div>`;
// Cambia icono y texto de una tarjeta-botón ya pintada (p. ej. Rellenar ⇄ Marcar)
export const mkAccPon = (b, ic, t) => { if (!b) return; const i = b.querySelector('b'), s = b.querySelector('small'); if (i && i.textContent !== ic) i.textContent = ic; if (s && s.textContent !== t) s.textContent = t; };
