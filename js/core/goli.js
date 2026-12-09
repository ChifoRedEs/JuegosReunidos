// Goli aparece en momentos concretos del juego (burbuja pequeña con su pose y una frase):
//   pensando → mientras la CPU decide · pista → al pedir una pista · animando → tras varios fallos seguidos.
// Es una capa que no captura toques (pointer-events: none) y se retira sola. «Saludando» va en el Inicio de cada juego (app.js).
const CSS = `.goli-av{position:fixed;left:12px;z-index:60;display:flex;align-items:center;gap:8px;max-width:min(78vw,300px);padding:4px 12px 4px 4px;border-radius:999px;background:var(--panel,#fffdf8);color:var(--tx,#1f2430);border:2px solid var(--bd,rgba(31,36,48,.25));box-shadow:0 6px 18px rgba(0,0,0,.28);font:700 13px/1.2 system-ui,sans-serif;pointer-events:none;opacity:0;transform:translateY(10px) scale(.92);transition:opacity .2s,transform .2s}
.goli-av.on{opacity:1;transform:none}
.goli-av img{width:46px;height:46px;object-fit:contain;flex:none}
.goli-av.pensando img{animation:goliPensar 1.4s ease-in-out infinite}
.goli-av.pista img{animation:goliSalto .6s ease-out 2}
.goli-av.animando img{animation:goliSalto .55s ease-out 3}
@keyframes goliPensar{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg) translateY(-2px)}}
@keyframes goliSalto{0%,100%{transform:none}40%{transform:translateY(-9px) rotate(-5deg)}70%{transform:translateY(0) rotate(4deg)}}
@media (prefers-reduced-motion:reduce){.goli-av img{animation:none!important}}`;
const TEXTOS = {
  pensando: ['Pensando…', 'Mmm, déjame ver…', 'Su turno…'],
  pista: ['¡Una pista!', 'Mira con atención', 'Te echo una mano'],
  animando: ['¡Ánimo, tú puedes!', 'Inténtalo otra vez', '¡Casi lo tienes!', 'Sin prisa, piensa un poco'],
};
const R = a => a[Math.floor(Math.random() * a.length)];
let el = null, tOcultar = 0, tRetardo = 0, tipoActual = '', errores = [], ultimoAnimo = 0;
const BASE = new URL('../../img/goli/', import.meta.url).href;
const reducido = () => typeof document !== 'undefined' && document.documentElement.dataset.anim === 'no';

function colocar() {
  const pie = document.querySelector('.bar.pie');
  const y = pie && pie.getBoundingClientRect().top > 0 ? innerHeight - pie.getBoundingClientRect().top + 8 : 76;
  el.style.bottom = Math.max(8, y) + 'px';
}
export function mostrar(pose, texto, ms = 2200) {
  if (typeof document === 'undefined' || !document.body) return;
  if (!document.getElementById('jr-goli')) { const s = document.createElement('style'); s.id = 'jr-goli'; s.textContent = CSS; document.head.append(s); }
  if (!el) { el = document.createElement('div'); el.setAttribute('aria-hidden', 'true'); document.body.append(el); }
  clearTimeout(tOcultar); clearTimeout(tRetardo);
  if (tipoActual !== pose || !el.classList.contains('on')) {
    el.className = 'goli-av ' + pose;
    el.innerHTML = '<img alt="" src="' + BASE + pose + '.webp"><span></span>';
  }
  tipoActual = pose; el.lastChild.textContent = texto || R(TEXTOS[pose] || ['']);
  colocar(); requestAnimationFrame(() => el && el.classList.add('on'));
  if (ms) tOcultar = setTimeout(ocultar, ms);
}
export function ocultar() { clearTimeout(tOcultar); clearTimeout(tRetardo); if (el) el.classList.remove('on'); tipoActual = ''; }
/** La CPU está pensando: sale tras un instante (para no parpadear en jugadas rápidas) y se retira sola. */
export function pensando(on = true, ms = 1500) {
  clearTimeout(tRetardo);
  if (on === false) { if (tipoActual === 'pensando') ocultar(); return; }
  tRetardo = setTimeout(() => mostrar('pensando', '', ms), 350);
}
/** Cuenta un fallo; con 3 en 45 s anima al jugador (como mucho una vez cada minuto). */
export function fallo() {
  const t = Date.now(); errores = errores.filter(x => t - x < 45000); errores.push(t);
  if (errores.length >= 3 && t - ultimoAnimo > 60000) { ultimoAnimo = t; errores = []; mostrar('animando', '', 2600); }
}
export function reiniciar() { errores = []; ocultar(); }
/** Un toque en un botón «Pista» (data-ac="pista" o texto Pista) hace aparecer a Goli. */
export function vigilarPistas() {
  if (typeof document === 'undefined' || document._goliPista) return; document._goliPista = true;
  document.addEventListener('click', e => {
    if (!/#\/juego\//.test(location.hash)) return;
    const b = e.target.closest && e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.ac === 'pista' || /^\W*pista(\b|s\b)/i.test((b.textContent || '').trim())) mostrar('pista', '', 2000);
  }, true);
}
