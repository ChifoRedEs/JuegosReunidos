// Celebración al ganar una partida (común a todos los juegos, actuales y futuros).
// La app la lanza sola cuando un juego llama a api.registrar({ res: 'victoria' }): un mensaje y una animación al azar
// y, debajo, el botón «Nueva partida». Los juegos nuevos no tienen que hacer nada.
// Las animaciones están en img/victoria/*.webp (los GIF originales, recomprimidos). Para añadir una: copia el .webp
// a esa carpeta y apúntala en ANIMACIONES.

const MENSAJES = ['¡Enhorabuena!', '¡Felicidades!', '¡Victoria!', '¡Ganas la partida!', '¡Lo has conseguido!', '¡Bien jugado!', '¡Eres un campeón!',
  '¡Brillante!', '¡Magistral!', '¡Excelente!', '¡Qué pasada!', '¡Imparable!', '¡Todo un maestro!', '¡Has ganado!', '¡Genial!', '¡Primer puesto!'];
const SUBTITULOS = ['Una partida para recordar', 'Se nota la práctica', 'Así se hace', 'Merece una celebración', 'Otra más para la colección', 'Jugada de campeón'];

// img = animación (webp) · fondo = degradado de la ventana · efecto = capa extra sobre toda la pantalla · alto = alto de la ventana (px)
const ANIMACIONES = [
  { img: 'baile.webp', fondo: 'linear-gradient(160deg,#ffd36e,#ff8fa3)', efecto: null },
  { img: 'confeti-canon.webp', fondo: 'linear-gradient(160deg,#5b3fd1,#e0508f)', efecto: null },
  { img: 'gorra.webp', fondo: 'linear-gradient(160deg,#1f7ae0,#25b8a0)', efecto: null },
  { img: 'salto.webp', fondo: 'linear-gradient(160deg,#ff9a56,#ffd36e)', efecto: null },
  { img: 'trofeo.webp', fondo: 'linear-gradient(160deg,#7b4fd8,#f2b84b)', efecto: null },
  { img: 'podio.webp', fondo: 'linear-gradient(160deg,#25b8a0,#7ae582)', efecto: null },
];
const ANIM_TABLAS = [
  { img: '../tablas/hombros.webp', fondo: 'linear-gradient(180deg,#b7c4d6,#e8edf4)', efecto: null },
  { img: '../tablas/choque.webp', fondo: 'linear-gradient(180deg,#a9c9d9,#e6f2f6)', efecto: null },
  { img: '../tablas/manos.webp', fondo: 'linear-gradient(180deg,#c9c3de,#f1eef8)', efecto: null },
];
const ANIM_DERROTA = [
  { img: '../derrota/tormenta.webp', fondo: 'linear-gradient(180deg,#8b97b5,#d7dcea)', efecto: null },
  { img: '../derrota/mareada.webp', fondo: 'linear-gradient(180deg,#9aa4c4,#e4e1f0)', efecto: null },
  { img: '../derrota/bandera.webp', fondo: 'linear-gradient(180deg,#a3adc8,#eceff7)', efecto: null },
];
const ESTATICA = { img: null, goli: 'victoria', fondo: 'linear-gradient(180deg,#8fd6cb,#f7e7bf)', efecto: null, emoji: '🏆' };   // con «reducir animaciones»
const COLORES = ['#ff5a5f', '#ffb400', '#2ec4b6', '#4361ee', '#b5179e', '#7ae582', '#ff8fab'];
const R = a => a[Math.floor(Math.random() * a.length)];
const reducido = () => (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) || (typeof document !== 'undefined' && document.documentElement.dataset.anim === 'no');
const BASE = new URL('../../img/victoria/', import.meta.url);

