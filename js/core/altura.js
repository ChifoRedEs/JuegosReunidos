// Alto de pantalla ESTABLE para dimensionar tableros: no cambia con la barra del navegador, el teclado ni el scroll.
// (innerHeight sí cambia en el móvil, y eso hacía que el tablero cambiase de tamaño de una partida a otra.)
let sonda = null;
export function altoVista() {
  try {
    if (!sonda || !sonda.isConnected) {
      sonda = document.createElement('div');
      sonda.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
      document.body.appendChild(sonda);
    }
    const h = sonda.offsetHeight;
    if (h > 200) return h;
  } catch (e) { /* sin sonda */ }
  return innerHeight;
}
// Posición vertical de un elemento respecto al principio de la página, sin importar lo desplazada que esté.
export function topAbs(el) {
  let t = el.getBoundingClientRect().top + (window.scrollY || 0);
  for (let p = el.parentElement; p; p = p.parentElement) t += p.scrollTop || 0;
  return t;
}
// Vuelve a encajar el tablero cuando el resto de la pantalla (marcador, barra) ya ha terminado de pintarse,
// para que el tamaño final sea siempre el mismo y no dependa del instante en que se midió.
export function asentar(fn) { requestAnimationFrame(fn); setTimeout(fn, 400); }
