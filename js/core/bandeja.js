// Bandeja de piezas comidas (Ajedrez y Damas): caja con dos casilleros, uno por jugador, con su icono a la izquierda.
// Casillero de arriba = el rival (CPU / Jugador DOS); el de abajo = quien juega abajo. Cada uno muestra las piezas que ha comido.
const ICO = n => `img/ico/jug-${n}.webp`;
export const bandejaHTML = () => `<div class="bandeja" aria-hidden="true">${[0, 1].map(() => '<div class="bd-l"><img class="bd-i" src="" alt="" draggable="false"><div class="bd-p"></div></div>').join('')}</div>`;
// lados = [{ icono: 'cpu'|'uno'|'dos', html }, { … }]  (arriba, abajo)
export function pintaBandeja(raiz, lados) {
  const ls = raiz && raiz.querySelectorAll('.bandeja .bd-l'); if (!ls || ls.length < 2) return;
  lados.forEach((l, i) => {
    const im = ls[i].firstElementChild, p = ls[i].lastElementChild, src = ICO(l.icono);
    if (im.getAttribute('src') !== src) im.setAttribute('src', src);
    if (p.dataset.k !== l.html) { p.innerHTML = l.html; p.dataset.k = l.html; }
  });
}
export const iconoAbajo = (cpu, yo) => (cpu && yo === 2 ? 'dos' : 'uno');
export const iconoArriba = (cpu, yo) => (cpu ? 'cpu' : yo === 2 ? 'uno' : 'dos');
