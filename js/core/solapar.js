// Solape automático de cartas (3.136): las cartas se mantienen a su tamaño estándar y, cuando una fila no cabe en su
// tablero, se solapan lo justo (se sigue viendo la esquina con el valor) en lugar de salirse por los lados.
const PARES = [['.cs', '.carta'], ['.chmano', '.chc'], ['.cqmano', '.cqc'], ['.cnmano', '.cnc'], ['.comano', '.coc'], ['.msmano', '.msc'], ['.hpmano', '.hpc']];
let raiz = null, obs = null, pend = false;
function ajustar() {
  pend = false; if (!raiz || !raiz.isConnected) return;
  for (const [cs, is] of PARES) for (const c of raiz.querySelectorAll(cs)) {
    const it = [...c.querySelectorAll(is)]; if (it.length < 2) continue;
    it.forEach(x => { x.style.marginLeft = ''; });
    const a = it[0].getBoundingClientRect(), z = it[it.length - 1].getBoundingClientRect(), st = getComputedStyle(c);
    const util = c.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight), total = z.right - a.left, sobra = total - util + 2;
    if (sobra < 1 || util <= 0) continue;
    const per = sobra / (it.length - 1);
    for (let i = 1; i < it.length; i++) it[i].style.marginLeft = (parseFloat(getComputedStyle(it[i]).marginLeft) - per).toFixed(2) + 'px';
  }
}
const pedir = () => { if (!pend) { pend = true; requestAnimationFrame(ajustar); } };
export function activarSolape(root) {
  if (obs) obs.disconnect();
  raiz = root; obs = new MutationObserver(pedir); obs.observe(root, { childList: true, subtree: true }); pedir();
}
addEventListener('resize', pedir);
