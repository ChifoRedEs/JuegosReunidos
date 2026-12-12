// Deja hacer scroll de la página con el dedo sobre un tablero que también se juega arrastrando (Nonogram, Deslizadas, Puentes Hashi).
// El tablero usa `touch-action: pan-y`: un gesto vertical rápido lo hace el navegador (scroll) y cancela el puntero; uno horizontal llega
// al juego como arrastre. Para arrastrar en vertical (o en cualquier dirección) se mantiene el dedo un momento antes de moverlo.
// El ratón no cambia: arrastra siempre. Uso: g.inicio(e) en pointerdown; g.decidir(e) en pointermove → 'esperar' | 'arrastrar' | 'scroll';
// g.fin() al soltar o cancelar; g.destruir() al salir del juego.
export function gestoScroll(el, { espera = 220, umbral = 8 } = {}) {
  let g = null;
  const bloquear = e => { if (g && g.agarrado && e.cancelable) e.preventDefault(); };   // ya agarrado: el movimiento no debe desplazar la página
  const parar = e => { if (g && g.agarrado && !g.raton) e.preventDefault(); };
  el.addEventListener('touchmove', bloquear, { passive: false });
  el.addEventListener('contextmenu', parar);
  const fin = () => { if (g) clearTimeout(g.t); g = null; };
  return {
    inicio(e) {
      fin();
      if (e.pointerType !== 'touch') { g = { raton: true, agarrado: true }; return; }
      g = { x: e.clientX, y: e.clientY, agarrado: false, t: setTimeout(() => { if (g) g.agarrado = true; }, espera) };
    },
    decidir(e) {
      if (!g) return 'scroll';
      if (g.agarrado) return 'arrastrar';
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (Math.hypot(dx, dy) < umbral) return 'esperar';
      clearTimeout(g.t);
      if (Math.abs(dx) > Math.abs(dy) * 1.2) { g.agarrado = true; return 'arrastrar'; }
      return 'scroll';
    },
    fin,
    destruir() { fin(); el.removeEventListener('touchmove', bloquear); el.removeEventListener('contextmenu', parar); },
  };
}
