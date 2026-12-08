// Zoom de tablero (3.137), igual que el de Partxís: doble toque en el tablero → Grande → Muy grande → Todo.
// Con zoom el tablero se mueve con el dedo: en el fondo con un dedo; en cualquier sitio (también sobre las cartas) con dos dedos.
export const ZOOMS = [1, 1.4, 1.8];
export const ETQ_ZOOM = z => (z === 1 ? 'Tablero: Todo' : z === 1.4 ? 'Tablero: Grande' : 'Tablero: Muy grande');
// Detector de doble toque: devuelve true cuando el toque actual completa un doble toque (380 ms, 34 px). `mismo`: ambos toques en el mismo elemento.
export function dobleToque(prev, e, mismo = false) {
  const ahora = Date.now(), u = prev.u; prev.u = { t: ahora, x: e.clientX, y: e.clientY, el: e.target };
  if (!u || ahora - u.t > 380 || Math.hypot(e.clientX - u.x, e.clientY - u.y) > 34 || (mismo && u.el !== e.target)) return false;
  prev.u = null; return true;
}
export function zoomar(api, mesa, { excluir = '.carta' } = {}) {
  if (!mesa) return;
  const v = mesa.parentElement, st = { u: null };
  let z = ZOOMS.includes(+api.pref('zoom', 1)) ? +api.pref('zoom', 1) : 1;
  const aplicar = () => { mesa.style.setProperty('--zm', z); v.classList.toggle('zoom', z > 1); };
  v.addEventListener('pointerup', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (excluir && e.target.closest(excluir)) { st.u = null; return; }
    if (!dobleToque(st, e)) return;
    z = ZOOMS[(ZOOMS.indexOf(z) + 1) % ZOOMS.length]; api.setPref('zoom', z); aplicar(); api.aviso && api.aviso(ETQ_ZOOM(z));
  });
  // dos dedos: desplazan el tablero aunque estén sobre cartas (que bloquean el desplazamiento normal)
  let ult = null;
  const mid = t => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2];
  v.addEventListener('touchstart', e => { ult = e.touches.length === 2 ? mid(e.touches) : null; }, { passive: true });
  v.addEventListener('touchmove', e => {
    if (e.touches.length !== 2 || !ult || !v.classList.contains('zoom')) return;
    const m = mid(e.touches); v.scrollLeft -= m[0] - ult[0]; v.scrollTop -= m[1] - ult[1]; ult = m; e.preventDefault();
  }, { passive: false });
  v.addEventListener('touchend', () => { ult = null; }, { passive: true });
  aplicar();
}
