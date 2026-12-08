// Zoom de tablero para los solitarios (3.136): botón 🔍 que alterna Todo → Grande → Muy grande. Con zoom, el tablero se desplaza dentro de su marco.
const ETQ = { 1: '1×', 1.5: '1,5×', 2: '2×' };
export const zoomHtml = id => `<button class="btn" id="${id}" type="button" aria-label="Zoom del tablero"></button>`;
export function zoomar(api, mesa, boton, pasos = [1, 1.5, 2]) {
  if (!mesa || !boton) return;
  let z = pasos.includes(+api.pref('zoom', 1)) ? +api.pref('zoom', 1) : 1;
  const v = mesa.parentElement;
  const aplicar = () => { mesa.style.setProperty('--z', z); v.classList.toggle('zoom', z > 1); boton.textContent = '🔍 ' + ETQ[z]; boton.classList.toggle('on', z > 1); };
  boton.addEventListener('click', () => { z = pasos[(pasos.indexOf(z) + 1) % pasos.length]; api.setPref('zoom', z); aplicar(); api.sonido && api.sonido('click'); });
  aplicar();
}
