// Tarjetas-botón automáticas (3.143): los botones que cuelgan DIRECTAMENTE de un contenedor `.mka` (ayudas, acciones y mandos
// bajo el tablero) se convierten en tarjetas con el diseño de las de datos: icono arriba y texto debajo (o solo texto).
// Funciona también con los que el juego vuelve a pintar (innerHTML) o cuyo texto cambia (textContent).
const ICONO = /^((?:\p{Extended_Pictographic}️?|[↶↷⟲↺⌫✔✋⇄◀▶▲▼⤓⏭])+)\s*(.*)$/su;
let obs = null, pend = false, raiz = null;
function convertir() {
  pend = false; if (!raiz || !raiz.isConnected) return;
  for (const b of raiz.querySelectorAll('.mka > button')) {
    const f = b.firstElementChild; if (f && f.tagName === 'B' && (f.classList.contains('ic') || f.classList.contains('tx'))) continue;
    const img = b.querySelector(':scope > img');          // icono ya sustituido por imagen (p. ej. 📖 → reglas.webp)
    if (img) { const t = b.textContent.replace(/\s+/g, ' ').trim(), i = document.createElement('b'), s = document.createElement('small'); i.className = 'ic'; i.append(img); s.textContent = t; b.classList.remove('btn'); b.classList.add('mk-c'); b.textContent = ''; b.append(i); if (t) b.append(s); continue; }
    const t = b.textContent.replace(/\s+/g, ' ').trim(); if (!t) continue;
    const m = ICONO.exec(t); b.classList.remove('btn'); b.classList.add('mk-c');
    b.textContent = '';
    if (m && m[2]) { const i = document.createElement('b'), s = document.createElement('small'); i.className = 'ic'; i.textContent = m[1]; s.textContent = m[2]; b.append(i, s); }
    else if (m) { const i = document.createElement('b'); i.className = 'ic'; i.textContent = m[1]; b.append(i); }
    else { const x = document.createElement('b'); x.className = 'tx'; x.textContent = t; b.append(x); }
  }
}
const pedir = () => { if (!pend) { pend = true; requestAnimationFrame(convertir); } };
export function activarTarjetas(root) {
  if (obs) obs.disconnect();
  raiz = root; obs = new MutationObserver(pedir); obs.observe(root, { childList: true, subtree: true, characterData: true }); pedir();
}