const CSS = `
.vic{position:fixed;inset:0;z-index:70;display:flex;align-items:flex-end;justify-content:center;box-sizing:border-box;padding:16px max(16px,env(safe-area-inset-right,0px)) max(16px,env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));padding-top:calc(var(--htop,0px) + 8px);background:rgba(15,10,50,.62);animation:vicIn .25s ease-out}
.vic-card{position:relative;z-index:2;width:min(100%,358px);height:min(100%,620px);display:flex;flex-direction:column;overflow:auto;background:var(--card,#fff);color:var(--ink,#222);border-radius:26px;padding:18px 16px 16px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.45);animation:vicPop .5s cubic-bezier(.2,1.4,.4,1)}
.vic-t{font-family:var(--f-titulo,inherit);font-weight:800;font-size:clamp(28px,8.5vw,38px);line-height:1.2;padding:.04em .06em .16em;margin:0 0 -.08em;overflow:visible;background:linear-gradient(90deg,#E4572E,#F2B134,#1B998B);-webkit-background-clip:text;background-clip:text;color:transparent}
.vic-s{margin:4px 0 12px;font-size:14px;opacity:.75}
.vic-card>*{flex:none}
.vic-card>.vic-m{flex:1 1 0;min-height:90px;height:auto;border-radius:18px;overflow:hidden;display:flex;align-items:center;justify-content:center}
.vic-m img{max-width:100%;max-height:100%;object-fit:contain}
.vic-m b{font-size:96px;line-height:1;animation:vicBota 1.1s ease-in-out infinite alternate}
.vic-sello{display:flex;align-items:center;justify-content:center;gap:12px;margin-top:12px;text-align:left}
.vic-sello-i{position:relative;width:64px;height:64px;flex:none;animation:vicSello .7s .55s cubic-bezier(.2,1.5,.4,1) both}
.vic-sello-i img{width:100%;height:100%;display:block}
.vic-m .vic-goli{height:92%;width:auto;max-width:90%;object-fit:contain;margin:auto;display:block}
.vic-sello-i img.vic-em{position:absolute;left:24%;top:24%;width:52%;height:52%;border-radius:50%}
.vic-sello-i b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:900 22px 'Fraunces',Georgia,serif;color:#FFF8EC;transform:rotate(-8deg)}
.vic-sello span{display:flex;flex-direction:column;line-height:1.15;min-width:0}
.vic-sello strong{font:900 22px 'Fraunces',Georgia,serif}
.vic-sello small{font-size:12px;opacity:.8;font-weight:700}
@keyframes vicSello{from{transform:scale(2.4) rotate(-30deg);opacity:0}60%{opacity:1}to{transform:rotate(-8deg);opacity:1}}
.vic-b{display:flex;flex-direction:column;gap:8px;margin-top:12px}
.vic-t.suave{background:none;-webkit-text-fill-color:currentColor;color:inherit;font-size:clamp(24px,7vw,30px)}
.vic-res{display:flex;justify-content:space-around;gap:6px;margin-top:10px;padding:6px;border-radius:12px;background:rgba(127,127,127,.14);font-size:11px}
.vic-res b{display:block;font-size:16px}
.vic-g3{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.vic-act{border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;border-radius:12px;padding:8px 2px;font:700 12px/1.15 inherit;cursor:pointer}
.vic-act i{display:block;font-style:normal;font-size:22px;margin-bottom:2px}
.vic-sec{display:flex;justify-content:center;gap:16px}
.vic-lk{background:none;border:0;color:inherit;opacity:.75;font:600 13px inherit;padding:4px 6px;cursor:pointer}
.vic-b .btn{width:100%}
.vic-fx{position:absolute;inset:0;z-index:1;pointer-events:none;overflow:hidden}
.vic-fx canvas{width:100%;height:100%;display:block}
.vic-e{position:absolute;top:-12%;font-size:30px;animation:vicCae linear forwards}
.vic-e.sube{top:auto;bottom:-12%;animation-name:vicSube}
@keyframes vicIn{from{opacity:0}to{opacity:1}}
@keyframes vicPop{from{transform:scale(.6) translateY(20px);opacity:0}to{transform:none;opacity:1}}
@keyframes vicBota{from{transform:translateY(8px) rotate(-6deg)}to{transform:translateY(-8px) rotate(6deg)}}
@keyframes vicCae{to{transform:translateY(125vh) rotate(360deg)}}
@keyframes vicSube{to{transform:translateY(-125vh) rotate(-300deg)}}
@media (prefers-reduced-motion:reduce){.vic-card,.vic,.vic-m b,.vic-sello-i{animation:none}}
`;

