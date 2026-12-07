// Ventana de estado en una esquina (sustituye a la línea de turno bajo el marcador).
// Desaparece sola a los pocos segundos, al tocarla o al tocar 3 veces la pantalla. estadoDe(el) la alimenta con un elemento de mensaje que el juego sigue escribiendo.
let caja = null, ultimo = '', temporizador = 0, toques = [];
const quitar = () => { clearTimeout(temporizador); if (caja) { caja.remove(); caja = null; } };
export function estado(html, cls = '', ms = 3500) {
  if (!html) { quitar(); return; }
  quitar(); caja = document.createElement('div'); caja.className = 'estadoflot ' + cls; caja.setAttribute('role', 'status'); caja.innerHTML = html;
  caja.addEventListener('pointerdown', e => { e.stopPropagation(); quitar(); });
  document.body.append(caja); temporizador = setTimeout(quitar, /win|err/.test(cls) ? Math.max(ms, 6000) : ms);
}
export function estadoDe(el) {
  if (!el) return; ultimo = ''; quitar(); el.style.display = 'none';
  new MutationObserver(() => {
    const h = el.innerHTML.trim(), c = (el.className || '').replace(/\b(msg|duMsg)\b/g, '').trim();
    if (h === ultimo) return; ultimo = h; estado(h, c);
  }).observe(el, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
}
// 3 toques seguidos en cualquier sitio cierran la ventana.
document.addEventListener('pointerdown', () => { if (!caja) return; const t = Date.now(); toques = toques.filter(x => t - x < 1200); toques.push(t); if (toques.length >= 3) { toques = []; quitar(); } }, true);
addEventListener('hashchange', quitar);
