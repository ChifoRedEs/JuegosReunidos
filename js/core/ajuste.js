// Ajusta la zona de juego al alto disponible para que no haga falta desplazar la página con el dedo sobre el tablero
// (los tableros con arrastre usan touch-action:none y no dejarían hacer scroll). Reduce el ancho proporcionalmente.
const ZONAS = {
  nonogram: '.ngwrap', encajados: '#skTab', deslizadas: '#klTab', puenteshashi: '#hsWrap', sopaletras: '.spw0',
  quantix: '#qxZona', bloques: '.blzona', airhockey: '#ahZona', billar: '#biZona', guerraorugas: '#wmZona',
  vuelaalto: '#vaZona', pinball: '.pbzona', rompeladrillos: '.ldzona', catapulta: '.ctzona', ajedrez: '.axtab', bingolive: '.e3d-cv', bingomobile: '.e3d-cv',
};
export function ajustarZona(root, id) {
  const sel = ZONAS[id]; if (!sel) return () => {};
  const main = document.querySelector('main'); if (!main) return () => {};
  let raf = 0, ocupado = false, ultimo = '';
  const medir = (sinReset) => {
    raf = 0; const z = root.querySelector(sel); if (!z || ocupado) return;
    ocupado = true;
    try {
      if (sinReset !== true) z.style.maxWidth = '';
      for (let i = 0; i < 3; i++) {
        const sobra = main.scrollHeight - main.clientHeight; if (sobra <= 1) break;
        const r = z.getBoundingClientRect(); if (!r.height || !r.width) break;
        const w = Math.max(200, Math.floor(r.width - sobra * (r.width / r.height))); if (w >= r.width - 1) break;
        const ant = z.style.maxWidth; z.style.maxWidth = w + 'px'; if (z.style.margin === '') z.style.marginInline = 'auto'; window.dispatchEvent(new Event('resize'));
        if (z.getBoundingClientRect().height >= r.height - 1) { z.style.maxWidth = ant; window.dispatchEvent(new Event('resize')); break; }   // el juego no se redimensiona con la zona: no se toca
      }
      // Si aun así la página no cabe, el tablero deja pasar el desplazamiento vertical (los arrastres horizontales y los toques siguen llegando al juego).
      const desborda = main.scrollHeight - main.clientHeight > 1;
      [z, ...z.querySelectorAll('*')].forEach(n => { if (n.matches('button:not(.sq):not(.c),.ctpad,input')) return; if (desborda ? getComputedStyle(n).touchAction === 'none' : n.dataset.tapy) { n.style.touchAction = desborda ? 'pan-y' : ''; if (desborda) n.dataset.tapy = '1'; else delete n.dataset.tapy; } });
      const f = (desborda ? 'D' : '') + z.style.maxWidth + '|' + main.clientHeight + '|' + main.clientWidth;
      if (f !== ultimo) { ultimo = f; window.dispatchEvent(new Event('resize')); setTimeout(() => medir(true), 150); }
    } finally { ocupado = false; }
  };
  const pedir = () => { if (!raf) raf = requestAnimationFrame(() => medir()); };
  const mo = new MutationObserver(pedir); mo.observe(root, { childList: true, subtree: true });
  addEventListener('resize', pedir); addEventListener('orientationchange', pedir);
  pedir(); setTimeout(pedir, 400); setTimeout(pedir, 1500);
  return () => { mo.disconnect(); removeEventListener('resize', pedir); removeEventListener('orientationchange', pedir); };
}