// Confeti de colores a pantalla completa (canvas), ~4 s
function confeti(capa) {
  const cv = document.createElement('canvas'); capa.append(cv);
  const dpr = Math.min(devicePixelRatio || 1, 2), W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr, c = cv.getContext('2d');
  const ps = Array.from({ length: 150 }, () => ({ x: Math.random() * W, y: -Math.random() * H * .6, w: (6 + Math.random() * 8) * dpr, h: (4 + Math.random() * 6) * dpr,
    vy: (2.2 + Math.random() * 3.2) * dpr, vx: (Math.random() - .5) * 2.4 * dpr, a: Math.random() * 6.28, va: (Math.random() - .5) * .3, col: R(COLORES) }));
  let t0 = 0, raf = 0;
  const paso = t => {
    if (!cv.isConnected) return;
    if (!t0) t0 = t; const dt = t - t0;
    c.clearRect(0, 0, W, H);
    for (const p of ps) {
      p.x += p.vx + Math.sin((p.y + p.a * 50) / (60 * dpr)) * .8 * dpr; p.y += p.vy; p.a += p.va;
      c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.globalAlpha = dt > 3200 ? Math.max(0, 1 - (dt - 3200) / 1000) : 1; c.fillStyle = p.col; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore();
    }
    if (dt < 4300) raf = requestAnimationFrame(paso); else cv.remove();
  };
  raf = requestAnimationFrame(paso);
  return () => cancelAnimationFrame(raf);
}
// Lluvia (o subida) de emojis: monedas, flores…
function lluvia(capa, emojis, sube) {
  for (let i = 0; i < 26; i++) {
    const e = document.createElement('span'); e.className = 'vic-e' + (sube ? ' sube' : ''); e.textContent = R(emojis);
    const d = 2.6 + Math.random() * 2.4;
    e.style.cssText = `left:${Math.random() * 96}%;font-size:${22 + Math.random() * 20}px;animation-duration:${d}s;animation-delay:${Math.random() * 1.6}s`;
    capa.append(e);
  }
  setTimeout(() => { for (const e of capa.querySelectorAll('.vic-e')) e.remove(); }, 6500);
}

const DERROTA = ['Esta vez no pudo ser', 'Ánimo: la próxima es tuya', 'Casi… ¡otra y lo consigues!'];
const TABLAS = ['Tablas: nadie cede', 'Empate: buena partida'];
const SUB_D = ['Cada partida enseña algo', 'La práctica hace al maestro'];
const SUB_T = ['Muy igualados', 'Nadie gana, nadie pierde'];

/** Ventana estándar de Fin de Partida (victoria, derrota y tablas), con animación mientras está abierta.
 *  opciones: { tipo: 'victoria'|'derrota'|'tablas', animar: true, resumen: [{v,t}],
 *    acciones: { repetir, nueva, menu, siguiente: {t, fn}, revancha: {t, fn} }, sello: {id,n,juego} }
 *  Botones fijos: Repetir (misma configuración) · Nueva partida (pantalla Inicio) · Menú (de la categoría);
 *  «Siguiente…» y «Revancha» solo si el juego los facilita; «Ver tablero» cierra la ventana. */
export function celebrar({ tipo = 'victoria', animar = true, resumen = [], acciones = {}, sello = null, titulo = '', subtitulo = '' } = {}) {
  if (typeof document === 'undefined' || document.querySelector('.vic')) return null;
  if (!document.getElementById('jr-victoria')) { const s = document.createElement('style'); s.id = 'jr-victoria'; s.textContent = CSS; document.head.append(s); }
  const quieta = !animar || reducido();
  const gana = tipo === 'victoria';
  const fijo = { img: null, goli: tipo === 'derrota' ? 'derrota' : 'tablas', fondo: tipo !== 'derrota' ? 'linear-gradient(180deg,#b7c4d6,#e8edf4)' : 'linear-gradient(180deg,#8b97b5,#d7dcea)', efecto: null, emoji: tipo !== 'derrota' ? '🤝' : '😅' };   // con «reducir animaciones»
  const a = quieta ? (gana ? ESTATICA : fijo) : R(gana ? ANIMACIONES : tipo === 'derrota' ? ANIM_DERROTA : ANIM_TABLAS);
  const fondo = document.createElement('div'); fondo.className = 'vic'; fondo.setAttribute('role', 'dialog'); fondo.setAttribute('aria-modal', 'true'); fondo.setAttribute('aria-label', gana ? 'Has ganado la partida' : tipo === 'tablas' ? 'Partida en tablas' : 'Has perdido la partida');
  const fx = document.createElement('div'); fx.className = 'vic-fx'; fx.setAttribute('aria-hidden', 'true');
  const card = document.createElement('div'); card.className = 'vic-card';
  const t = document.createElement('h2'); t.className = 'vic-t'; t.textContent = titulo || (gana ? R(MENSAJES) : tipo === 'fin' ? '¡Fin de la partida!' : R(tipo === 'tablas' ? TABLAS : DERROTA));
  if (!gana) t.classList.add('suave');
  const s = document.createElement('p'); s.className = 'vic-s'; s.textContent = subtitulo || (gana ? R(SUBTITULOS) : tipo === 'fin' ? 'Buena partida' : tipo === 'tablas' ? R(SUB_T) : R(SUB_D));
  const m = document.createElement('div'); m.className = 'vic-m'; m.style.background = a.fondo; m.setAttribute('aria-hidden', 'true');
  if (a.img) { const im = new Image(); im.alt = ''; im.decoding = 'async'; im.src = new URL(a.img, BASE).href; m.append(im); }
  else if (a.goli) { const im = new Image(); im.alt = ''; im.className = 'vic-goli'; im.decoding = 'async'; im.src = new URL('../goli/' + a.goli + '.webp', BASE).href; m.append(im); }
  else { const b = document.createElement('b'); b.textContent = a.emoji; m.append(b); }
  const bs = document.createElement('div'); bs.className = 'vic-b';
  let parar = () => {};
  const cerrar = () => { parar(); fondo.remove(); document.removeEventListener('keydown', tecla); };
  const tecla = e => { if (e.key === 'Escape') cerrar(); };
  const boton = (cls, html, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html; b.addEventListener('click', () => { cerrar(); fn && fn(); }); return b; };
  let res = null;
  if (resumen.length) { res = document.createElement('div'); res.className = 'vic-res'; for (const r of resumen) { const x = document.createElement('span'); const v = document.createElement('b'); v.textContent = r.v; x.append(v, document.createTextNode(r.t)); res.append(x); } }
  const ppal = [];
  if (acciones.siguiente) ppal.push(boton('btn on grande', '➡️ ' + acciones.siguiente.t, acciones.siguiente.fn));
  if (acciones.revancha) ppal.push(boton('btn on grande', '⚔️ ' + (acciones.revancha.t || 'Revancha'), acciones.revancha.fn));
  bs.append(...ppal);
  const g3 = document.createElement('div'); g3.className = 'vic-g3';
  const std = (ic, tx, fn) => { if (!fn) return; const b = boton('vic-act', `<i aria-hidden="true">${ic}</i>${tx}`, fn); g3.append(b); };
  std('🔁', 'Repetir', acciones.repetir); std('⚙️', 'Nueva partida', acciones.nueva); std('🏠', 'Menú', acciones.menu);
  if (g3.children.length) bs.append(g3);
  const sec = document.createElement('div'); sec.className = 'vic-sec';
  sec.append(boton('vic-lk', '👁️ Ver tablero'));
  if (gana && sello && sello.n) {
    const bp = document.createElement('button'); bp.type = 'button'; bp.className = 'vic-lk'; bp.textContent = '📤 Compartir';
    bp.addEventListener('click', async () => { try { const m = await import('./imagen.js'); await m.compartirImagen({ emblema: sello.id, titulo: sello.juego ? '¡Victoria en ' + sello.juego + '!' : '¡Victoria!', linea: 'Sello n.º ' + sello.n.toLocaleString('es-ES') }); } catch (e) {} });
    sec.append(bp);
  }
  bs.append(sec);
  let st = null;
  if (gana && sello && sello.n) {
    st = document.createElement('div'); st.className = 'vic-sello'; st.setAttribute('role', 'status');
    const im = new Image(); im.alt = ''; im.src = new URL('../../img/marca/sello.webp', import.meta.url).href;
    const go = sello.id ? new Image() : document.createElement('b'); if (sello.id) { go.alt = ''; go.className = 'vic-em'; go.src = new URL('../../img/sellos/' + sello.id + '.webp', import.meta.url).href; go.onerror = () => go.remove(); } else { go.textContent = '★'; }
    const tx = document.createElement('span'); tx.innerHTML = '<small>Sello</small>'; const nn = document.createElement('strong'); nn.textContent = 'n.º ' + sello.n.toLocaleString('es-ES'); tx.append(nn);
    const caja = document.createElement('div'); caja.className = 'vic-sello-i'; caja.append(im, go); st.append(caja, tx);
  }
  card.append(t, s, m); if (res) card.append(res); if (st) card.append(st); card.append(bs); fondo.append(fx, card);
  fondo.addEventListener('click', e => { if (e.target === fondo) cerrar(); });
  document.addEventListener('keydown', tecla); document.body.append(fondo);
  const primero = bs.querySelector('button'); if (primero) primero.focus({ preventScroll: true });
  if (!quieta && a.efecto) {
    if (a.efecto === 'confeti') parar = confeti(fx);
    else lluvia(fx, a.efecto, a.emoji === '💐');
  }
  return cerrar;
}
