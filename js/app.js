// Shell de la aplicación: rutas por hash, menú, estadísticas, ajustes y copia de seguridad.
import { traducirCopia } from './core/migrar_ids.js';   // debe ir primero: traslada los datos guardados a los nuevos identificadores
import { activarSolape } from './core/solapar.js';
import { activarTarjetas } from './core/tarjetas.js';
import { JUEGOS, CATEGORIAS, PROXIMAMENTE, GRUPOS, entradas } from './registry.js';
import { $, el, esc, fmtTiempo } from './core/dom.js';
import * as store from './core/storage.js';
import * as aj from './core/ajustes.js';
import * as stats from './core/stats.js';
import * as son from './core/sonido.js';
import * as goli from './core/goli.js';
import { BARAJAS, urlTapete, buscarFondo, cargarBarajas, precargarSeleccion } from './core/cartas.js';
import { filtrarTapetes, ocultarClasicas, modoOscuro } from './core/aspectos.js';
import * as logros from './core/logros.js';
import { conSemilla, conSemillaAsync, hoy, fechaLarga } from './core/semilla.js';
import { VERSION } from './version.js';
import { usuarioActual, esPremium, ponerPremiumPrueba } from './core/usuario.js';
import { mejorarSelects } from './core/desplegable.js';
import { TUTORIALES } from './tutoriales/indice.js';
import { INICIOS } from './inicios.js';

// «Palabras Cruzadas» (el nombre más largo) ocupa justo la zona clara del banner (50 % de su ancho); los demás, más cortos, caben siempre
function ajustarCabecera() {
  const h = document.getElementById('titulo'); if (!h || !h.clientWidth) return;
  const m = document.createElement('span'); m.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:900 100px Fraunces,Georgia,serif;letter-spacing:-.02em'; m.textContent = 'Palabras Cruzadas';
  document.body.appendChild(m); const w = m.getBoundingClientRect().width; m.remove(); if (!w) return;
  h.style.setProperty('--tit-fs', Math.min(0.5 * h.clientWidth / w * 100, h.clientHeight * 0.78).toFixed(1) + 'px');
}
// En el móvil, al desplazar la página la barra del navegador se oculta/aparece y se dispara «resize» (solo cambia un poco el alto).
// Los juegos recalculan su tamaño con ese evento y el contenido se recoloca: la página «salta». Se ignoran esos cambios pequeños de alto.
{
  const addOrig = window.addEventListener.bind(window), remOrig = window.removeEventListener.bind(window), env = new WeakMap();
  window.addEventListener = function (tipo, fn, op) {
    if (tipo !== 'resize' || typeof fn !== 'function') return addOrig(tipo, fn, op);
    let w = innerWidth, h = innerHeight;
    const f = function (e) { if (innerWidth === w && Math.abs(innerHeight - h) < 130) return; w = innerWidth; h = innerHeight; return fn.call(this, e); };
    env.set(fn, f); return addOrig(tipo, f, op);
  };
  window.removeEventListener = function (tipo, fn, op) { return remOrig(tipo, tipo === 'resize' && env.has(fn) ? env.get(fn) : fn, op); };
}
window.addEventListener('resize', ajustarCabecera); ajustarCabecera();
if (document.fonts) { document.fonts.load('900 40px Fraunces').then(ajustarCabecera).catch(() => {}); document.fonts.ready.then(ajustarCabecera); }
const imgIc = (n, w = 22, c = 'ic') => `<img class="${c}" src="img/iconos/${n}.webp" alt="" width="${w}" height="${w}">`;   // icono ilustrado (img/iconos)
const emblema = (id, w = 46) => `<img class="emb" src="img/sellos/${id}.webp" alt="" width="${w}" height="${w}" loading="lazy">`;   // emblema de un juego (img/sellos)
// Los botones que empiezan por un emoji conocido (💡 Pista, ↶ Deshacer, 🏆 Podio…) se muestran con su icono ilustrado, en todos los juegos.
// Icono ilustrado con respaldo: mientras el archivo no esté en ICONOS_LISTOS se muestra el emoji (sin pedir una imagen que no existe).
// Al añadir img/iconos/<nombre>.webp basta con incluir el nombre aquí.
const ICONOS_LISTOS = new Set(['configurar', 'pausa', 'diario', 'ajustes']);
const icoF = (n, emoji, w = 22, c = 'ic') => ICONOS_LISTOS.has(n) ? `<img class="${c}" src="img/iconos/${n}.webp" alt="" width="${w}" height="${w}" data-fb="${emoji}">` : emoji;
document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.dataset.fb) t.replaceWith(document.createTextNode(t.dataset.fb)); }, true);
const ICONOS_BTN = { '💡': 'pista', '↶': 'deshacer', '↩️': 'deshacer', '↩': 'deshacer', '🏆': 'podio', '🎨': 'apariencia', '📖': 'reglas', '📤': 'compartir' };
let iconizando = false, iconizarPend = false;
function iconizar() {
  iconizarPend = false; iconizando = true;
  try {
    document.querySelectorAll('button:not([data-sin-ic]), .btn:not([data-sin-ic])').forEach(b => {
      const n = b.firstChild; if (!n || n.nodeType !== 3) return;
      const t = n.nodeValue.trimStart(), k = Object.keys(ICONOS_BTN).find(e => t.startsWith(e)); if (!k) return;
      const im = document.createElement('img'); im.className = 'ic'; im.alt = ''; im.width = im.height = 22; im.src = 'img/iconos/' + ICONOS_BTN[k] + '.webp';
      n.nodeValue = ' ' + t.slice(k.length).trimStart(); b.insertBefore(im, n);
    });
  } finally { iconizando = false; }
}
new MutationObserver(() => { if (iconizando || iconizarPend) return; iconizarPend = true; requestAnimationFrame(iconizar); }).observe(document.body, { childList: true, subtree: true, characterData: true });
// Título de la cabecera: «JugamiGO» con el sello GO; en cada juego, su nombre en tinta
const cabTxt = (t, href = '') => {
  const e = document.getElementById('titulotxt'); if (!e) return;
  e.style.color = '';
  if (href) { const a = document.createElement('a'); a.className = 'cab-inicio'; a.href = href; a.textContent = t; a.setAttribute('aria-label', t + ': ver los juegos de su categoría'); e.replaceChildren(a); return; }
  if (t === 'JugamiGO') { e.innerHTML = '<a class="cab-inicio" href="#/" aria-label="JugamiGO: ir a la pantalla de inicio">Jugami<span class="go">GO</span></a>'; return; }
  e.textContent = t;
};
let nombreVista = '';       // nombre de la pantalla actual (título de la hoja de opciones); la cabecera es fija
const app = $('#app'), nav = $('#nav');
// En Estadísticas y Ajustes el scroll va dentro de <main> (la página no se desplaza), así las barras del navegador móvil no cambian el tamaño de la pantalla ni mueven el fondo.
const scrollInterno = () => document.body.classList.contains('fondo') || document.body.classList.contains('jfondo');
const leerScroll = () => scrollInterno() ? app.scrollTop : scrollY;
const ponerScroll = y => { if (scrollInterno()) app.scrollTop = y; else scrollTo(0, y); };
const RUTAS = [
  ['cat-logica', 'img:ruta-logica', 'Lógica', '#/cat/logica'],
  ['cat-tablero', 'img:ruta-tablero', 'Tablero', '#/cat/tablero'],
  ['cat-cartas', 'img:ruta-cartas', 'Cartas', '#/cat/cartas'],
  ['cat-palabras', 'img:ruta-palabras', 'Palabras', '#/cat/palabras'],
  ['cat-arcade', 'img:ruta-arcade', 'Arcade', '#/cat/arcade']
];
const VISTAS_USUARIO = ['usuario', 'stats', 'ajustes'];   // la ficha «Usuario» queda marcada en su pantalla y en Diario y Ajustes
let actual = null, token = 0, menuItems = [];
// Antes había un menú ⋯ en la cabecera. Ahora «Reglas» va en la barra inferior y el resto de entradas (Historial, Pista, Podio, Compartir…) se abren desde «Pausa / Salir» → «Más opciones».
const RE_REGLAS = /^(\P{L}+\s)?(Reglas|Reglamento|Cómo se juega)/iu, RE_EN_BARRA = /Apariencia|^(Nuev[oa]\b|Otra palabra)|^⏸️ Pausa/i;
const itemReglas = () => menuItems.find(it => RE_REGLAS.test(it.texto));
// Reiniciar el tablero va en Pausa/Salir; «Reto del día» ya se ve sobre el tablero y «Compartir resultado» está en la ventana de Fin de Partida, y «Comprobar»/«Revelar» son botones del propio juego: ninguno de los tres cuenta como «extra»
const RE_REINICIO = /^(↺ )?(Reiniciar|Empezar de cero|💰 Poner a cero)|^🏳️ Abandonar/i, RE_REDUNDANTE = /^(📅 Reto del d[ií]a|📤 Compartir resultado|Comprobar$|Revelar (letra|palabra)$)/i;
const itemsReinicio = () => menuItems.filter(it => RE_REINICIO.test(it.texto));
const ES_ABANDONAR = /^🏳️ Abandonar/i;
const itemsExtra = () => menuItems.filter(it => !RE_REGLAS.test(it.texto) && !RE_EN_BARRA.test(it.texto) && !RE_REINICIO.test(it.texto) && !RE_REDUNDANTE.test(it.texto));
const V1_KEY = 'juegos-reunidos-save';

aj.aplicarTema();
const CAT_IDS = Object.fromEntries(Object.keys(CATEGORIAS).map(k => [k, JUEGOS.filter(j => j.categoria === k).map(j => j.id)]));
// Si el almacenamiento del navegador está lleno, se avisa (antes la partida dejaba de guardarse sin decir nada).
let ultAvisoLleno = 0;
store.siFalla(() => { if (Date.now() - ultAvisoLleno > 15000) { ultAvisoLleno = Date.now(); setTimeout(() => aviso('⚠️ No se pudo guardar: el almacenamiento del navegador está lleno. Borra partidas en Ajustes.'), 0); } });

/* ---------- utilidades de interfaz ---------- */
function aviso(texto, ms = 2400) {
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const t = el('div', { class: 'toast', role: 'status' }, texto);
  document.body.append(t); setTimeout(() => t.remove(), ms);
}
window.addEventListener('offline', () => { import('./core/resultado.js').then(m => m.mostrarResultado({ res: 'offline' })).catch(() => {}); });
// Avisos de logros nuevos (uno detrás de otro)
function avisarLogros(nuevos) { nuevos.forEach((d, k) => setTimeout(() => { aviso(`🏅 Logro: ${d.nombre}`, 2800); son.play('ganar'); }, 600 + k * 3000)); }
const revisarLogros = () => avisarLogros(logros.revisar(CAT_IDS));
// Pedir un texto con la hoja modal (nombres del podio, palabra secreta del Ahorcado…). Devuelve null si se cancela.
function pedirTexto(titulo, { valor = '', max = 14, nota = '', tipo = 'text', placeholder = '' } = {}) {
  return new Promise(res => {
    const area = tipo === 'area';                                // texto largo de varias líneas (p. ej. un PGN)
    const inp = area ? el('textarea', { class: 'pedir', rows: '8', maxlength: String(max), placeholder, spellcheck: 'false', 'aria-label': titulo })
      : el('input', { class: 'pedir', type: tipo, maxlength: String(max), value: valor, placeholder, autocomplete: 'off', 'aria-label': titulo });
    if (area) inp.value = valor;
    let hecho = false, cerrar;
    const fin = v => { if (hecho) return; hecho = true; cerrar(); res(v); };
    const ok = el('button', { class: 'btn on', type: 'button', onclick: () => fin(inp.value) }, 'Aceptar');
    const no = el('button', { class: 'btn', type: 'button', onclick: () => fin(null) }, 'Cancelar');
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !area) { e.preventDefault(); fin(inp.value); } });
    cerrar = hoja([el('h2', {}, titulo), nota ? el('p', { class: 'note' }, nota) : null, inp, el('div', { class: 'bar', style: 'margin-top:12px' }, no, ok)], () => fin(null));
    setTimeout(() => { inp.focus(); inp.select(); }, 60);
  });
}
// Confirmación con la hoja modal de la app (sustituye al confirm() del navegador). Devuelve una promesa: true = Aceptar, false = Cancelar / cerrar.
function confirmar(txt) {
  return new Promise(res => {
    let hecho = false, cerrar;
    const fin = v => { if (hecho) return; hecho = true; cerrar(); res(v); };
    const ok = el('button', { class: 'btn on', type: 'button', onclick: () => fin(true) }, 'Aceptar');
    const no = el('button', { class: 'btn', type: 'button', onclick: () => fin(false) }, 'Cancelar');
    cerrar = hojaStd('❓ Confirmar', [el('p', { class: 'confirma' }, txt)], [no, ok], () => fin(false), '', true);
    setTimeout(() => ok.focus(), 60);
  });
}
// Compartir un texto: hoja del sistema si existe; si no, al portapapeles.
async function compartir(texto) {
  const url = location.href.split('#')[0];
  try {
    if (navigator.share) { await navigator.share({ title: 'JugamiGO', text: texto, url }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(texto + '\n' + url); aviso('📋 Copiado: pégalo donde quieras'); }
  catch { modal('Compartir', `<p>Copia este texto:</p><p><b>${esc(texto)}</b><br>${esc(url)}</p>`); }
}
/* Las ventanas emergentes se integran con el botón «Atrás» del móvil: al abrir una se añade una entrada al historial,
   y «Atrás» cierra la ventana (en vez de salir del juego). Si se cierra con un botón, esa entrada se retira. */
/* Una sola entrada «centinela» en el historial mientras haya alguna ventana abierta (da igual cuántas): «Atrás» la consume y cierra la de encima;
   si aún quedan ventanas se vuelve a poner. Al cerrar con un botón la centinela se retira con un pequeño retraso, así que si se abre otra ventana
   enseguida (Configurar → empezar → tutorial) se reutiliza y el historial no se desincroniza. */
const pilaModales = []; let saltosHist = 0, idModal = 0, centinela = false, retirando = 0;
let hashCentinela = '';
const ponerCentinela = () => { if (centinela) return; try { history.pushState({ jrModal: 1 }, ''); centinela = true; hashCentinela = location.hash; } catch (e) { /* sin historial */ } };
function retirarCentinela() {
  clearTimeout(retirando);
  retirando = setTimeout(() => { if (!pilaModales.length && centinela) { centinela = false; if (location.hash !== hashCentinela) return; /* ya se navegó a otra pantalla (p. ej. «Sí, salir»): retroceder aquí devolvería al juego; la entrada sobrante se salta sola */ saltosHist++; history.back(); } }, 120);
}
function altaModal(cerrar, ajena = null) { const id = ++idModal; pilaModales.push({ id, cerrar, ajena }); clearTimeout(retirando); ponerCentinela(); return id; }
function bajaModal(id) { const i = pilaModales.findIndex(x => x.id === id); if (i >= 0) pilaModales.splice(i, 1); if (!pilaModales.length) retirarCentinela(); }
window.addEventListener('popstate', e => {
  if (saltosHist > 0) { saltosHist--; return; }                              // retroceso hecho por nosotros mismos
  if (pilaModales.length) {                                                  // «Atrás» con una ventana abierta: cierra la de encima
    centinela = false; const top = pilaModales[pilaModales.length - 1];
    if (top.ajena) {                                                         // ventana propia de un juego: se le pide cerrar con Esc; si no puede (hay que responder), se queda
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      if (!top.ajena.isConnected) bajaModal(top.id);
    } else top.cerrar(true);
    if (pilaModales.length) ponerCentinela();
    return;
  }
  if (e.state && e.state.jrModal) { saltosHist++; history.back(); }        // entrada centinela sobrante: se salta
});
// Ventanas propias de los juegos (no creadas con hoja): se integran con «Atrás» igual que las demás
const CLASES_AJENAS = ['htmodal', 'mtmodal', 'vic', 'tt'];
new MutationObserver(ms => ms.forEach(m => {
  m.addedNodes.forEach(n => { if (n.nodeType === 1 && CLASES_AJENAS.some(c => n.classList.contains(c)) && !n._atras) n._atras = altaModal(null, n); });
  m.removedNodes.forEach(n => { if (n.nodeType === 1 && n._atras) { bajaModal(n._atras); n._atras = 0; } });
})).observe(document.body, { childList: true });
// Configurar partida: secciones automáticas por tema (si el juego no las indica con «seccion» en cada ajuste)
const ICONOS_SEC = { Partida: '🎮', Dificultad: '🧠', Tablero: '🧩', Reglas: '📏', Opciones: '⚙️' };
const SEC_PALABRAS = [['Dificultad', /nivel|dificultad|m[aá]quina|memoria|rival|oponente|cpu|ia\b|ayuda|pistas?|errores|tiempo|velocidad/i], ['Tablero', /tama[nñ]o|tablero|im[aá]genes|tema|ancho|alto|filas|columnas|fichas|cartas|baraja|dorso|mazo|colores|letras|palabras|categor/i], ['Partida', /modo|jugador|equipos?|partida|contra|turno|ronda|duraci|termina|objetivo|apuesta|dinero|puntos?/i]];
function seccionDe(g) { const t = String(g.titulo || ''); const f = SEC_PALABRAS.find(([, re]) => re.test(t)); return f ? f[0] : 'Reglas'; }
// Estándar de las casillas de Configurar: «Personalizar/Personal» → «Editar»; «Nombre 9×9» → nombre arriba y tamaño debajo (dos líneas)
function etiquetaOp(l) {
  if (typeof l !== 'string' || l.includes('\n')) return l;
  if (/^Personaliz(ar|ado)$|^Personal$/i.test(l.trim())) return 'Editar';
  const m = /^(.+?)\s+(\d+\s*[×x]\s*\d+)$/.exec(l.trim());
  return m ? m[1] + '\n' + m[2] : l;
}
function hoja(contenido, alCerrar = null, estandar = false) {
  // estandar: ventana centrada de tamaño fijo bajo el banner y las pestañas (Configurar partida); el resto son hojas desde el borde inferior
  const m = el('div', { class: 'modal' + (estandar ? ' cfg-modal' : '') + (estandar === 'abajo' ? ' cfg-abajo' : ''), role: 'dialog', 'aria-modal': 'true' }, el('div', { class: 'hoja' }, contenido));
  const bloq = estandar ? el('div', { class: 'cfg-bloq', 'aria-hidden': 'true' }) : null; if (bloq) document.body.append(bloq);   // deja banner y pestañas visibles pero inactivos
  let cerrada = false, id = 0;
  const cerrar = viaAtras => { if (cerrada) return; cerrada = true; m.remove(); if (bloq) bloq.remove(); document.removeEventListener('keydown', esc_);
    bajaModal(id);
    if (alCerrar) alCerrar(); };
  const esc_ = e => { if (e.key === 'Escape' && [...document.querySelectorAll('.modal')].pop() === m) cerrar(); };   // con ventanas apiladas, Esc cierra solo la de encima
  m.addEventListener('click', e => { if (e.target === m) cerrar(); });
  document.addEventListener('keydown', esc_);
  document.body.append(m);
  id = altaModal(cerrar);
  return cerrar;
}
// Ventana estándar (misma que «Configurar partida»): cabecera fija, cuerpo con scroll y pie fijo; se centra bajo el banner y deja margen abajo
function hojaStd(titulo, cuerpo, pie, alCerrar = null, sub = '', abajo = false) {
  const ic = /^(\S+)\s+(.*)$/.exec(titulo) && !/^[\w¿¡«]/.test(titulo) ? /^(\S+)\s+(.*)$/.exec(titulo) : null;
  const cab = el('div', { class: 'cfg-cab' }, ic ? el('span', { class: 'cfg-eng', 'aria-hidden': 'true' }, ic[1]) : null, el('div', {}, el('h2', {}, ic ? ic[2] : titulo), sub ? el('small', {}, sub) : null));
  const cu = el('div', { class: 'cfg-cuerpo' }, ...[].concat(cuerpo).filter(Boolean));
  const pi = pie && pie.length ? el('div', { class: 'bar cfg-pie' }, ...pie) : null;
  const m = hoja([cab, cu, pi].filter(Boolean), alCerrar, abajo ? 'abajo' : true);
  [...document.querySelectorAll('.modal.cfg-modal')].pop()?.querySelector('.hoja')?.classList.add('cfg-auto');
  return m;
}
// opts (opcional): { boton: 'Aceptar' (texto del botón), x: true (añade ✕ arriba a la derecha), alCerrar: fn }
function modal(titulo, html, opts = {}) {
  const cuerpo = el('div', { class: 'cuerpo' }); cuerpo.innerHTML = html;
  const b = el('button', { class: 'btn on' }, opts.boton || 'Cerrar');
  const cerrar = hojaStd(titulo, [cuerpo], [b], opts.alCerrar || null); b.addEventListener('click', cerrar);
  if (opts.x) { const cab = cuerpo.parentNode && cuerpo.parentNode.previousSibling; if (cab) { cab.style.position = 'relative'; cab.append(el('button', { class: 'cfg-x', 'aria-label': 'Cerrar', style: 'position:absolute;right:0;top:0;width:34px;height:34px;border-radius:50%;border:2px solid var(--line);background:var(--card);color:var(--ink);font:900 16px/1 inherit;cursor:pointer', onclick: () => cerrar() }, '✕')); } }
  return { cuerpo, cerrar };
}
function abrirMenu(lista) {
  if (!lista || !lista.length) return;
  let cerrar;
  const items = lista.map(it => el('button', { class: 'item' + (it.peligro ? ' danger' : ''), 'aria-pressed': it.activo == null ? false : String(!!it.activo), onclick: () => { cerrar(); it.accion(); } }, it.texto));
  cerrar = hojaStd('⋯ Más opciones', items, [el('button', { class: 'btn on', onclick: () => cerrar() }, 'Cerrar')], null, nombreVista);
}

/* ---------- API que reciben los juegos ---------- */
function crearApi(j, ent, mod, root) {
  const id = j.id;
  let abrirAsp = null, defBarra = null;
  // Barra inferior común (Nuevo panel / Configurar / Apariencia / Pausa-Salir): cada juego la pide con api.barraHtml() al final de su pantalla de partida.
  const PANEL = ['sopaletras', 'crucigramas', 'elrosco', 'ruletamillonaria', 'encadenadas', 'numerosyletras', 'elahorcado'];
  let celebrada = 0, cargadoFin = false, terminada = false;   // terminada: la partida actual ya acabó (salió su ventana de Fin de Partida)
  function selloVictoria() { const T = stats.todas(); return { id, n: Object.values(T).reduce((a, s) => a + (s && s.victorias || 0), 0), juego: (JUEGOS.find(j => j.id === id) || {}).nombre || '' }; }
  // Ventana estándar de Fin de Partida (core/victoria.js): victoria, derrota y tablas. `x` = {tiempo, puntos, resumen, siguiente:{t,fn}, revancha:{t,fn}} que aporta el juego.
  function fin(tipo, x = {}) {
    if (cargadoFin || Date.now() - celebrada < 3000) return;
    celebrada = Date.now(); terminada = true;
    const animar = aj.ajustes().celebrar !== false;
    setTimeout(() => {
      if (!root.isConnected) return;
      import('./core/victoria.js').then(m => {
        if (!root.isConnected) return;
        const resumen = x.resumen ? x.resumen.slice() : [];
        if (!x.resumen) {
          if (Number.isFinite(x.tiempo) && x.tiempo > 0) resumen.push({ v: Math.floor(x.tiempo / 60) + ':' + String(Math.round(x.tiempo % 60)).padStart(2, '0'), t: 'tiempo' });
          if (Number.isFinite(x.puntos)) resumen.push({ v: String(x.puntos), t: 'puntos' });
          const S = stats.todas()[id]; if (S && S.partidas) resumen.push({ v: S.victorias + '/' + S.partidas, t: 'ganadas' });
        }
        m.celebrar({ tipo, animar, titulo: x.titulo || '', subtitulo: x.subtitulo || '', resumen: resumen.slice(0, 3), sello: tipo === 'victoria' ? selloVictoria() : null,
          acciones: {
            repetir: x.repetir || (defBarra && defBarra.nueva ? () => defBarra.nueva() : null),
            nueva: INICIOS[id] || hayConfig() ? () => apiRef.gen('nueva') : null,
            menu: () => { location.hash = j.categoria ? '#/cat/' + j.categoria : '#/'; },
            siguiente: x.siguiente ? { t: x.siguiente.t, fn: x.siguiente.fn } : null,
            revancha: x.revancha ? { t: x.revancha.t, fn: x.revancha.fn } : null } });
      }).catch(() => {});
    }, 900);
  }
  const victoria = x => fin('victoria', x);
  const resultadoSuave = (res, primero, x) => fin(res === 'tablas' ? 'tablas' : 'derrota', x);
  const etiquetaNueva = () => (defBarra && defBarra.etiqueta) || (j.categoria === 'logica' || PANEL.includes(id) ? 'Nuevo panel' : 'Nueva partida');
  // Pausa: el juego puede dar `pausar()/reanudar()` propios y/o `crono: () => cronómetro` (se para y se reanuda solo si estaba en marcha).
  const parar_ = () => {
    let c = null, activo = false;
    try { c = defBarra && defBarra.crono ? defBarra.crono() : null; activo = !!(c && c.activo); if (activo) c.pausar(); defBarra && defBarra.pausar && defBarra.pausar(); } catch (e) { console.error(e); }
    return origen => { try { if (activo && c && !c.activo) c.iniciar(); defBarra && defBarra.reanudar && defBarra.reanudar(origen); } catch (e) { console.error(e); } };
  };
  let pausaExt = false;                            // mientras la pantalla de Inicio abierta desde «Nueva partida» mantiene el juego en pausa
  const pausaTemp = fn => { if (pausaExt) return fn(() => {}); const seguir = parar_(); fn(() => seguir('aux')); };
  // Tutorial del juego (js/tutoriales/<id>.js): ventana con pasos; se pausa la partida mientras dura.
  async function lanzarTutorial() {
    if (!TUTORIALES[id]) return;
    try {
      const [mt, core] = await Promise.all([TUTORIALES[id](), import('./core/tutorial.js')]);
      if (!document.getElementById('cssTutorial')) { const l = el('link', { rel: 'stylesheet', href: 'css/tutorial.css', id: 'cssTutorial' }); l.dataset.juego = '*'; document.head.append(l); }
      pausaTemp(volver => {
        let cerrar; const cont = core.crearTutorial(mt.TUTORIAL, { cerrar: () => cerrar && cerrar(), hecho: () => aj.setPref(id, '_tutoHecho', true) });
        cerrar = hoja([cont], volver);
      });
    } catch (e) { console.error(e); aviso('No se pudo abrir el tutorial.'); }
  }
  // Primera vez en el juego (sin partida guardada): se ofrece el tutorial como mucho dos veces.
  function ofrecerTutorial() {
    if (!TUTORIALES[id] || aj.pref(id, '_tutoHecho', false) || (aj.pref(id, '_tutoOf', 0) || 0) >= 2 || ent) return;
    setTimeout(() => {
      if (!root.isConnected) return;
      aj.setPref(id, '_tutoOf', (aj.pref(id, '_tutoOf', 0) || 0) + 1);
      let cerrar;
      const b1 = el('button', { class: 'btn on', style: 'margin:4px', onclick: () => { cerrar(); lanzarTutorial(); } }, '🎓 Sí, enséñame'),
        b2 = el('button', { class: 'btn', style: 'margin:4px', onclick: () => cerrar() }, 'Ahora no'),
        b3 = el('button', { class: 'btn', style: 'margin:4px', onclick: () => { aj.setPref(id, '_tutoOf', 9); cerrar(); } }, 'No preguntar más');
      b1.style.margin = b2.style.margin = b3.style.margin = '0'; b1.style.flex = '1 1 100%';
      cerrar = hojaStd('🎓 Tutorial rápido', [el('p', { class: 'note' }, `Te explico cómo se juega a ${j.nombre} paso a paso, con ejercicios cortos. Lo tendrás siempre en «Reglas».`)], [b1, b2, b3], null, j.nombre);
    }, 700);
  }
  const hayConfig = () => !!(defBarra && defBarra.config && defBarra.config.grupos && !defBarra.config.pantalla && defBarra.config.inicio !== false);   // inicio:false → el juego conserva su propia pantalla de inicio
  // modo 'inicio': la misma ventana al abrir el juego sin partida o al pulsar «Jugar» en su pantalla de inicio (botón «Jugar» en vez de «Nueva partida»)
  function abrirConfig(modo = 'menu', alCerrar = null) {
    const c = defBarra && defBarra.config; if (!c) return;
    if (c.pantalla) { c.pantalla(); return; }       // el juego usa su propia pantalla de configuración (la inicial)
    pausaTemp(volver => {
      const vals = JSON.parse(JSON.stringify(c.valores())), cont = el('div', { class: 'cfg-cont' });
      let aplicado = false, cerrar;
      const abiertas = new Map();
      // Jugadores: una fila por jugador con color/ficha, nombre y Persona · CPU · Nadie (g.marca(i) pone la ficha; g.boton = botón extra, p. ej. «Fichas»)
      const TIPOS_J = [['h', 'Persona'], ['c', 'CPU'], ['n', 'Nadie']];
      const activos = g => (vals[g.clave] || []).filter(j => j[1] !== 'n').length;
      const jugadoresEl = g => el('div', { class: 'cfg-g cfg-jug' }, el('span', { class: 'lbl' }, g.titulo || 'Jugadores'),
        ...(vals[g.clave] || []).map(([nom, t], i) => {
          const marca = el('span', { class: 'cfg-dot', 'aria-hidden': 'true' }); const m = g.marca ? g.marca(i) : null; if (m instanceof Node) marca.append(m); else if (m) marca.innerHTML = m; if (g.pintar) queueMicrotask(() => g.pintar(marca));
          return el('div', { class: 'cfg-jf', style: `--c:${g.colores ? g.colores[i] : 'var(--purple)'}` }, marca,
            el('input', { class: 'nom', type: 'text', maxlength: g.nombreMax || 14, value: nom, placeholder: g.ph ? g.ph(i) : `Jugador ${i + 1}`, 'aria-label': `Nombre del jugador ${i + 1}`, 'data-jn': g.clave + ',' + i }),
            g.boton ? el('button', { type: 'button', class: 'btn cfg-jb', 'data-jb': g.clave + ',' + i }, g.boton.texto) : null,
            el('div', { class: 'seg', role: 'group', 'data-n': (typeof g.tipos === 'function' ? g.tipos(i) : g.tipos || TIPOS_J).length, 'aria-label': `Tipo del jugador ${i + 1}` }, ...(typeof g.tipos === 'function' ? g.tipos(i) : g.tipos || TIPOS_J).map(([k, l]) => el('button', { type: 'button', class: 'btn' + (t === k ? ' on' : ''), 'aria-pressed': String(t === k), 'data-jt': g.clave + ',' + i, 'data-v': k }, l))));
        }),
        g.minimo && activos(g) < g.minimo ? el('small', { class: 'note cfg-aviso' }, `Hacen falta al menos ${g.minimo} jugadores.`) : g.nota ? el('small', { class: 'note' }, g.nota) : null);
      // Niveles numerados (Encajados): desplegable con una rejilla de 5 columnas; g.niveles = { items: [{ v, t, estado: 'ok' | 'libre' | 'bloq' }], icono, resumen }
      const nivelesEl = g => {
        const hay = g.niveles.items.some(i => i.estado !== 'bloq'), tit = g.titulo;
        const d = el('details', { class: 'cfg-sec cfg-niv' + (hay ? '' : ' cfg-bloq-sec') }, el('summary', {}, el('span', { class: 'cfg-si', 'aria-hidden': 'true' }, g.niveles.icono || '🔢'), el('b', {}, tit), el('small', {}, g.niveles.resumen || '')),
          el('div', { class: 'cfg-rejilla' }, ...g.niveles.items.map(i => el('button', { type: 'button', class: 'cfg-nv ' + i.estado + (String(vals[g.clave]) === String(i.v) ? ' on' : ''), 'data-kn': g.clave, 'data-v': JSON.stringify(i.v), disabled: i.estado === 'bloq', 'aria-label': `Nivel ${i.t}` + (i.estado === 'ok' ? ', superado' : i.estado === 'bloq' ? ', bloqueado' : '') }, el('b', {}, String(i.t)), el('small', {}, i.estado === 'ok' ? '✔' : i.estado === 'bloq' ? '🔒' : '')))));
        d.open = hay && (abiertas.has(tit) ? abiertas.get(tit) : g.niveles.items.some(i => String(vals[g.clave]) === String(i.v)));
        d.addEventListener('toggle', () => { if (!hay) { d.open = false; return; } abiertas.set(tit, d.open); });
        d.querySelector('summary').addEventListener('click', e => { if (!hay) e.preventDefault(); });
        return d;
      };
      const grupoEl = g => g.niveles ? nivelesEl(g) : g.jugadores ? jugadoresEl(g) : el('div', { class: 'cfg-g' }, el('span', { class: 'lbl' }, g.titulo),
        g.desplegable || (g.opciones.length > 6 && !g.jugadores)
          ? el('select', { class: 'desplegable', 'data-ks': g.clave, 'aria-label': g.titulo }, ...g.opciones.map(([v, l]) => el('option', { value: JSON.stringify(v), selected: String(vals[g.clave]) === String(v) }, l)))
          : el('div', { class: 'seg', role: 'group', 'data-n': g.opciones.length, 'aria-label': g.titulo }, ...g.opciones.map(([v, l, ic]) => el('button', { type: 'button', class: 'btn' + (String(vals[g.clave]) === String(v) ? ' on' : ''), 'data-k': g.clave, 'data-v': JSON.stringify(v), 'aria-pressed': String(vals[g.clave]) === String(v) }, ic ? el('span', { class: 'cfg-ico', 'aria-hidden': 'true' }, ic) : null, ic ? el('span', {}, etiquetaOp(l)) : etiquetaOp(l)))),
        g.nota ? el('small', { class: 'note' }, g.nota) : null);
      const resumen = gs => gs.map(g => { if (g.jugadores) return (vals[g.clave] || []).map((j, i) => j[1] !== 'n' ? j[0] || (g.ph ? g.ph(i) : '—') : null).filter(Boolean).join(', '); const o = g.opciones.find(([v]) => String(vals[g.clave]) === String(v)); return o ? String(o[1]).split('\n')[0].trim() : ''; }).filter(Boolean).join(' · ');
      // ¿Elegir alguna opción hace aparecer o desaparecer ajustes? Se prueba con cada opción de cada ajuste (sin tocar los valores reales)
      let cambia = null;
      const estructuraCambia = () => {
        if (cambia !== null) return cambia;
        const claves = v => { try { return c.grupos(v).filter(g => g.visible !== false).map(g => g.clave).join(','); } catch { return ''; } };
        const base = claves(vals); cambia = false;
        try { for (const g of c.grupos(vals)) { if (g.jugadores || !g.opciones) continue; for (const [o] of g.opciones) { const v = JSON.parse(JSON.stringify(vals)); v[g.clave] = o; if (c.alCambiar) c.alCambiar(v, g.clave); if (claves(v) !== base) { cambia = true; return cambia; } } } } catch { /* sin sondeo */ }
        return cambia;
      };
      const pintar = () => {
        const vis = c.grupos(vals).filter(g => g.visible !== false), nodos = [], secs = [];
        const auto = !estructuraCambia() && vis.filter(g => !g.plano).length >= 4 && !vis.some(g => g.seccion);          // con 4 o más ajustes se ordenan solos en secciones por tema; nunca si al elegir una opción aparecen o desaparecen ajustes (las cajas no deben aparecer solo con ciertas opciones)
        const sec = g => g.plano ? null : g.seccion || (auto ? seccionDe(g) : null);
        vis.forEach(g => {
          const t = sec(g);
          if (!t) { nodos.push(grupoEl(g)); return; }
          let x = secs.find(q => q.t === t); if (!x) { x = { t, ic: g.icono || ICONOS_SEC[t] || '⚙️', gs: [], hijos: [] }; secs.push(x); nodos.push(x); }
          x.gs.push(g); x.hijos.push(grupoEl(g));
        });
        const plano = secs.length < 2 && !vis.some(g => g.seccion);          // una sola sección: sin desplegable
        cont.replaceChildren(...nodos.map(n => {
          if (!n.t) return n;
          if (plano) return el('div', { class: 'cfg-plano' }, ...n.hijos);
          const d = el('details', { class: 'cfg-sec' }, el('summary', {}, el('span', { class: 'cfg-si', 'aria-hidden': 'true' }, n.ic), el('b', {}, n.t), el('small', {}, resumen(n.gs))), el('div', { class: 'cfg-sc' }, ...n.hijos));
          d.open = abiertas.has(n.t) ? abiertas.get(n.t) : (secs.length <= 3 || n === secs[0]);
          d.addEventListener('toggle', () => abiertas.set(n.t, d.open));
          return d;
        }));
        mejorarSelects(cont); actualizarEmp();
      };
      const jugadoresGrupo = clave => c.grupos(vals).find(g => g.jugadores && g.clave === clave);
      const validoJ = () => c.grupos(vals).filter(g => g.jugadores && g.minimo).every(g => activos(g) >= g.minimo);
      const actualizarEmp = () => { if (emp) emp.disabled = !validoJ(); };
      cont.addEventListener('input', e => { const i = e.target.dataset && e.target.dataset.jn; if (!i) return; const [k, n] = i.split(','); vals[k][+n][0] = e.target.value.slice(0, 14); });
      cont.addEventListener('click', async e => {
        const jt = e.target.closest('button[data-jt]');
        if (jt) { const [k, n] = jt.dataset.jt.split(','); vals[k][+n][1] = jt.dataset.v; if (c.alCambiar) c.alCambiar(vals, k); pintar(); actualizarEmp(); return; }
        const jb = e.target.closest('button[data-jb]');
        if (jb) { const [k, n] = jb.dataset.jb.split(','); const g = jugadoresGrupo(k); if (g && g.boton) { await g.boton.accion(+n, vals); pintar(); } return; }
        const bn = e.target.closest('button[data-kn]');
        if (bn) { vals[bn.dataset.kn] = JSON.parse(bn.dataset.v); if (c.alCambiar) c.alCambiar(vals, bn.dataset.kn); pintar(); return; }
        const b = e.target.closest('button[data-k]'); if (!b) return;
        vals[b.dataset.k] = JSON.parse(b.dataset.v); if (c.alCambiar) c.alCambiar(vals, b.dataset.k); pintar();
      });
      cont.addEventListener('change', e => { const sl = e.target.closest('select[data-ks]'); if (!sl) return; vals[sl.dataset.ks] = JSON.parse(sl.value); if (c.alCambiar) c.alCambiar(vals, sl.dataset.ks); pintar(); });
      let emp = null;
      pintar();
      emp = el('button', { class: 'btn on', onclick: () => { if (!validoJ()) return; aplicado = true; cerrar(); c.aplicar({ ...vals }); } }, modo === 'inicio' ? '▶️ Jugar' : '▶️ ' + etiquetaNueva()); actualizarEmp();
      cerrar = hoja([el('div', { class: 'cfg-cab' }, el('span', { class: 'cfg-eng', 'aria-hidden': 'true' }, '⚙️'), el('div', {}, el('h2', {}, 'Configurar partida'), el('small', {}, (JUEGOS.find(x => x.id === id) || {}).nombre || ''))),
        el('div', { class: 'cfg-cuerpo' }, el('p', { class: 'note' }, c.nota || (modo === 'inicio' ? 'Elige cómo quieres jugar y empieza.' : 'Elige las opciones y empieza una partida nueva. La partida actual se abandona.')), cont),
        el('div', { class: 'bar cfg-pie' }, el('button', { class: 'btn', onclick: () => cerrar() }, modo === 'inicio' ? 'Ahora no' : 'Cancelar'), emp)], () => { if (!aplicado) volver(); else { const o = document.getElementById('iniJuego'); if (o) o.remove(); } if (alCerrar) alCerrar(aplicado); }, true);
    });
  }
  // Al abrir el juego: con partida guardada sin terminar se ofrece «Continuar»; sin ella se abre Configurar partida (el mismo diseño que el del menú inferior).
  function arranque(A) {
    const sigue = () => setTimeout(ofrecerTutorial, 0);
    let hay = null; try { hay = ent && !ent.fin ? mod.validar(ent.datos) : null; } catch { hay = null; }
    if (hay) {
      pausaTemp(volver => {
        let cerrar, eleg = false;
        const b1 = el('button', { class: 'btn on', onclick: () => { eleg = true; cerrar(); } }, '▶️ Continuar'),
          b2 = el('button', { class: 'btn', onclick: () => { eleg = true; cerrar(); setTimeout(() => (hayConfig() ? abrirConfig('inicio') : defBarra && defBarra.nueva && defBarra.nueva()), 0); } }, `🆕 ${etiquetaNueva()}`);
        cerrar = hojaStd('⏯️ Partida en curso', [el('p', { class: 'note' }, ent.resumen ? `Tienes una partida a medias: ${ent.resumen}.` : 'Tienes una partida a medias.')], [b2, b1], () => { if (!eleg) { /* cerrada con Esc o fuera: sigue la partida */ } volver(); }, j.nombre, true);
      });
      return;
    }
    if (INICIOS[id]) { pantallaInicio(A); sigue(); return; }                  // todos los juegos salvo Aeropuerto y Cumbre Blanca (pantalla propia más elaborada)
    sigue();
  }
  // Pantalla de inicio común: descripción del juego y «Jugar» (abre Configurar partida), «Apariencia» y «Reglas». Se quita al empezar una partida.
  function pantallaInicio(A, medio = false) {
    const quitar = () => { const o = document.getElementById('iniJuego'); if (o) o.remove(); };
    quitar();
    let seguirExt = null;
    if (medio) { seguirExt = parar_(); pausaExt = true; }   // abierta a mitad de partida: se pausa hasta jugar de nuevo o volver
    const soltar = reanudar => { if (!medio || !seguirExt) return; const s = seguirExt; seguirExt = null; pausaExt = false; if (reanudar) s('aux'); };
    const p = el('div', { id: 'iniJuego', class: 'ini-juego' });
    const T = INICIOS[id] || {}, pasos = (T.p || []).map((x, i) => `<li><b>${i + 1}</b><span>${esc(x)}</span></li>`).join('');
    const rs = store.getResumen(id), viva = !terminada && !!(rs && !rs.fin && rs.resumen);   // «Volver a la partida» solo con una partida empezada y sin terminar
    p.style.setProperty('--ij', j.color || '#2A8FD1');
    p.innerHTML = `<div class="ini-juego-c">
      <div class="ij-cab"><img class="ij-sello" src="img/sellos/${esc(id)}.webp" alt="" onerror="this.style.display='none'"><div><h2>${esc(j.nombre)}</h2><small>${esc(CATEGORIAS[j.categoria] || '')}</small></div><img class="ij-goli" src="img/goli/saludando.webp" alt=""></div>
      <div class="ij-card"><p>${esc(T.t || j.descripcion || '')}</p>${pasos ? `<h3>Cómo se juega</h3><ol class="ij-pasos">${pasos}</ol>` : ''}</div>
      <button class="btn on pm ij-jugar" data-ij="jugar">${imgIc('jugar', 26)} Jugar</button>
      <div class="bar pie">${medio && viva ? '<button class="btn" data-ij="volver">⬅️ Volver a la partida</button>' : ''}${defBarra && defBarra.podio ? `<button class="btn" data-ij="podio">${imgIc('podio', 22)} Podio</button>` : ''}<button class="btn" data-ij="aspecto">${imgIc('apariencia', 22)} Apariencia</button><button class="btn" data-ij="reglas">${imgIc('reglas', 22)} Reglas</button>${TUTORIALES[id] ? '<button class="btn" data-ij="tutorial">🎓 Tutorial</button>' : ''}</div></div>`;
    p.addEventListener('click', e => {
      const b = e.target.closest('[data-ij]'); if (!b) return; const a = b.dataset.ij;
      if (a === 'jugar') { if (hayConfig()) abrirConfig('inicio', ap => { if (ap) { quitar(); soltar(false); } }); else { quitar(); soltar(false); if (medio && defBarra && defBarra.nueva) defBarra.nueva(); } }
      else if (a === 'volver') { quitar(); soltar(true); }
      else if (a === 'podio') defBarra.podio(); else if (a === 'aspecto') A.gen('aspecto'); else if (a === 'reglas') A.gen('reglas'); else if (a === 'tutorial') lanzarTutorial();
    });
    root.append(p);
  }
  // Pantallas de inicio antiguas: sus filas de ajustes (modo, nivel…) ya están en Configurar partida; se ocultan y se muestra un resumen.
  function unificarInicio() {
    if (!hayConfig() || !root.querySelector('.bar.pie')) return;
    let ocultas = 0;
    root.querySelectorAll('.bar:not(.pie), .cfg-g').forEach(b => { if (!b.classList.contains('cfg-oculto') && b.querySelector(':scope > .lbl') && b.querySelector(':scope > .seg, :scope > select, :scope > .desplegable, :scope > .dsp')) { b.classList.add('cfg-oculto'); ocultas++; } });
    const nz = t => String(t).toLowerCase().replace(/[^a-záéíóúñ0-9 ]/g, '').trim();
    let tit = []; try { tit = defBarra.config.grupos(defBarra.config.valores()).map(g => nz(g.titulo)); } catch { /* sin títulos */ }
    root.querySelectorAll('label.chk').forEach(l => { const t = nz((l.querySelector('b') || l).textContent.split(':')[0]); if (t && !l.classList.contains('cfg-oculto') && tit.some(x => x === t || x.startsWith(t) || t.startsWith(x))) { l.classList.add('cfg-oculto'); ocultas++; } });
    let conJ = false; try { conJ = defBarra.config.grupos(defBarra.config.valores()).some(g => g.jugadores); } catch { /* sin jugadores */ }
    root.querySelectorAll('.jugfila').forEach(b => { const x = conJ ? b : b.querySelector(':scope > .seg'); if (x && !x.classList.contains('cfg-oculto')) { x.classList.add('cfg-oculto'); ocultas++; } });   // jugadores y tipos ya están en Configurar partida   // Persona/CPU/Nadie ya está en Configurar partida (los nombres se siguen escribiendo aquí)
    const pie = root.querySelector('.bar.pie');
    if (ocultas || (root.querySelector('.cfg-oculto') && !root.querySelector('.cfg-resumen'))) {
      root.querySelector('.cfg-resumen') && root.querySelector('.cfg-resumen').remove();
      try {
        const c = defBarra.config, v = c.valores(), txt = c.grupos(v).filter(g => g.visible !== false && !g.desplegable).map(g => { if (g.jugadores) return `<span><small>${esc(g.titulo || 'Jugadores')}</small> ${esc((v[g.clave] || []).map((j, i) => j[1] !== 'n' ? j[0] || (g.ph ? g.ph(i) : '—') : null).filter(Boolean).join(' · '))}</span>`; const o = g.opciones.find(([x]) => String(v[g.clave]) === String(x)); return o ? `<span><small>${esc(g.titulo)}</small> ${esc(String(o[1]).split('\n')[0])}</span>` : ''; }).filter(Boolean).join('');
        if (txt) { const d = el('div', { class: 'cfg-resumen' }); d.innerHTML = txt; pie.insertAdjacentElement('beforebegin', d); }
      } catch (e) { /* sin resumen */ }
    }
  }
  function vigilarInicio() {
    let q = 0; const mo = new MutationObserver(() => { if (q) return; q = setTimeout(() => { q = 0; mo.disconnect(); try { unificarInicio(); } finally { mo.observe(root, { childList: true, subtree: true }); } }, 0); });
    mo.disconnect(); try { unificarInicio(); } finally { mo.observe(root, { childList: true, subtree: true }); }
    root.addEventListener('click', e => { const b = e.target.closest('[data-pie="nueva"]'); if (!b || !hayConfig()) return; e.preventDefault(); e.stopPropagation(); abrirConfig('inicio'); }, true);
  }
  function preguntarSalir() {
    const seguir = parar_();
    let decidido = false, cerrar;
    const no = el('button', { class: 'btn on', onclick: () => { decidido = true; cerrar(); seguir('salir'); } }, 'No, seguir jugando');
    const si = el('button', { class: 'btn', onclick: () => { decidido = true; cerrar(); if (defBarra && defBarra.salir) defBarra.salir(); else location.hash = j.categoria ? '#/cat/' + j.categoria : '#/'; } }, 'Sí, salir');
    const extra = itemsExtra();
    const mas = extra.length ? el('button', { class: 'btn', style: 'width:100%', onclick: () => { decidido = true; cerrar(); seguir('salir'); setTimeout(() => abrirMenu(extra), 0); } }, '⋯ Más opciones del juego') : null;
    const propios = itemsReinicio(), aband = propios.filter(it => ES_ABANDONAR.test(it.texto)), rei = propios.find(it => !ES_ABANDONAR.test(it.texto))
      || (defBarra && defBarra.nueva ? { peligro: true, accion: async () => { if (await confirmar('¿Reiniciar? Se pierde la partida actual y empieza otra desde cero.')) defBarra.nueva(); } } : null);
    const botonR = (it, texto) => el('button', { class: 'btn' + (it.peligro ? ' danger' : ''), style: 'width:100%', onclick: () => { decidido = true; cerrar(); seguir('salir'); setTimeout(() => it.accion(), 0); } }, texto);
    const rebs = [...(rei ? [botonR(rei, '↺ Reiniciar')] : []), ...aband.map(it => botonR(it, it.texto))];
    cerrar = hojaStd('⏸️ Partida en pausa', [el('p', {}, '¿Salir de la partida?'), ...rebs, mas], [si, no], () => { if (!decidido) seguir('salir'); }, nombreVista);
  }
  const apiRef = {
    barra(def) { defBarra = def; },
    barraHtml() {
      return `<div class="barra-gen" role="group" aria-label="Controles de la partida"><button type="button" data-gen="nueva"><span aria-hidden="true">${imgIc('nueva', 26)}</span>${esc(j.categoria === 'logica' || PANEL.includes(id) ? 'Nuevo panel' : 'Nueva partida')}</button>${abrirAsp ? `<button type="button" data-gen="aspecto"><span aria-hidden="true">${imgIc('apariencia', 26)}</span>Apariencia</button>` : ''}<button type="button" data-gen="reglas"><span aria-hidden="true">${imgIc('reglas', 26)}</span>Reglas</button><button type="button" data-gen="salir"><span aria-hidden="true">${icoF('pausa', '⏸️', 26)}</span>Pausa / Salir</button></div>`;
    },
    gen(ac) {
      if (!defBarra) return;
      if (ac === 'nueva') { if (INICIOS[id] || hayConfig()) pantallaInicio(this, true); else if (defBarra.nueva) defBarra.nueva(); }   // «Nueva partida» abre la pantalla de Inicio del juego (desde ahí: Jugar → opciones → partida nueva)
      else if (ac === 'config') abrirConfig('inicio');
      else if (ac === 'aspecto') { if (abrirAsp) pausaTemp(volver => abrirAsp(volver)); }
      else if (ac === 'reglas') {
        const r = itemReglas();
        if (!TUTORIALES[id]) { if (r) r.accion(); return; }
        // Con tutorial: se elige entre leer las reglas o hacerlo
        let cerrar; const b1 = el('button', { class: 'item', onclick: () => { cerrar(); if (r) r.accion(); } }, '📖 Ver las reglas'), b2 = el('button', { class: 'item', onclick: () => { cerrar(); lanzarTutorial(); } }, '🎓 Hacer el tutorial (paso a paso)');
        cerrar = hojaStd('📖 Reglas', [b2, ...(r ? [b1] : [])], [el('button', { class: 'btn on', onclick: () => cerrar() }, 'Cerrar')], null, nombreVista);
      }
      else if (ac === 'salir') preguntarSalir();
    },
    id, root, tutorial: () => lanzarTutorial(), ofrecerTutorial, arranque() { return arranque(this); }, vigilarInicio,
    // Partida ya terminada que se reabre: no se vuelve a anotar ni a celebrar hasta que el juego guarde una partida en curso (nueva o con jugadas deshechas)
    cargar() { if (!ent) return null; try { const d = mod.validar(ent.datos) || null; cargadoFin = !!(d && ent.fin); return d; } catch { return null; } },
    guardar: (datos, resumen = null, fin = false) => { if (!fin) { cargadoFin = false; if (Date.now() - celebrada > 1500) terminada = false; } else terminada = true; return store.setJuego(id, datos, resumen, fin); },
    borrar: () => store.borrarJuego(id),
    // r.silencio: anota la estadística sin abrir la ventana de victoria/derrota (juegos con muchas manos seguidas, como Blackjack)
    final: (res, x) => resultadoSuave(res, false, x),
    registrar: r => {
      if (cargadoFin) return;
      const primero = !((stats.todas()[id] || {}).partidas);
      stats.registrar(id, r); revisarLogros();
      if (r && r.silencio) return;
      if (r && r.res === 'victoria') victoria(r);
      else if (r && (r.res === 'derrota' || r.res === 'tablas')) resultadoSuave(r.res, primero, r);
      else if (r && (r.res === 'empate')) fin('tablas', r);
      else if (r && r.res === 'partida') setTimeout(() => { if (Date.now() - celebrada > 1000) fin('fin', r); }, 0);   // sin ganador claro (arcade, solitario…): ventana neutra salvo que el juego llame enseguida a api.victoria()
    },
    // Victoria: mensaje y animación al azar con el botón de nueva partida (core/victoria.js), común a todos los juegos.
    // Se lanza sola con registrar({ res: 'victoria' }); los modos sin CPU (2 jugadores) que no puntúan llaman a api.victoria() al acabar con ganador.
    victoria,
    // Ventana de Fin de Partida sin registrar estadística (p. ej. cada nivel de una campaña): api.fin('victoria'|'derrota'|'tablas', {resumen, siguiente:{t,fn}, revancha:{t,fn}, repetir})
    fin,
    record: variante => stats.record(id, variante),
    pref: (k, d) => aj.pref(id, k, d), setPref: (k, v) => aj.setPref(id, k, v),
    sonido: (n, ...r) => { if (n === 'error') goli.fallo(); return son.play(n, ...r); }, vibrar: son.vibrar,
    pensando: goli.pensando,   // la CPU piensa: Goli «Pensando…» (api.pensando() al programar su turno)
    confirmar: txt => confirmar(txt),
    aviso, modal, pedirTexto,
    ventana: (titulo, cuerpo, pie, alCerrar) => hojaStd(titulo, cuerpo, pie, alCerrar),   // ventana estándar centrada con pie de botones (devuelve cerrar)
    compartir: texto => compartir(texto),
    titulo: t => { nombreVista = t; },
    // El menú de cada juego lleva al final «Compartir resultado» (texto del resumen de la partida guardada).
    menu(items) {
      menuItems = (items || []).slice();
      if (menuItems.length) menuItems.push({ texto: '📤 Compartir resultado', accion: () => {
        const r = store.getResumen(id);
        compartir(`${j.icono} ${j.nombre}${r && r.resumen ? ': ' + r.resumen + (r.fin ? '' : ' (en juego)') : ''} · JugamiGO`);
      } });
    },
    // Reto del día: el mismo tablero para todo el mundo (generado con semilla fecha + juego)
    reto: {
      fecha: () => hoy(),
      texto: f => fechaLarga(f || hoy()),
      generar: (fn, f = hoy()) => conSemilla(`${f}:${id}`, fn),
      generarAsync: (fn, f = hoy()) => conSemillaAsync(`${f}:${id}`, fn),
      hecho: (f = hoy()) => logros.retoHecho(f, id),
      completar(f = hoy()) {
        if (logros.retoHecho(f, id)) return false;
        logros.marcarReto(f, id); revisarLogros(); return true;
      },
    },
    // Tabla local de los 10 mejores (juegos arcade). menos=true: gana el valor más bajo (tiempos).
    podio: {
      lista: v => { const P = store.leer('podio:' + id, {}) || {}; return Array.isArray(P[v]) ? P[v] : []; },
      entra(v, valor, menos = false) { const l = this.lista(v); return valor > 0 && (l.length < 10 || (menos ? valor < l[l.length - 1].p : valor > l[l.length - 1].p)); },
      async anotar(v, valor, menos = false) {
        if (!this.entra(v, valor, menos)) return -1;
        const n = await pedirTexto('🏆 ¡Entras en el podio!', { valor: aj.pref('_', 'nombre', ''), nota: 'Escribe tu nombre para la tabla de los 10 mejores.', placeholder: 'Tu nombre' });
        const nombre = (n == null ? '' : n).trim().slice(0, 14) || 'Anónimo';
        if (n != null && n.trim()) aj.setPref('_', 'nombre', nombre);
        const P = store.leer('podio:' + id, {}) || {}, l = Array.isArray(P[v]) ? P[v] : [], f = Date.now();
        l.push({ n: nombre, p: valor, f }); l.sort((a, b) => (menos ? a.p - b.p : b.p - a.p) || a.f - b.f);
        P[v] = l.slice(0, 10); store.escribir('podio:' + id, P);
        return P[v].findIndex(x => x.f === f);
      },
      html(v, { formato = x => x.toLocaleString('es-ES'), marcar = -1 } = {}) {
        const l = this.lista(v); if (!l.length) return '<p class="note">Todavía no hay puntuaciones.</p>';
        return `<ol class="podio">${l.map((x, k) => `<li class="${k === marcar ? 'yo' : ''}"><span>${['oro', 'plata', 'bronce'][k] ? `<img class="pd-m" src="img/podio/${['oro', 'plata', 'bronce'][k]}.webp" alt="${k + 1}.º" width="22" height="26">` : k + 1 + '.'}</span><b>${esc(x.n)}</b><i>${formato(x.p)}</i><small>${new Date(x.f).toLocaleDateString('es-ES')}</small></li>`).join('')}</ol>`;
      },
    },
    aspecto(defs, alCambiar) {
      // `elec` = lo elegido y guardado (puede ser «azar»); `vals` = lo que se aplica de verdad (data-<clave> y asp.valores).
      defs = defs.filter(g => g.clave !== 'vista');   // la vista 3D ya no existe: todos los juegos se ven en 2D
      defs = defs.filter(g => !/tex$/.test(g.clave));   // Las Texturas ya no forman parte de la Apariencia (los Personajes sí: son imágenes)
      defs = filtrarTapetes(defs, id);                                                  // cada juego solo ofrece los tapetes de su estilo (+ «Clásicos»)
      defs = defs.filter(g => g.opciones.some(o => !o.azar && !o.nada) || !g.opciones.some(o => o.azar));   // sin imágenes que sortear, el grupo se oculta
      // Grupos propios «Forma de las fichas» (enEstilos) se integran en el desplegable «Estilos de Fichas» si el juego lo tiene.
      // `junto: clave` = este grupo se une, como subgrupo, al desplegable de otro grupo (p. ej. los edificios 2D y 3D de Magnate).
      defs.filter(g => g.junto).forEach(g => { const d = defs.find(x => x.clave === g.junto); if (d) { d.sub = d.sub || [d]; if (!d.sub.includes(g)) d.sub.push(g); g.oculto = true; } });
      // «Tapete y Tablero»: el tapete (imagen de fondo) y el color del tablero (grupos marcados con `tt`) comparten un único desplegable.
      ocultarClasicas(defs, id);                                                         // opciones clásicas (fichas, dados, mazos…): ya no se muestran y quedan en su valor por defecto
      const tts = defs.filter(g => g.tt).sort((x, y) => (/tapete|mesa/.test(y.clave) ? 1 : 0) - (/tapete|mesa/.test(x.clave) ? 1 : 0));
      if (tts.length > 1) { tts.forEach(g => { if (!g.etiqueta) g.etiqueta = /tapete|mesa/.test(g.clave) ? 'Tapete' : 'Tablero'; }); tts[0].sub = tts; tts[0].titulo = tts[0].ttTitulo || 'Tapete y Tablero'; tts[0].icono = '🖼️'; tts.slice(1).forEach(g => { g.oculto = true; }); }
      const est = defs.find(g => g.sub && g.estilos);
      if (est) defs.filter(g => g.enEstilos && !est.sub.includes(g)).forEach(g => { est.sub.splice(Math.min(1, est.sub.length), 0, g); g.oculto = true; });
      const gd = aj.pref(id, 'aspecto', {}) || {}, elec = {}, vals = {};
      const resolver = nuevo => defs.forEach(g => {
        if (elec[g.clave] !== 'azar') { vals[g.clave] = elec[g.clave]; return; }
        const usados = new Set((g.excluye || []).map(k => (elec[k] === 'azar' ? vals[k] : elec[k])).filter(Boolean));   // colores ya en el otro bando: el aleatorio no los repite
        if (!nuevo && vals[g.clave] && !usados.has(vals[g.clave])) return;
        const az = g.opciones.find(o => o.azar), l0 = g.opciones.filter(o => !o.azar && !o.nada && !o.clasico && (!az || !az.solo || az.solo.includes(o.id))), l = l0.filter(o => !usados.has(o.id)), c0 = l.length ? l : l0, c = c0.length > 1 ? c0.filter(o => o.id !== vals[g.clave]) : c0;   // distinta de la anterior
        vals[g.clave] = c[Math.random() * c.length | 0].id;
      });
      // Grupo con `sel` («Fondo de Tablero»): la imagen elegida va a --tapete-url y una regla de <style> la pone detrás del tablero del juego.
      const gFs = defs.filter(g => g.sel !== undefined), gF = gFs[0];
      let stF = document.getElementById('jr-tapete-sel'); if (!stF) { stF = document.createElement('style'); stF.id = 'jr-tapete-sel'; document.head.append(stF); }
      stF.textContent = gFs.filter(g => g.sel).map((g, k, arr) => { const despues = gFs.slice(gFs.indexOf(g) + 1).map(x => `:not([data-${x.clave}^="t-"])`).join(''); return `.juego[data-${g.clave}^="t-"]${despues}${g.sel === 'raiz' ? '' : ' ' + g.sel}{background:var(--tapete-url) center/cover no-repeat!important;padding:6px;box-sizing:border-box;border-radius:14px}`; }).join('\n');
      const poner = () => {
        defs.forEach(g => { root.dataset[g.clave] = vals[g.clave]; }); precargarSeleccion(vals);
        let t = null; for (const g of gFs) { const x = buscarFondo(vals[g.clave]); if (x) t = x; }       // «Fondo de Pantalla» (último grupo) pasa por delante del «Tapete»
        if (t) root.style.setProperty('--tapete-url', `url("${urlTapete(t)}")`); else root.style.removeProperty('--tapete-url');
      };
      defs.forEach(g => { elec[g.clave] = !g.fijo && g.opciones.some(o => o.id === gd[g.clave]) ? gd[g.clave] : g.def; });
      // Grupos con `defModo` (Tablero día/noche): las opciones de día solo valen en modo Claro y las de noche en modo Nocturno. Se recuerda la elegida en cada modo.
      const modo = () => (modoOscuro() ? 'oscuro' : 'claro'), porModo = defs.filter(g => g.defModo);
      const aplicarModo = () => porModo.forEach(g => {
        const m = modo(), k = g.clave + '@' + m, ok = x => { const o = g.opciones.find(q => q.id === x); return !!o && (!o.modo || o.modo === m); };
        const v = ok(elec[k]) ? elec[k] : ok(gd[k]) ? gd[k] : ok(elec[g.clave]) ? elec[g.clave] : g.defModo[m]; elec[g.clave] = v; elec[k] = v;
      });
      aplicarModo();
      resolver(true); poner();
      const guardar = () => aj.setPref(id, 'aspecto', { ...elec });
      quitarVista();
      if (porModo.length) {
        const cambio = () => { aplicarModo(); porModo.forEach(g => { delete vals[g.clave]; }); resolver(false); poner(); guardar(); if (alCambiar) alCambiar({ ...vals }); };
        const mo = new MutationObserver(cambio), mq = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); if (mq && mq.addEventListener) mq.addEventListener('change', cambio);
        desModo = () => { mo.disconnect(); if (mq && mq.removeEventListener) mq.removeEventListener('change', cambio); };
      }
      // 🎨 Apariencia (igual en todos los juegos): una ventana con una sección desplegable por grupo (se abre una a la vez).
      // Cada sección muestra sus opciones como botones, muestras de color, iconos o miniaturas de imagen, según el grupo.
      const abrir = (alCerrarV) => {
        const boton = (g, o) => { const b = botonBase(g, o); if (o.modo && o.modo !== modo()) { b.disabled = true; b.classList.add('dis'); b.title = o.nombre + (o.modo === 'claro' ? ' (solo en modo Claro)' : ' (solo en modo Nocturno)'); } return b; };
        const botonBase = (g, o) => el('button', { type: 'button', class: 'btn ap-o' + (o.emoji ? ' ap-e' : '') + (elec[g.clave] === o.id ? ' on' : ''), 'data-g': g.clave, 'data-o': o.id, ...(o.emoji || g.soloColor ? { title: o.nombre, 'aria-label': o.nombre } : {}) },
          ...(o.emoji ? [o.emoji] : [...(o.sw || []).map(c => el('i', { class: 'sw', style: `background:${c}` })), ...(g.soloColor ? [] : [o.nombre])]));
        const actual = g => g.opciones.find(x => x.id === elec[g.clave]) || g.opciones[0];
        const resumenSec = new Map();
        const pintarResumen = g => {
          const o = actual(g), r = resumenSec.get(g.clave); if (!r) return;
          if (g.sub) { r.replaceChildren(el('span', { class: 'ap-li' }, g.icono || '🎨'), el('b', {}, g.titulo), el('small', {}, g.sub.map(sg => { const x = actual(sg); return (x.emoji ? x.nombre.replace(x.emoji, '').trim() : x.nombre) || x.nombre; }).join(' · '))); return; }
          if (g.multi) { r.replaceChildren(el('span', { class: 'ap-li' }, g.icono || '🎨'), el('b', {}, g.titulo), el('small', { class: 'ap-mres' }, ...g.multi.map(sg => { const x = sg.opciones.find(q => q.id === elec[sg.clave]); return x && x.sw ? el('i', { class: 'sw', style: `background:${x.sw[0]}` }) : el('i', { class: 'sw orig' }, '↩'); }))); return; }
          const ico = g.icono ? el('span', { class: 'ap-li' }, g.icono) : o.emoji ? el('span', { class: 'ap-li' }, o.emoji) : o.sw ? el('span', { class: 'ap-lsw' }, ...o.sw.map(c => el('i', { class: 'sw', style: `background:${c}` }))) : el('span', { class: 'ap-li' }, '🎨');
          r.replaceChildren(ico, el('b', {}, g.rotulo ? g.rotulo(o) : g.titulo), el('small', {}, g.soloColor && o.sw ? '' : o.emoji ? o.nombre.replace(o.emoji, '').trim() || o.nombre : o.nombre));
        };
        const elegir = (g, idO) => { elec[g.clave] = idO; if (g.defModo) elec[g.clave + '@' + modo()] = idO; delete vals[g.clave]; resolver(false); poner(); guardar(); pintarResumen(g); Promise.resolve(alCambiar && alCambiar({ ...vals })).then(r => { if (r && r.volver) { Object.assign(elec, r.volver); defs.forEach(x => { if (x.clave in r.volver) delete vals[x.clave]; }); resolver(false); poner(); guardar(); pintarResumen(g); } }); };
        // Sección única de color para varios bandos: leyenda (quién es cada color) + una sola paleta; un color elegido por un bando no puede repetirse en otro.
        const cuerpoMulti = g => {
          const slots = g.multi; let act = 0; const cont = el('div', { class: 'ap-multi' });
          const pintar = () => {
            const usados = new Set(slots.map(x => elec[x.clave]).filter(x => x !== 'original')), sg = slots[act];
            cont.replaceChildren(
              el('div', { class: 'ap-ley', role: 'group', 'aria-label': 'Leyenda de colores' }, ...slots.map((x, i) => { const q = x.opciones.find(z => z.id === elec[x.clave]);
                return el('button', { type: 'button', class: 'ap-slot' + (i === act ? ' on' : ''), 'data-s': i }, q && q.sw ? el('i', { class: 'sw', style: `background:${q.sw[0]}` }) : el('i', { class: 'sw orig' }, '↩'), el('span', {}, g.leyenda[i])); })),
              el('small', { class: 'ap-sec' }, `Elige el color de: ${g.leyenda[act]}`),
              el('div', { class: 'seg' }, ...sg.opciones.map(o => { const b = boton(sg, o); if (o.id !== 'original' && usados.has(o.id) && elec[sg.clave] !== o.id) { b.classList.add('dis'); b.disabled = true; b.title = o.nombre + ' (ya en uso)'; } return b; })));
          };
          cont.addEventListener('click', e => {
            const sl = e.target.closest('.ap-slot'); if (sl) { act = +sl.dataset.s; pintar(); return; }
            const b = e.target.closest('.ap-o'); if (!b || b.disabled) return;
            elegir(slots[act], b.dataset.o); pintarResumen(g); if (act < slots.length - 1) act++; pintar();
          });
          pintar(); return cont;
        };
        // Varios grupos en un solo desplegable («Estilos de Fichas», «Estilos de Dados»): cada subgrupo con su rótulo.
        const cuerpoSub = g => {
          const cont = el('div', { class: 'ap-sub' });
          for (const sg of g.sub) {
            const cu = cuerpoDe(Object.assign(Object.create(sg), { sub: null })); cu.classList.add('ap-cuerpo');
            cu.addEventListener('click', e => {
              const b = e.target.closest('.ap-o, .ap-ficha'); if (!b || b.dataset.o == null) return;
              elegir(sg, b.dataset.o); cu.querySelectorAll('.ap-o,.ap-ficha').forEach(x => x.classList.toggle('on', x.dataset.o === elec[sg.clave])); pintarResumen(g);
            });
            cont.append(el('small', { class: 'ap-sec' }, sg.etiqueta || sg.titulo), cu);
          }
          return cont;
        };
        const cuerpoDe = g => {
          if (g.multi) return cuerpoMulti(g);
          if (g.sub) return cuerpoSub(g);
          if (g.desplegable) {
            // Desplegable propio (no el selector nativo del móvil): cada opción lleva su miniatura de color (o.sw) junto al nombre
            const mini = o => (o.sw || []).map(c => el('i', { class: 'sw', style: `background:${c}` }));
            const actual = () => g.opciones.find(o => o.id === elec[g.clave]) || g.opciones[0];
            const btn = el('button', { type: 'button', class: 'ap-dd-btn', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-label': g.titulo });
            // `cuadricula: N` = las opciones se ofrecen en una cuadrícula de N columnas (solo el color, con el nombre como ayuda): diseño compacto para listas de colores
            const lista = el('div', { class: 'ap-dd-lista' + (g.cuadricula ? ' ap-dd-grid' : ''), role: 'listbox', 'aria-label': g.titulo, ...(g.cuadricula ? { style: `grid-template-columns:repeat(${g.cuadricula},minmax(0,1fr))` } : {}) }, ...g.opciones.map(o => el('button', { type: 'button', class: 'ap-dd-o', role: 'option', 'data-id': o.id, ...(g.cuadricula ? { title: o.nombre, 'aria-label': o.nombre } : {}) }, ...mini(o), ...(g.cuadricula ? [] : [el('span', { class: 'ap-dd-n' }, o.nombre)]), el('em', { class: 'ap-dd-ok', 'aria-hidden': 'true' }, '✓'))));
            lista.hidden = true;
            const pinta = () => {
              const o = actual(); btn.replaceChildren(...mini(o), el('span', { class: 'ap-dd-n' }, o.nombre), el('em', { class: 'ap-dd-fl', 'aria-hidden': 'true' }, '▾'));
              [...lista.children].forEach(x => { const on = x.dataset.id === o.id; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
            };
            // `excluye: [claves]` = un color ya elegido en otro bando de este mismo juego no se puede repetir aquí
            const marcaUsados = () => { const otros = new Set((g.excluye || []).map(k => elec[k]).filter(v => v && v !== 'auto' && v !== 'azar')); [...lista.children].forEach(x => { const o = g.opciones.find(q => q.id === x.dataset.id), uso = !!o && otros.has(o.id) && o.id !== elec[g.clave]; x.disabled = uso; x.classList.toggle('dis', uso); if (o) x.title = o.nombre + (uso ? ' (ya en uso)' : ''); }); };
            const abre = v => { if (v) marcaUsados(); lista.hidden = !v; btn.setAttribute('aria-expanded', String(v)); btn.classList.toggle('open', v); if (v) { const on = lista.querySelector('.on'); if (on) lista.scrollTop = Math.max(0, on.offsetTop - 60); } };
            btn.addEventListener('click', () => abre(lista.hidden));
            lista.addEventListener('click', e => { const x = e.target.closest('.ap-dd-o'); if (!x) return; elegir(g, x.dataset.id); pinta(); abre(false); btn.focus(); });
            const caja = el('div', { class: 'ap-dd' }, btn, lista);
            caja.addEventListener('keydown', e => { if (e.key === 'Escape' && !lista.hidden) { e.stopPropagation(); abre(false); btn.focus(); } });
            pinta(); return caja;
          }
          const imgs = g.opciones.some(o => o.img) && g.forma;
          if (imgs) {
            const rej0 = lista => el('div', { class: 'ap-rej ap-' + g.forma }, ...lista.map(o => el('button', { type: 'button', class: 'ap-ficha' + (elec[g.clave] === o.id ? ' on' : '') + (o.modo && o.modo !== modo() ? ' dis' : ''), 'data-o': o.id, title: o.nombre + (o.modo && o.modo !== modo() ? (o.modo === 'claro' ? ' (solo en modo Claro)' : ' (solo en modo Nocturno)') : ''), ...(o.modo && o.modo !== modo() ? { disabled: '' } : {}) },
              o.img ? el('img', { src: o.img, alt: '', loading: 'lazy' }) : el('span', { class: 'ap-azar' }, o.icono || (o.nada ? '🚫' : '🎲')), el('small', {}, o.nombre))));
            // Con secciones (o.sec) la rejilla lleva un título por sección (Personajes: Gente, Oficios, Fantasía…)
            const rej = lista => { if (!lista.some(o => o.sec)) return rej0(lista); const cs = el('div', { class: 'ap-secs' }); let sec = null, tr = [];
              const vuelca = () => { if (tr.length) cs.append(...(sec ? [el('small', { class: 'ap-sec' }, sec)] : []), rej0(tr)); tr = []; };
              for (const o of lista) { if (o.sec !== sec) { vuelca(); sec = o.sec; } tr.push(o); } vuelca(); return cs; };
            const cl = g.opciones.filter(o => o.clasico), pr = g.opciones.filter(o => !o.clasico);
            if (!cl.length) return rej(g.opciones);
            // «Clásicos»: desplegable al final de la lista (se abre solo si el tapete elegido es uno de ellos)
            const det = el('details', { class: 'ap-clasicos' }, el('summary', {}, `Clásicos (${cl.length})`), rej(cl)); det.open = cl.some(o => o.id === elec[g.clave]);
            return el('div', { class: 'ap-conclasicos' }, rej(pr), det);
          }
          const out = []; let sec = null;
          for (const o of g.opciones) { if (o.sec && o.sec !== sec) { sec = o.sec; out.push(el('small', { class: 'ap-sec' }, sec)); } out.push(boton(g, o)); }
          return el('div', { class: g.opciones.some(o => o.emoji) ? 'ap-emojis' : 'seg' }, out);
        };
        const detOculto = [];
        const secciones = defs.filter(g => !g.oculto).map(g => {
          const det = el('details', { class: 'ap-det' }), sum = el('summary', { class: 'ap-link' }); resumenSec.set(g.clave, sum); pintarResumen(g);
          const cuerpo = cuerpoDe(g); cuerpo.classList.add('ap-cuerpo');
          if (!g.multi && !g.sub) cuerpo.addEventListener('click', e => {
            const b = e.target.closest('.ap-o, .ap-ficha'); if (!b) return;
            const idO = b.dataset.o; if (idO == null) return;
            elegir(g, idO); cuerpo.querySelectorAll('.ap-o,.ap-ficha').forEach(x => x.classList.toggle('on', x.dataset.o === elec[g.clave])); ajustarOcultas();
          });
          if (g.ocultarSi) detOculto.push([g, det]);
          det.append(sum, cuerpo);
          det.addEventListener('toggle', () => { if (det.open) secciones_.forEach(d => { if (d !== det) d.open = false; }); });
          return det;
        });
        // `ocultarSi: { clave, empieza }`: la sección se oculta mientras el valor de ese otro grupo empiece así (p. ej. «Tablero» no se usa con un Tapete de imagen)
        const ajustarOcultas = () => detOculto.forEach(([g, d]) => { const v = String(vals[g.ocultarSi.clave] || ''); d.hidden = g.ocultarSi.distinto != null ? v !== g.ocultarSi.distinto : v.startsWith(g.ocultarSi.empieza); if (d.hidden) d.open = false; });   // `distinto`: se oculta si el valor NO es ese
        ajustarOcultas();
        const secciones_ = secciones; if (secciones.length === 1) secciones[0].open = true;
        const wrap = el('div', { class: 'ap-acordeon' }, ...secciones);
        let cerrar;
        const rest = el('button', { class: 'btn', onclick: () => { defs.forEach(g => { if (g.defModo) { delete elec[g.clave + '@claro']; delete elec[g.clave + '@oscuro']; const dm = g.defModo[modoOscuro() ? 'oscuro' : 'claro']; elec[g.clave] = dm; elec[g.clave + '@' + (modoOscuro() ? 'oscuro' : 'claro')] = dm; } else elec[g.clave] = g.def; delete vals[g.clave]; }); resolver(true); poner(); guardar(); if (alCambiar) alCambiar({ ...vals }); cerrar(); } }, 'Restablecer');
        const ok = el('button', { class: 'btn on', onclick: () => cerrar() }, 'Listo');
        cerrar = hojaStd('🎨 Apariencia', [wrap], [rest, ok], typeof alCerrarV === 'function' ? alCerrarV : null, nombreVista);
      };
      abrirAsp = abrir;
      return { valores: vals, abrir, sortear() { resolver(true); poner(); }, elegida: c => elec[c], elegir(c, v) { elec[c] = v; delete vals[c]; resolver(false); poner(); guardar(); } };   // sortear(): nueva baraja/dorso al azar (partida nueva)
    },
    css(url) {
      const href = String(url);
      if ([...document.querySelectorAll('link[data-juego]')].some(l => l.href === href)) return Promise.resolve();
      // Las hojas de /css/ (cartas.css) son compartidas; las de cada juego solo se activan mientras ese juego está abierto.
      const comun = new URL(href).pathname.includes('/css/');
      return new Promise(res => { const l = el('link', { rel: 'stylesheet', href, 'data-juego': comun ? '*' : id }); l.onload = l.onerror = () => res(); document.head.append(l); });
    },
  };
  return apiRef;
}

/* ---------- rutas ---------- */
function ruta() {
  const rutaHash = location.hash.replace(/^#\/?/, '').split('?')[0];
  const [a, b] = rutaHash.split('/');
  if (a === 'juego' && JUEGOS.some(j => j.id === b)) return { v: 'juego', id: b, cat: JUEGOS.find(j => j.id === b).categoria };
  if (a === 'cat' && (b === 'favoritos' || Object.keys(CATEGORIAS).includes(b))) return { v: 'inicio', cat: b };
  return { v: VISTAS_USUARIO.includes(a) ? a : 'inicio', cat: null };
}
let desModo = null;
const quitarVista = () => { if (desModo) { desModo(); desModo = null; } };
async function cerrarJuego() {
  quitarVista();
  if (!actual) return;
  const a = actual; actual = null;
  try { await a.mod.unmount?.(); } catch (e) { console.error(e); }
  menuItems = [];
}
async function render() {
  const t = ++token;
  await cerrarJuego();
  const r = ruta();
  // Dentro de un juego queda marcada la pestaña de su categoría
  nav.innerHTML = RUTAS.map(([k, ic, tx, h]) => {
    const activa = k === 'cat-' + (r.cat || '') ? (r.v === 'inicio' || r.v === 'juego') : k === r.v;
    return `<a href="${h}" class="${activa ? 'on' : ''}" ${activa ? 'aria-current="page"' : ''}><span class="${/^(img|ico):/.test(ic) ? 'im' : ''}" aria-hidden="true">${ic.startsWith('img:') ? `<img src="img/marca/${ic.slice(4)}.webp" alt="" width="30" height="30">` : ic.startsWith('ico:') ? icoF(ic.split(':')[1], ic.split(':')[2], 30, 'nv') : ic}</span><b>${tx}</b></a>`;
  }).join('') + (() => { const on = VISTAS_USUARIO.includes(r.v), u = usuarioActual(); return `<a href="#/usuario" class="usr ${on ? 'on' : ''}" ${on ? 'aria-current="page"' : ''}><span class="av" aria-hidden="true">${u ? esc(u.alias.slice(0, 2).toUpperCase()) : '👤'}</span><b>${u ? 'Usuario' : 'Entrar'}</b></a>`; })();
  app.innerHTML = '';
  const enFav = r.v === 'inicio' && r.cat === 'favoritos';
  document.body.dataset.hcat = r.v === 'inicio' && r.cat && CATEGORIAS[r.cat] ? r.cat : '';   // la cabecera de cada categoría lleva su banner
  document.body.classList.toggle('fijo', r.v === 'inicio' && !enFav);          // inicio y categorías: pantalla fija (en las categorías solo se desplazan las fichas)
  document.body.classList.toggle('fondo', VISTAS_USUARIO.includes(r.v) || enFav);
  document.body.classList.toggle('jfondo', r.v === 'juego');                 // páginas de juego: mismo fondo y scroll interno
  { const tp = document.querySelector('.top'); if (tp) document.documentElement.style.setProperty('--htop', tp.offsetHeight + 'px'); }   // mismo fondo que las categorías          // inicio y categorías: pantalla fija, sin desplazamiento
  if (r.v === 'juego') return abrirJuego(r.id, t);
  if (r.v === 'inicio') { if (enFav) vFavoritos(); else { vInicio(r.cat); if (r.cat) colorearFichas(); } } else ({ stats: vStats, ajustes: vAjustes, usuario: vUsuario })[r.v]();
  window.scrollTo(0, 0); app.scrollTop = 0;
}
async function abrirJuego(id, t) {
  const j = JUEGOS.find(x => x.id === id);
  nombreVista = j.nombre; cabTxt(j.nombre, '#/cat/' + j.categoria);
  app.innerHTML = '<p class="note">Cargando…</p>';
  let mod;
  await cargarBarajas();                       // índice de barajas/dorsos de imagen (no falla: sin él solo salen las cartas dibujadas)
  try { mod = await j.cargar(); } catch (e) { console.error(e); if (t === token) app.innerHTML = '<div class="vacio"><img class="goli" src="img/goli/confundido.webp" alt="" width="110" height="150"><p class="msg err">No se pudo cargar el juego. Comprueba la conexión y recarga.</p></div>'; return; }
  if (t !== token) return;
  // Desactiva las hojas de estilo de otros juegos abiertos antes (evita choques de nombres de clase) y reactiva las de este.
  document.querySelectorAll('link[data-juego]').forEach(l => { l.disabled = !(l.dataset.juego === '*' || l.dataset.juego === id); });
  const root = el('div', { class: 'juego juego-' + id });
  app.innerHTML = ''; app.append(root);
  goli.reiniciar(); goli.vigilarPistas();
  const api = crearApi(j, store.getJuego(id), mod, root);
  actual = { j, mod, api };
  window.scrollTo(0, 0);                                    // arriba al entrar (antes de montar: un montaje lento no debe devolver al jugador arriba cuando ya ha bajado)
  try { await mod.mount(root, api); activarSolape(root); activarTarjetas(root); } catch (e) { console.error(e); root.innerHTML = '<p class="msg err">Error al abrir el juego.</p>'; return; }
  ajustarBarra(root);
  api.vigilarInicio(); api.arranque();
}
/* Barra inferior común pegada al final de la pantalla: si el contenido de la partida es más corto que la pantalla, el hueco sobrante
   se reparte encima de la barra (no debajo). Si el contenido es más alto que la pantalla, la barra queda al final del contenido (se desplaza). */
function ajustarBarra(root) {
  const main = root.parentElement; if (!main || typeof ResizeObserver === 'undefined') return;
  const ajusta = () => {
    const bar = root.querySelector('.barra-gen'); if (!bar || !root.isConnected) return;
    if (bar.dataset.base === undefined) bar.dataset.base = String(parseFloat(getComputedStyle(bar).marginTop) || 0);
    const cs = getComputedStyle(main), extra = parseFloat(bar.dataset.extra || '0'), mb = parseFloat(getComputedStyle(bar).marginBottom) || 0;
    const libre = main.getBoundingClientRect().bottom - parseFloat(cs.paddingBottom) - (bar.getBoundingClientRect().bottom + mb) + extra - main.clientTop;
    const nuevo = Math.max(0, Math.round(libre));
    if (String(nuevo) === bar.dataset.extra) return;
    bar.dataset.extra = String(nuevo);
    // Un elemento con data-reparto (p. ej. el historial de Partxís) queda centrado en el hueco: la mitad del sobrante va encima de él y la otra mitad entre él y la barra
    const rep = root.querySelector('[data-reparto]');
    if (rep && rep.dataset.base === undefined) rep.dataset.base = String(parseFloat(getComputedStyle(rep).marginTop) || 0);
    const mitad = rep ? Math.floor(nuevo / 2) : 0;
    if (rep) rep.style.marginTop = mitad ? (parseFloat(rep.dataset.base) + mitad) + 'px' : '';
    bar.style.marginTop = nuevo ? (parseFloat(bar.dataset.base) + nuevo - mitad) + 'px' : '';
  };
  const ro = new ResizeObserver(() => requestAnimationFrame(ajusta));
  ro.observe(root); ro.observe(main);
  new MutationObserver(() => requestAnimationFrame(ajusta)).observe(root, { childList: true, subtree: true });
  ajusta();
}
window.addEventListener('hashchange', render);
/* Deslizar a izquierda/derecha cambia de pantalla en el orden del menú superior (Lógica → … → Ajustes).
   Dentro de un juego está desactivado. */
(() => {
  let t0 = null;
  const desplazable = n => { for (; n && n !== document.body; n = n.parentElement) { const o = getComputedStyle(n).overflowX; if ((o === 'auto' || o === 'scroll') && n.scrollWidth > n.clientWidth + 2) return true; } return false; };
  document.addEventListener('touchstart', e => {
    t0 = null; if (e.touches.length !== 1 || document.querySelector('.hoja,.modal,.htmodal,.flotante')) return;
    const r = ruta(), tg = e.target; if (!(tg instanceof Element)) return;
    if (r.v === 'juego') return;            // dentro de un juego nunca se cambia de categoría deslizando (solo en las pantallas de categorías)
    if (desplazable(tg)) return;
    t0 = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), r };
  }, { passive: true });
  document.addEventListener('touchend', e => {
    const g = t0; t0 = null; if (!g || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - g.x, dy = e.changedTouches[0].clientY - g.y;
    if (Date.now() - g.t > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    const id = g.r.v === 'juego' ? 'cat-' + g.r.cat : g.r.v === 'inicio' ? (g.r.cat ? 'cat-' + g.r.cat : null) : g.r.v;
    const i = RUTAS.findIndex(x => x[0] === id); if (i < 0) return;
    const n = RUTAS[i + (dx < 0 ? 1 : -1)]; if (n) location.hash = n[3];
  }, { passive: true });
})();
app.addEventListener('keydown', e => { const fv = e.target.closest && e.target.closest('[data-fav],[data-favg]'); if (fv && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); if (fv.dataset.favg) alternarFavGrupo(fv.dataset.favg); else alternarFav(fv.dataset.fav, fv); } });
app.addEventListener('click', e => { const fv = e.target.closest('[data-fav],[data-favg]'); if (fv) { e.preventDefault(); e.stopPropagation(); if (fv.dataset.favg) alternarFavGrupo(fv.dataset.favg); else alternarFav(fv.dataset.fav, fv); return; } const b = e.target.closest('[data-grupo]'); if (b) elegirJuego(b.dataset.grupo); const g = e.target.closest('[data-gen]'); if (g && actual) actual.api.gen(g.dataset.gen); });

/* ---------- inicio ---------- */
function enCursoDe(j) { const e = store.getResumen(j.id); return e && !e.fin && e.resumen ? e : null; }
function ficha(j) {
  const e = store.getResumen(j.id);
  const curso = e && !e.fin && e.resumen;
  const sub = curso ? 'Continuar · ' + esc(e.resumen) : e && e.fin && e.resumen ? esc(e.resumen) : esc(j.descripcion);
  return `<a class="ficha ${curso ? 'curso' : ''}" href="#/juego/${j.id}" style="--c:${j.color}"><span class="ico" aria-hidden="true">${emblema(j.id)}</span><b>${esc(j.nombre)}</b><small>${sub}</small>${estrella(j.id)}</a>`;
}
// Favoritos: se guardan en los ajustes (y van en la copia de seguridad)
const favs = () => (aj.ajustes().fav || []).filter(id => JUEGOS.some(j => j.id === id));
const esFav = id => favs().includes(id);
const favGrupo = gid => { const g = GRUPOS.find(x => x.id === gid); return g ? g.juegos.filter(id => JUEGOS.some(j => j.id === id)) : []; };
const grupoFav = gid => { const l = favGrupo(gid); return l.length > 0 && l.every(esFav); };
const estrellaG = gid => { const f = grupoFav(gid); return `<span class="fav ${f ? 'on' : ''}" data-favg="${gid}" role="button" tabindex="0" aria-pressed="${f}" aria-label="${f ? 'Quitar los juegos de la ficha de favoritos' : 'Añadir los juegos de la ficha a favoritos'}">${f ? '★' : '☆'}</span>`; };
function pintarFavs() {
  document.querySelectorAll('[data-fav]').forEach(n => { const f = esFav(n.dataset.fav); n.classList.toggle('on', f); n.textContent = f ? '★' : '☆'; n.setAttribute('aria-pressed', String(f)); n.setAttribute('aria-label', f ? 'Quitar de favoritos' : 'Añadir a favoritos'); });
  document.querySelectorAll('[data-favg]').forEach(n => { const f = grupoFav(n.dataset.favg); n.classList.toggle('on', f); n.textContent = f ? '★' : '☆'; n.setAttribute('aria-pressed', String(f)); n.setAttribute('aria-label', f ? 'Quitar los juegos de la ficha de favoritos' : 'Añadir los juegos de la ficha a favoritos'); });
  const nf = favs().length, c = document.getElementById('accFavN'); if (c) c.textContent = nf ? `${nf} juego${nf === 1 ? '' : 's'}` : 'Ninguno aún';
}
function alternarFavGrupo(gid) {
  const ids = favGrupo(gid), g = GRUPOS.find(x => x.id === gid); if (!g || !ids.length) return;
  const todos = ids.every(esFav), l = favs(), nueva = todos ? l.filter(x => !ids.includes(x)) : [...l, ...ids.filter(x => !l.includes(x))];
  aj.set('fav', nueva); pintarFavs();
  const nombres = ids.map(id => JUEGOS.find(j => j.id === id).nombre).join(' y ');
  aviso(todos ? `☆ ${nombres}: ya no son favoritos` : `★ ${nombres} añadidos a favoritos`, 1800);
  if (ruta().cat === 'favoritos' && todos) vFavoritos();
}
const estrella = id => { const f = esFav(id); return `<span class="fav ${f ? 'on' : ''}" data-fav="${id}" role="button" tabindex="0" aria-pressed="${f}" aria-label="${f ? 'Quitar de favoritos' : 'Añadir a favoritos'}">${f ? '★' : '☆'}</span>`; };
function alternarFav(id, nodo) {
  const j = JUEGOS.find(x => x.id === id); if (!j) return;
  const l = favs(), ya = l.includes(id), nueva = ya ? l.filter(x => x !== id) : [...l, id];
  aj.set('fav', nueva); 
  pintarFavs();
  aviso(ya ? `☆ ${j.nombre} ya no es favorito` : `★ ${j.nombre} añadido a favoritos`, 1600);
  if (ruta().cat === 'favoritos' && ya) vFavoritos();
}
function vFavoritos() {
  nombreVista = 'Favoritos'; cabTxt('JugamiGO');
  const js = favs().map(id => JUEGOS.find(j => j.id === id));
  app.innerHTML = `<section class="panel"><h3>${imgIc('favorito')} Mis favoritos</h3>${js.length ? '<p class="note">Tus juegos preferidos, a un toque. Pulsa la ★ de un juego para quitarlo.</p>' : '<div class="vacio"><img src="img/marca/vacio-partidas.webp" alt="" width="190" height="200"><p class="note">Aún no tienes favoritos. Toca la ☆ de cualquier juego (o de un resultado de la búsqueda) para guardarlo aquí.</p></div>'}</section>`
    + (js.length ? `<div class="rejilla fav-rej">${js.map(ficha).join('')}</div>` : '') + `<div class="bar" style="margin-top:14px"><a class="btn on" href="#/">‹ Volver al inicio</a></div>`;
  colorearFichas();
}
// Atajos del inicio: continuar la última partida, reto del día y juego al azar
function ultimoEnCurso() { let b = null, bt = 0; for (const j of JUEGOS) { const e = store.getResumen(j.id); if (e && !e.fin && e.resumen && (e.t || 0) >= bt) { b = j; bt = e.t || 0; } } return b; }
function retoDeHoy() {
  const lista = JUEGOS.filter(j => /reto del d[ií]a/i.test(j.descripcion)); if (!lista.length) return null;
  const f = hoy(); let h = 0; for (const c of f) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const j = lista[h % lista.length]; return { j, hecho: logros.retoHecho(f, j.id) };
}
const norm = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function resultadosBusqueda(q) {
  const ps = norm(q).split(/\s+/).filter(Boolean); if (!ps.length) return '';
  const r = JUEGOS.filter(j => { const t = norm(`${j.nombre} ${j.descripcion} ${CATEGORIAS[j.categoria]}`); return ps.every(p => t.includes(p)); });
  if (!r.length) return `<div class="vacio"><img class="goli" src="img/goli/buscando.webp" alt="" width="110" height="150"><p class="note">Ningún juego coincide con «${esc(q)}».</p></div>`;
  return r.map(j => `<a class="res" href="#/juego/${j.id}" style="--c:${j.color}"><span class="res-i" aria-hidden="true">${emblema(j.id, 34)}</span><span class="res-t"><b>${esc(j.nombre)}</b><small>${esc(CATEGORIAS[j.categoria])} · ${esc(j.descripcion)}</small></span>${estrella(j.id)}</a>`).join('');
}
// Ficha de un grupo de juegos: al pulsarla se abre la ventana para elegir uno
function fichaGrupo(g, js) {
  const cur = js.filter(enCursoDe), sub = cur.length ? 'Continuar · ' + esc(cur.map(j => j.nombre).join(' · ')) : esc(js.map(j => j.nombre).join(' · '));
  return `<button type="button" class="ficha ${cur.length ? 'curso' : ''}" data-grupo="${g.id}" style="--c:${g.color}" aria-haspopup="dialog"><span class="ico" aria-hidden="true">${emblema(g.juegos[0])}</span><b>${esc(g.nombre)}</b><small>${sub}</small>${estrellaG(g.id)}</button>`;
}
function elegirJuego(gid) {
  const g = GRUPOS.find(x => x.id === gid); if (!g) return;
  const js = g.juegos.map(id => JUEGOS.find(x => x.id === id));
  const opciones = js.map(j => { const e = store.getResumen(j.id), cur = e && !e.fin && e.resumen;
    return `<a class="eleg" href="#/juego/${j.id}" data-cerrar style="--c:${j.color}"><span class="ico" aria-hidden="true">${emblema(j.id, 44)}</span><span class="eleg-t"><b>${esc(j.nombre)}</b><small>${cur ? 'Continuar · ' + esc(e.resumen) : esc(j.descripcion)}</small></span>${estrella(j.id)}<i aria-hidden="true">›</i></a>`; }).join('');
  const cerrar = hoja([el('h2', {}, `${g.icono} ${g.nombre}`), el('p', { class: 'note' }, '¿A qué quieres jugar?'), (() => { const d = el('div', { class: 'elegir' }); d.innerHTML = opciones; d.addEventListener('click', e => { const fv = e.target.closest('[data-fav]'); if (fv) { e.preventDefault(); e.stopPropagation(); alternarFav(fv.dataset.fav, fv); return; } if (e.target.closest('[data-cerrar]')) cerrar(); }); d.addEventListener('keydown', e => { const fv = e.target.closest('[data-fav]'); if (fv && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); alternarFav(fv.dataset.fav, fv); } }); return d; })(),
    el('div', { class: 'bar', style: 'margin-top:12px' }, el('button', { class: 'btn', onclick: () => cerrar() }, 'Cancelar'))]);
  const h = [...document.querySelectorAll('.modal > .hoja')].pop(); if (h) h.classList.add('hoja-elegir');
}
// Inicio por categorías plegables: solo se abre una a la vez y se recuerda la última abierta.
const COLOR_CAT = { logica: '#6D5FD9', tablero: '#E4572E', cartas: '#1B998B', palabras: '#F2B134', arcade: '#2F7BD9' };
const ICONO_CAT = { logica: '🧠', tablero: '🎲', cartas: '🃏', palabras: '🔤', arcade: '🕹️' };
function vInicio(filtro = null) {
  avisoCopia();
  const nombreFiltro = filtro ? CATEGORIAS[filtro] : null;
  nombreVista = nombreFiltro || 'JugamiGO'; cabTxt('JugamiGO');
  if (nombreFiltro) { const e = document.getElementById('titulotxt'); if (e) e.innerHTML = `<a class="cab-inicio" href="#/" aria-label="${esc(nombreFiltro)} GO: ir a la pantalla de inicio">${esc(nombreFiltro)}<span class="go">GO</span></a>`; }
  const cats = Object.entries(CATEGORIAS).filter(([k]) => JUEGOS.some(j => j.categoria === k) && (!filtro || filtro === k));
  if (!filtro) {                                                    // Pantalla de inicio: el logo de fondo y las categorías a todo el alto (sin desplazamiento)
    const cont = ultimoEnCurso(), reto = retoDeHoy(), nf = favs().length;
    const acc = (href, ico, tit, sub, extra = '') => `<${href ? `a href="${href}"` : 'button type="button"'} class="acc" ${extra}><span class="acc-i" aria-hidden="true">${ico}</span><b>${tit}</b><small>${sub}</small></${href ? 'a' : 'button'}>`;
    const top = `<div class="ini-top"><label class="ini-bus"><span aria-hidden="true">${imgIc('buscar')}</span><input type="search" id="iniBus" placeholder="Buscar un juego…" autocomplete="off" enterkeyhint="search" aria-label="Buscar un juego"></label>
      <div class="ini-acc">${cont ? acc('#/juego/' + cont.id, imgIc('continuar', 26), 'Continuar', esc(cont.nombre)) : acc('', '<img class="ic" src="img/medallas/primera.webp" alt="" width="26" height="29" style="width:auto;height:26px">', 'Al azar', 'Sorpréndeme', 'id="accAzar"')}${reto ? acc('#/juego/' + reto.j.id, imgIc('retos', 26), 'Reto de hoy', esc(reto.j.nombre) + (reto.hecho ? ' ✓' : '')) : ''}${acc('#/cat/favoritos', '⭐', 'Favoritos', `<span id="accFavN">${nf ? nf + (nf === 1 ? ' juego' : ' juegos') : 'Ninguno aún'}</span>`)}</div>
      <div class="ini-res" id="iniRes" hidden aria-live="polite"></div></div>`;
    app.innerHTML = `<div class="ini" role="navigation" aria-label="Categorías de juegos">${top}${cats.map(([k, n]) => {
      const js = JUEGOS.filter(j => j.categoria === k), enCurso = js.filter(j => { const e = store.getResumen(j.id); return e && !e.fin && e.resumen; }).length;
      return `<a class="ini-cat" href="#/cat/${k}" style="--c:${COLOR_CAT[k] || '#6B4DE0'}"><span class="ini-ico" aria-hidden="true"><img src="img/marca/ruta-${k}.webp" alt="" width="84" height="84"></span><span class="ini-t"><b>Juegos de ${esc(n)}</b><small>${js.length} juegos${enCurso ? ` · ${enCurso} en curso` : ''}</small></span><span class="ini-fl" aria-hidden="true">›</span></a>`;
    }).join('')}</div>`;
    const bus = $('#iniBus'), res = $('#iniRes'), ini = app.querySelector('.ini');
    bus.addEventListener('input', () => { const q = bus.value.trim(); res.hidden = !q; ini.classList.toggle('buscando', !!q); res.innerHTML = q ? resultadosBusqueda(q) : ''; });
    const azar = $('#accAzar'); if (azar) azar.addEventListener('click', () => { location.hash = '#/juego/' + JUEGOS[Math.floor(Math.random() * JUEGOS.length)].id; });
    return;
  }
  const grupos = cats.map(([k, n]) => {
    const es = entradas(k), js = JUEGOS.filter(j => j.categoria === k);
    const enCurso = js.filter(j => { const e = store.getResumen(j.id); return e && !e.fin && e.resumen; }).length;
    return `<section class="cat-seccion" data-cat="${k}">      <div class="rejilla">${es.map(x => x.tipo === 'grupo' ? fichaGrupo(x.g, x.js) : ficha(x.j)).join('')}</div></section>`;
  }).join('');
  app.innerHTML = grupos + '';
}

/* ---------- estadísticas ---------- */
/* Las fichas de juegos (categorías y Estadísticas) usan estos 14 colores. Cada pantalla los baraja y los reparte en orden, así que no se
   repite ninguno mientras haya colores (hasta 14 fichas) y dos fichas seguidas nunca llevan tonos parecidos (SIMILARES). [nombre, hex, texto oscuro] */
const COLORES_FICHA = [
  ['rojo', '#E5484D'], ['naranja', '#F76B15'], ['ambar', '#FFB224', 1], ['lima', '#A2C93A', 1], ['verde', '#30A46C'], ['turquesa', '#12A594'], ['aguamarina', '#62D8C4', 1],
  ['azul', '#3E63DD'], ['limon', '#F4E83A', 1], ['violeta', '#A64DC4'], ['magenta', '#D6409F'], ['rosa', '#FF7BA5', 1], ['marron', '#A0693F'], ['pizarra', '#687887']];
const SIMILARES = [['rojo', 'naranja'], ['rojo', 'rosa'], ['rojo', 'magenta'], ['naranja', 'ambar'], ['naranja', 'marron'], ['ambar', 'limon'], ['ambar', 'lima'], ['limon', 'lima'], ['lima', 'verde'], ['verde', 'turquesa'],
  ['turquesa', 'aguamarina'], ['verde', 'aguamarina'], ['azul', 'violeta'], ['azul', 'turquesa'], ['magenta', 'rosa'], ['magenta', 'violeta']];
const parecidos = (x, y) => x === y || SIMILARES.some(([p, q]) => (p === x && q === y) || (p === y && q === x));
function barajaColores(previo) {
  let mejor = null;
  for (let t = 0; t < 300; t++) {
    const a = [...COLORES_FICHA];
    for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; }
    mejor = a;
    if (a.every((c, i) => !parecidos(c[0], i ? a[i - 1][0] : previo))) return a;
  }
  return mejor;
}
function colorearFichas(sel = '.ficha') {
  let cola = [], previo = null;
  app.querySelectorAll(sel).forEach(f => {
    if (!cola.length) cola = barajaColores(previo).reverse();
    const c = cola.pop(); previo = c[0];
    f.style.setProperty('--c', c[1]); f.classList.toggle('clara', !!c[2]);
  });
}

// ---------- Usuario: pantalla propia con perfil, Diario (Premium) y Ajustes ----------
function vUsuario() {
  nombreVista = 'Usuario'; cabTxt('JugamiGO');
  const u = usuarioActual(), prem = esPremium();
  const T = stats.todas(), nPart = Object.values(T).reduce((a, x) => a + (x && x.partidas || 0), 0);
  app.innerHTML = `
  <section class="panel"><div class="usr-cab"><div class="usr-av" aria-hidden="true">${u ? esc(u.alias.slice(0, 2).toUpperCase()) : '👤'}</div><div><h3>${u ? esc(u.alias) : 'Invitado'}</h3>
    <p class="note">${u ? (prem ? 'Premium' : 'Cuenta gratuita') : 'Juegas sin cuenta. Tus partidas y puntos se guardan en este móvil.'}</p></div></div>
    ${u ? '' : `<p class="note">Con una cuenta Premium tus puntos («millas») entran en las clasificaciones y se guardan en la nube. Los que consigas como invitado se acreditan al registrarte.</p>
    <div class="bar"><button class="btn on" id="usrReg" type="button">Registro / Login</button></div>`}
    <p class="note">${nPart.toLocaleString('es-ES')} partidas jugadas en este móvil.</p></section>
  <div class="usr-lista">
    <a class="usr-item ${prem ? '' : 'cand'}" href="#/stats"><span aria-hidden="true">${icoF('diario', '📖', 30, 'nv')}</span><span><b>Diario de viaje</b><small>${prem ? 'Pasaporte, logros, retos y estadísticas.' : 'Vista previa. Se desbloquea con Premium.'}</small></span>${prem ? '<span class="fl" aria-hidden="true">›</span>' : '<span class="usr-cand" aria-hidden="true">🔒</span>'}</a>
    <a class="usr-item" href="#/ajustes"><span aria-hidden="true">${icoF('ajustes', '⚙️', 30, 'nv')}</span><span><b>Ajustes</b><small>Tema, sonido, copia de seguridad y más.</small></span><span class="fl" aria-hidden="true">›</span></a>
  </div>
  <section class="panel"><h3>🧪 Modo prueba</h3><div class="fila"><span>Simular Premium</span><div class="seg"><button class="btn ${prem ? 'on' : ''}" data-prem="1">Sí</button><button class="btn ${prem ? '' : 'on'}" data-prem="0">No</button></div></div>
    <p class="note">Interruptor temporal para ver el Diario con y sin Premium mientras no existan las cuentas ni el pago.</p></section>`;
  app.querySelectorAll('[data-prem]').forEach(b => b.onclick = () => { ponerPremiumPrueba(b.dataset.prem === '1'); vUsuario(); });
  const reg = $('#usrReg'); if (reg) reg.onclick = () => modal('Registro / Login', '<p>Las cuentas llegarán en una versión próxima. Por ahora juegas como invitado y tus partidas se guardan en este móvil.</p>');
}
function vStats(catSel = null) {
  const y = leerScroll(); vStats_(catSel);
  if (!esPremium()) bloquearDiario();
  if (ruta().v === 'stats') ponerScroll(y);
}
// Sin Premium el Diario se ve difuminado e inactivo, con un aviso arriba.
function bloquearDiario() {
  const vel = document.createElement('div'); vel.className = 'diario-vel';
  while (app.firstChild) vel.appendChild(app.firstChild);
  const av = document.createElement('section'); av.className = 'panel diario-aviso';
  av.innerHTML = '<div class="cand-big" aria-hidden="true">🔒</div><h3>Diario de viaje</h3><p class="note">Esto es una vista previa. El Diario completo, con tus sellos, logros y estadísticas, se desbloquea con Premium.</p><div class="bar"><a class="btn" href="#/usuario">‹ Volver a Usuario</a></div>';
  const w = document.createElement('div'); w.className = 'diario-bloq'; w.append(av, vel); app.appendChild(w);
}
function vStats_(catSel = null) {
  nombreVista = 'Diario de viaje'; cabTxt('JugamiGO');
  const T = stats.todas();
  revisarLogros();
  const G = logros.conseguidos(), defs = logros.definiciones(CAT_IDS), nG = defs.filter(d => G[d.id]).length;
  const R = logros.todosRetos(), diasR = Object.values(R).filter(l => Array.isArray(l) && l.length).length, totR = Object.values(R).reduce((a, l) => a + (Array.isArray(l) ? l.length : 0), 0);
  const retosHoy = (R[hoy()] || []).map(id => JUEGOS.find(j => j.id === id)).filter(Boolean);
  const sellado = j => { const x = T[j.id]; return !!(x && x.partidas); };
  const nSell = JUEGOS.filter(sellado).length, totPart = Object.values(T).reduce((a, x) => a + (x && x.partidas || 0), 0), totVic = Object.values(T).reduce((a, x) => a + (x && x.victorias || 0), 0);
  const mejorR = Object.values(T).reduce((a, x) => Math.max(a, x && x.mejorRacha || 0), 0);
  const rutas = Object.entries(CATEGORIAS).filter(([k]) => JUEGOS.some(j => j.categoria === k)).map(([k, n]) => { const js = JUEGOS.filter(j => j.categoria === k), c = js.filter(sellado).length; return `<div class="pas-ruta"><img src="img/marca/ruta-${k}.webp" alt="" width="40" height="40"><span><b>${esc(n)}</b><small>${c} de ${js.length}</small></span><i class="pas-bar"><u style="width:${Math.round(100 * c / js.length)}%"></u></i></div>`; }).join('');
  const logrosGrid = `<div class="logros">${defs.map(d => { const pg = G[d.id] ? null : logros.progreso(d.id, T, CAT_IDS), pa = pg ? Math.min(pg[0], pg[1]) : 0; return `<div class="logro ${G[d.id] ? 'on' : ''}" title="${esc(d.desc)}"><span><img src="img/medallas/${d.id}.webp" alt="" width="44" height="50" loading="lazy"></span><b>${esc(d.nombre)}</b><small>${esc(d.desc)}</small>${pg && pg[1] > 0 ? `<i class="lg-prog" role="img" aria-label="Progreso: ${pa.toLocaleString('es-ES')} de ${pg[1].toLocaleString('es-ES')}"><u style="width:${Math.round(100 * pa / pg[1])}%"></u></i><em>${pa.toLocaleString('es-ES')} / ${pg[1].toLocaleString('es-ES')}</em>` : ''}</div>`; }).join('')}</div>`;
  const secPasaporte = `<section class="panel suave pasaporte" aria-label="Tu pasaporte"><div class="pas-cab"><img src="img/marca/portada.webp" alt="" width="52" height="70"><div><h3>Tu pasaporte</h3><p class="pas-n"><b>${nSell}</b> de ${JUEGOS.length} destinos sellados</p><i class="pas-bar grande"><u style="width:${Math.round(100 * nSell / Math.max(1, JUEGOS.length))}%"></u></i></div></div>
    <div class="pas-rutas">${rutas}</div><div class="bar"><button class="btn" id="pasComp" type="button">${imgIc('compartir')} Compartir mi pasaporte</button></div></section>`;
  const secLogros = `<section class="panel suave"><h3>🏅 Logros · ${nG}/${defs.length}</h3>${logrosGrid}</section>
    <div class="panel suave"><h3>${imgIc('retos')} Retos del día</h3><p class="note">${totR ? `Has completado ${totR} reto${totR === 1 ? '' : 's'} en ${diasR} día${diasR === 1 ? '' : 's'}.` : 'Sudoku, Nonogram, Bombardeo, Calcudoku, CruciSumas, Encajados, Sopa de letras, Crucigramas, Puentes Hashi y Números y Letras tienen un «Reto del día»: el mismo tablero para todo el mundo.'}${retosHoy.length ? ` Hoy: ${retosHoy.map(j => j.icono + ' ' + esc(j.nombre)).join(', ')}.` : ''}</p></div>`;
  const cats = Object.entries(CATEGORIAS).filter(([k]) => JUEGOS.some(j => j.categoria === k));
  const solicitada = catSel || new URLSearchParams(location.hash.split('?')[1] || '').get('categoria');
  const elegida = cats.some(([k]) => k === solicitada) ? solicitada : cats[0]?.[0];
  const tabs = `<div class="stats-tabs" role="tablist" aria-label="Categorías de estadísticas">${cats.map(([k, n]) => `<button type="button" role="tab" class="stats-tab ${k === elegida ? 'on' : ''}" aria-selected="${k === elegida}" data-stat-cat="${k}"><img src="img/marca/ruta-${k}.webp" alt="" width="30" height="30"><span>${n}</span></button>`).join('')}</div>`;
  // Fichas pequeñas de los juegos de la categoría; al pulsar una se abre su estadística en una ventana
  const tabla = j => {
    const s = T[j.id];
    if (!s || !s.partidas) return '<p class="note">Todavía sin partidas terminadas.</p>';
    const tiempos = Object.entries(s.tiempos || {}).map(([k, v]) => `<tr><td>Mejor tiempo · ${esc(k)}</td><td>${fmtTiempo(v)}</td></tr>`).join('')
      + Object.entries(s.records || {}).map(([k, v]) => `<tr><td>🏆 Récord · ${esc(k)}</td><td>${v.toLocaleString('es-ES')}</td></tr>`).join('');
    return `<table class="tabla">
      <tr><td>Partidas</td><td>${s.partidas}</td></tr>
      ${s.victorias || s.derrotas || s.tablas ? `<tr><td>Victorias · derrotas · tablas</td><td>${s.victorias} · ${s.derrotas} · ${s.tablas}</td></tr><tr><td>Racha actual · mejor racha</td><td>${s.racha} · ${s.mejorRacha}</td></tr>` : ''}
      ${tiempos}</table>`;
  };
  const fcorta = t => t ? new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : '';
  const cards = JUEGOS.filter(j => j.categoria === elegida).map((j, i) => {
    const s = T[j.id], n = s && s.partidas ? s.partidas : 0, rot = ((i * 37) % 15) - 7;
    return `<button type="button" class="st-cas ${n ? 'sellada' : ''}" data-stat-juego="${j.id}" style="--rot:${rot}deg" aria-haspopup="dialog" aria-label="${esc(j.nombre)}: ${n ? 'sellado, ' + n + (n === 1 ? ' partida' : ' partidas') : 'sin sellar'}"><span class="st-sl"><span class="st-rot"><img src="img/marca/sello.webp" alt="" width="64" height="64"><img class="st-em" src="img/sellos/${j.id}.webp" alt="" width="34" height="34" loading="lazy"></span>${n ? '<i aria-hidden="true">✓</i>' : ''}</span><b>${esc(j.nombre)}</b><small>${n ? n + (n === 1 ? ' partida' : ' partidas') : 'Sin sellar'}</small>${n && s.ultima ? `<small class="st-f">${fcorta(s.ultima)}</small>` : ''}</button>`;
  }).join('');
  const D = stats.dias(), cl = stats.diaClave(), rd = stats.rachaDias(), pHoy = D[cl] || 0;
  const reto = retoDeHoy(), cont = ultimoEnCurso();
  const barras = (() => {                                            // últimas 2 semanas
    const dd = []; const d = new Date(); d.setDate(d.getDate() - 13);
    for (let i = 0; i < 14; i++) { dd.push([stats.diaClave(d), new Date(d)]); d.setDate(d.getDate() + 1); }
    const mx = Math.max(1, ...dd.map(([k]) => D[k] || 0)), W = 14 * 22;
    return `<svg class="gr-dias" viewBox="0 0 ${W} 74" role="img" aria-label="Partidas de los últimos 14 días: ${dd.reduce((a, [k]) => a + (D[k] || 0), 0)}">${dd.map(([k, f], i) => { const v = D[k] || 0, h = v ? Math.max(4, Math.round(52 * v / mx)) : 2; return `<g><rect x="${i * 22 + 3}" y="${58 - h}" width="16" height="${h}" rx="3" class="${v ? 'on' : ''}${k === cl ? ' hoy' : ''}"><title>${f.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}: ${v}</title></rect><text x="${i * 22 + 11}" y="71" text-anchor="middle">${['D', 'L', 'M', 'X', 'J', 'V', 'S'][f.getDay()]}</text></g>`; }).join('')}</svg>`;
  })();
  const top = Object.entries(T).filter(([, x]) => x && x.partidas).sort((a, b) => b[1].partidas - a[1].partidas).slice(0, 5).map(([id, x]) => ({ j: JUEGOS.find(j => j.id === id), x })).filter(o => o.j);
  const mxT = Math.max(1, ...top.map(o => o.x.partidas));
  const barTop = top.length ? `<div class="gr-top"><h4>Tus juegos más jugados</h4>${top.map(({ j, x }) => `<div class="gr-fila"><span class="gr-n">${j.icono} ${esc(j.nombre)}</span><i class="gr-b"><u style="width:${Math.round(100 * x.partidas / mxT)}%"></u></i><b>${x.partidas}</b></div>`).join('')}</div>` : '';
  const trio = (x, y, z) => `<div class="pas-num"><div><b>${x[0]}</b><small>${x[1]}</small></div><div><b>${y[0]}</b><small>${y[1]}</small></div><div><b>${z[0]}</b><small>${z[1]}</small></div></div>`;
  const accesos = `<div class="ini-acc hoy-acc">${reto ? `<a class="acc" href="#/juego/${reto.j.id}"><span class="acc-i" aria-hidden="true">${imgIc('retos', 26)}</span><b>Reto del día${reto.hecho ? ' · hecho' : ''}</b><small>${esc(reto.j.nombre)}</small></a>` : ''}${cont ? `<a class="acc" href="#/juego/${cont.id}"><span class="acc-i" aria-hidden="true">${imgIc('continuar', 26)}</span><b>Continuar</b><small>${esc(cont.nombre)}</small></a>` : ''}</div>`;
  const SECS = [['resumen', 'Resumen'], ['sellos', 'Sellos'], ['logros', 'Logros'], ['datos', 'Estadísticas'], ['millas', 'Millas']];
  const qs = new URLSearchParams(location.hash.split('?')[1] || '');
  const sec = SECS.some(([k]) => k === qs.get('sec')) ? qs.get('sec') : (solicitada ? 'sellos' : 'resumen');
  const dtabs = `<div class="dtabs" role="tablist" aria-label="Secciones del Diario">${SECS.map(([k, n]) => `<button type="button" role="tab" class="dtab ${k === sec ? 'on' : ''}" aria-selected="${k === sec}" data-sec="${k}">${n}</button>`).join('')}</div>`;
  const CUERPO = {
    resumen: `<section class="panel suave hoyp" aria-label="Hoy">${trio([rd, rd === 1 ? 'día seguido' : 'días seguidos'], [pHoy, pHoy === 1 ? 'partida hoy' : 'partidas hoy'], [Object.keys(D).length, 'días jugados'])}${accesos}</section>`
      + secPasaporte + (nSell ? '' : '<div class="vacio"><img class="goli" src="img/goli/sellando.webp" alt="" width="130" height="140"><p class="note">Tu pasaporte está en blanco. Termina una partida de cualquier juego y se sellará aquí.</p></div>'),
    sellos: `${tabs}<div class="stats-fichas stats-sellos">${cards || '<p class="note">No hay juegos en esta categoría.</p>'}</div><div class="bar stats-reset-actions"><button class="btn danger" id="stResetCat">Reiniciar estadísticas de ${esc(elegida ? CATEGORIAS[elegida] : 'esta categoría')}</button></div><p class="note">Toca un sello para ver el detalle de ese juego.</p>`,
    logros: secLogros,
    datos: `<section class="panel suave">${trio([totPart.toLocaleString('es-ES'), 'partidas'], [totVic.toLocaleString('es-ES'), 'victorias'], [mejorR, 'mejor racha'])}${totPart ? barras : '<p class="note">Aún no hay partidas. Cuando juegues, aquí verás tu actividad.</p>'}${barTop}</section>
      <div class="bar stats-reset-actions"><button class="btn danger" id="stResetAll">Reiniciar todo el diario</button></div><p class="note">Los 🏅 logros ya conseguidos no se pierden al reiniciar el diario.</p>`,
    millas: `<section class="panel suave"><h3>✈️ Mis millas</h3><p class="note">Las millas son los puntos de JugamiGO: cada partida terminada suma según el juego, el nivel y las ayudas que uses.</p><p class="note">Todavía no están activas. Cuando lo estén, tus partidas de invitado se acreditarán al registrarte y verás aquí tu rango y tu posición en las clasificaciones.</p></section>`
  };
  app.innerHTML = dtabs + CUERPO[sec];
  app.querySelectorAll('[data-sec]').forEach(b => b.addEventListener('click', () => {
    history.replaceState(null, '', '#/stats?sec=' + b.dataset.sec);
    vStats(); ponerScroll(0);
  }));
  const pc = $('#pasComp'); if (pc) pc.addEventListener('click', async () => {
    try { const m = await import('./core/imagen.js'); await m.compartirImagen({ titulo: 'Mi pasaporte JugamiGO', linea: `${nSell} de ${JUEGOS.length} destinos sellados`, pie: `${totVic.toLocaleString('es-ES')} victorias · mejor racha ${mejorR}`, texto: `Llevo ${nSell} de ${JUEGOS.length} destinos sellados en JugamiGO` }, aviso); }
    catch (e) { console.error(e); aviso('No se pudo crear la imagen'); }
  });
  app.querySelectorAll('[data-stat-cat]').forEach(b => b.addEventListener('click', () => {
    history.replaceState(null, '', '#/stats?sec=sellos&categoria=' + b.dataset.statCat);      // sin cambiar de pantalla: no salta el scroll
    const y = leerScroll(); vStats(b.dataset.statCat); ponerScroll(y);
  }));
  app.querySelectorAll('[data-stat-juego]').forEach(b => b.addEventListener('click', () => {
    const j = JUEGOS.find(x => x.id === b.dataset.statJuego); if (!j) return;
    const cerrar = hoja([el('h2', {}, `${j.icono} ${j.nombre}`), (() => { const d = el('div', { class: 'cuerpo' }); d.innerHTML = tabla(j); return d; })(), el('div', { class: 'bar', style: 'margin-top:12px' }, el('button', { class: 'btn on', onclick: () => cerrar() }, 'Cerrar'))]);
    const h = [...document.querySelectorAll('.modal > .hoja')].pop(); if (h) h.classList.add('hoja-img');
  }));
  const rc = $('#stResetCat'); if (rc) rc.addEventListener('click', async () => {
    const nombre = CATEGORIAS[elegida] || 'esta categoría';
    if (!await confirmar(`¿Borrar únicamente las estadísticas de ${nombre}? Las demás categorías se conservarán.`)) return;
    const idsCategoria = new Set(JUEGOS.filter(j => j.categoria === elegida).map(j => j.id));
    const restantes = Object.fromEntries(Object.entries(stats.todas()).filter(([id]) => !idsCategoria.has(id)));
    stats.importar(restantes);
    vStats();
  });
  const ra = $('#stResetAll'); if (ra) ra.addEventListener('click', async () => {
    if (await confirmar('¿Borrar todas las estadísticas de todas las categorías? Esta acción no se puede deshacer.')) { stats.reiniciar(); vStats(); }
  });
}

/* ---------- ajustes y copia de seguridad ---------- */
let msgAj = { t: '', err: false };
// Ajustes → «Sin conexión»: cuántos juegos están guardados en el móvil para jugar sin internet.
async function estadoSinConexion() {
  const el = $('#gOff'), bar = $('#gOffBar'); if (!el) return;
  if (!('serviceWorker' in navigator) || !('caches' in window)) { el.textContent = '⚠️ Este navegador no permite jugar sin conexión.'; return; }
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const listos = (await Promise.all(JUEGOS.map(j => caches.match(new URL(`js/games/${j.id}/index.js`, location.href).href)))).filter(Boolean).length;
    if (!$('#gOff')) return;
    const activo = !!(reg && reg.active);
    if (activo && listos === JUEGOS.length) { el.textContent = `✅ Lista para jugar sin conexión: los ${JUEGOS.length} juegos están guardados en este dispositivo.`; bar.hidden = true; }
    else if (activo && listos) { el.textContent = `⚠️ Solo ${listos} de ${JUEGOS.length} juegos están guardados. Con internet, pulsa «Volver a intentarlo».`; bar.hidden = false; }
    else { el.textContent = reg && (reg.installing || reg.waiting) ? '⏳ Guardando los juegos para usarlos sin conexión… espera unos segundos.' : '⚠️ El modo sin conexión aún no está listo. Abre la app con internet y pulsa «Volver a intentarlo».'; bar.hidden = false; if (reg && (reg.installing || reg.waiting)) setTimeout(estadoSinConexion, 3000); }
  } catch { el.textContent = '⚠️ No se pudo comprobar el modo sin conexión.'; }
}
// «Descargar todo»: el service worker baja imágenes, barajas y diccionario y avisa del avance con mensajes.
const swEnviar = async m => { try { const r = await navigator.serviceWorker.getRegistration(); if (r && r.active) r.active.postMessage(m); } catch { /* sin service worker */ } };
function pintarDescarga(m) {
  const des = $('#gDes'), prog = $('#gProg'), bd = $('#gDesc'), bc = $('#gCanc'), bq = $('#gQuit'); if (!des) return;
  if (m.tipo === 'descarga') {
    prog.hidden = false; prog.firstElementChild.style.width = Math.round(100 * m.hecho / m.total) + '%';
    des.textContent = `Descargando… ${m.hecho} de ${m.total}${m.fallos ? ` (${m.fallos} sin descargar)` : ''}. Puedes seguir jugando.`; bd.hidden = true; bc.hidden = false; bq.hidden = true; return;
  }
  if (m.tipo === 'descarga-fin') { prog.hidden = true; bc.hidden = true; return; }
  if (m.tipo !== 'estado-descarga') return;
  prog.hidden = !m.descargando; bc.hidden = !m.descargando;
  if (m.descargando) { des.textContent = 'Descargando…'; bd.hidden = true; bq.hidden = true; return; }
  const falta = m.total - m.guardados;
  if (!falta) { des.textContent = '✅ Todo descargado: imágenes, barajas y diccionario. Ya puedes jugar en Modo Avión.'; bd.hidden = true; bq.hidden = false; }
  else { des.textContent = `Imágenes, barajas y diccionario: ${m.guardados} de ${m.total} guardados. «Descargar todo» baja el resto (unos ${m.mb} MB; mejor con Wi-Fi) para jugar sin conexión con todo su dibujo.`; bd.hidden = !navigator.onLine; bd.textContent = m.guardados ? '⬇️ Terminar la descarga' : '⬇️ Descargar todo'; bq.hidden = !m.guardados; }
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.tipo) pintarDescarga(e.data); });
function vAjustes() { const y = leerScroll(); vAjustes_(); if (ruta().v === 'ajustes') ponerScroll(y); }   // al volver a pintar (cambiar un ajuste…) no se salta arriba
let secAbierta = null, cuerpoAj = null;
function vAjustes_() {
  nombreVista = 'Ajustes'; cabTxt('JugamiGO');
  const A = aj.ajustes();
  const TT = stats.todas(), nSell = JUEGOS.filter(j => TT[j.id] && TT[j.id].partidas).length;
  const SYN = v => v ? 'Sí' : 'No';
  const filas = SECCIONES_AJ.map(s => `<button type="button" class="aj-fila" data-sec="${s.k}" aria-haspopup="dialog"><span class="aj-ic" aria-hidden="true">${s.ic ? imgIc(s.ic, 26) : 'ℹ️'}</span><span class="aj-t">${s.t}</span><span class="aj-v">${esc(s.valor ? s.valor(A) : '')}</span><span class="aj-fl" aria-hidden="true">›</span></button>`).join('');
  app.innerHTML = `
  <section class="panel suave aj-cab"><img src="img/marca/portada.webp" alt="" width="36" height="48"><div><b>Pasaporte del viajero</b><small>${nSell} de ${JUEGOS.length} destinos sellados</small></div></section>
  <section class="panel suave aj-lista">${filas}</section>
  <p class="version">JugamiGO · versión ${VERSION} · by ChifoRedEs</p>`;
  app.querySelectorAll('[data-sec]').forEach(b => b.addEventListener('click', () => abrirSecAj(b.dataset.sec)));
}
// Cada ajuste se abre en un panel propio; al cambiar algo se repinta el panel y la lista (con el valor nuevo).
const segAj = (A, k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="btn ${A[k] === v ? 'on' : ''}" data-set="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
const SECCIONES_AJ = [
  { k: 'apariencia', ic: 'apariencia', t: 'Apariencia', valor: A => ({ auto: 'Auto', claro: 'Papel', oscuro: 'Noche' })[A.tema] || 'Auto',
    cuerpo: A => `<div class="fila"><span>Tema</span>${segAj(A, 'tema', [['auto', 'Auto'], ['claro', 'Papel'], ['oscuro', 'Noche']])}</div><p class="note">Papel: crema y tinta, para el día. Noche: cuero azul y oro, para la oscuridad. «Auto» sigue el modo de tu móvil.</p>` },
  { k: 'sonido', ic: 'sonido', t: 'Sonido y vibración', valor: A => `${A.sonido ? 'Sí' : 'No'} · ${A.vibracion ? 'Sí' : 'No'}`,
    cuerpo: A => `<div class="fila"><span>Sonidos</span>${segAj(A, 'sonido', [[true, 'Sí'], [false, 'No']])}</div><div class="fila"><span>Vibración</span>${segAj(A, 'vibracion', [[true, 'Sí'], [false, 'No']])}</div>` },
  { k: 'victorias', ic: 'celebracion', t: 'Victorias', valor: A => A.celebrar ? 'Celebrar: sí' : 'Celebrar: no',
    cuerpo: A => `<div class="fila"><span>Celebrar al ganar</span>${segAj(A, 'celebrar', [[true, 'Sí'], [false, 'No']])}</div>` },
  { k: 'accesibilidad', ic: 'accesibilidad', t: 'Accesibilidad', valor: A => `Texto ${({ normal: 'normal', grande: 'grande', enorme: 'enorme' })[A.texto] || 'normal'}${A.contraste === 'alto' ? ' · contraste alto' : ''}`,
    cuerpo: A => `<div class="fila fila-col"><span>Tamaño del texto</span>${segAj(A, 'texto', [['normal', 'Normal'], ['grande', 'Grande'], ['enorme', 'Enorme']])}</div>
      <div class="fila"><span>Contraste</span>${segAj(A, 'contraste', [['normal', 'Normal'], ['alto', 'Alto']])}</div>
      <div class="fila"><span>Animaciones</span>${segAj(A, 'anim', [[true, 'Sí'], [false, 'No']])}</div>
      <p class="note">El texto grande afecta a paneles, listas y ayudas. «Animaciones: No» quita los movimientos y la bienvenida.</p>` },
  { k: 'copia', ic: 'copia', t: 'Copia de seguridad', valor: () => { const c = copiaAntigua(); return c.u ? (c.toca ? 'Conviene hacer otra' : 'Al día') : 'Sin copia'; },
    cuerpo: () => `<p class="note">Tus partidas y estadísticas se guardan solo en este navegador. Exporta un archivo .json para pasarlas a otro dispositivo o como copia.</p>
      <p class="note">${(() => { const c = copiaAntigua(); return c.u ? `Última copia: ${new Date(c.u).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}${c.toca ? ' (conviene hacer otra).' : '.'}` : (c.n >= 10 ? 'Todavía no has exportado ninguna copia.' : ''); })()}</p>
      <div class="bar"><button class="btn on" id="gExp">Exportar .json</button>
        <label class="btn file">Importar .json<input type="file" id="gImp" accept=".json,application/json"></label>
        <button class="btn danger" id="gBor">Borrar partidas</button></div>
      <div class="msg ${msgAj.err ? 'err' : 'win'}" role="status">${esc(msgAj.t)}</div>` },
  { k: 'avion', ic: 'avion', t: 'Modo avión', valor: () => '',
    cuerpo: () => `<div class="vacio"><img src="img/marca/vacio-sin-conexion.webp" alt="" width="150" height="137" loading="lazy"></div><p class="note" id="gOff" role="status">Comprobando…</p>
      <div class="prog" id="gProg" hidden><i></i></div><p class="note" id="gDes" role="status"></p>
      <div class="bar"><button class="btn on" id="gDesc" hidden>⬇️ Descargar todo</button><button class="btn" id="gCanc" hidden>Cancelar</button><button class="btn" id="gQuit" hidden>Quitar descarga</button></div>
      <div class="bar" id="gOffBar" hidden><button class="btn" id="gOffRe">🔄 Volver a intentarlo</button></div>` },
  { k: 'acerca', ic: null, t: 'Acerca de', valor: () => 'v' + VERSION,
    cuerpo: () => `<p class="note">JugamiGO · ${JUEGOS.length} juegos${enApp() ? '. ✅ Instalada en este dispositivo.' : '.'}</p>
      ${enApp() ? '' : promptInstalar ? '<div class="bar"><button class="btn on" id="gInst" type="button">📲 Instalar la app</button></div>' : `<p class="note">${esIOS() ? 'Para instalarla: pulsa Compartir ⬆️ y «Añadir a pantalla de inicio».' : 'Puedes instalarla desde el menú del navegador («Instalar app» o «Añadir a pantalla de inicio»).'}</p>`}
      <p class="note">Versión ${VERSION} · by ChifoRedEs</p>` }
];
function abrirSecAj(k) {
  const s = SECCIONES_AJ.find(x => x.k === k); if (!s) return;
  secAbierta = k;
  const m = modal(s.t, '');
  cuerpoAj = m.cuerpo;
  const bCerrar = m.cuerpo.parentElement && [...m.cuerpo.parentElement.querySelectorAll('button')].pop();
  const fin = () => { secAbierta = null; cuerpoAj = null; };
  if (bCerrar) bCerrar.addEventListener('click', fin);
  pintarSecAj();
}
function pintarSecAj() {
  const s = SECCIONES_AJ.find(x => x.k === secAbierta); if (!s || !cuerpoAj) return;
  cuerpoAj.innerHTML = s.cuerpo(aj.ajustes());
  cuerpoAj.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => {
    const v = b.dataset.v; aj.set(b.dataset.set, v === 'true' ? true : v === 'false' ? false : v); pintarSecAj(); refrescarListaAj();
  }));
  ligarSecAj();
}
function refrescarListaAj() { if (ruta().v === 'ajustes') { const y = leerScroll(); vAjustes_(); ponerScroll(y); } }
function ligarSecAj() {
  const $$ = q => cuerpoAj.querySelector(q);
  const bi = $$('#gInst'); if (bi) bi.addEventListener('click', instalar);
  if ($$('#gOff')) {
    estadoSinConexion(); swEnviar({ tipo: 'estado-descarga' });
    $$('#gDesc').addEventListener('click', () => { $$('#gDesc').hidden = true; $$('#gDes').textContent = 'Empezando la descarga…'; swEnviar({ tipo: 'descargar-todo' }); });
    $$('#gCanc').addEventListener('click', () => { swEnviar({ tipo: 'cancelar-descarga' }); $$('#gDes').textContent = 'Cancelando…'; });
    $$('#gQuit').addEventListener('click', () => { $$('#gQuit').hidden = true; swEnviar({ tipo: 'borrar-descarga' }); });
    $$('#gOffRe').addEventListener('click', async () => {
      $$('#gOff').textContent = 'Descargando los juegos… deja la app abierta unos segundos.';
      try { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); else await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }); } catch { /* sin red */ }
      setTimeout(estadoSinConexion, 4000);
    });
  }
  if ($$('#gExp')) {
    $$('#gExp').addEventListener('click', exportar);
    $$('#gBor').addEventListener('click', async () => {
      if (!await confirmar('¿Borrar todas las partidas guardadas en este navegador? (Las estadísticas se conservan.)')) return;
      JUEGOS.forEach(j => store.borrarJuego(j.id)); msgAj = { t: 'Partidas borradas.', err: false }; pintarSecAj(); refrescarListaAj();
    });
    $$('#gImp').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = async () => {
        try { const got = await importar(JSON.parse(rd.result)); msgAj = { t: got.length ? `Importado: ${got.join(', ')}.` : 'Copia importada (sin partidas guardadas).', err: false }; }
        catch (err) { msgAj = { t: err instanceof SyntaxError ? 'El archivo no es un JSON válido.' : err.message, err: true }; }
        pintarSecAj(); refrescarListaAj();
      };
      rd.onerror = () => { msgAj = { t: 'No se pudo leer el archivo.', err: true }; pintarSecAj(); };
      rd.readAsText(f);
    });
  }
}
// Aviso suave de copia de seguridad: ≥10 partidas y ≥14 días sin copia (o nunca), como mucho una vez por sesión
function copiaAntigua() {
  const T = stats.todas(), n = Object.values(T).reduce((a, x) => a + (x && x.partidas || 0), 0);
  const u = +store.leer('ultcopia', 0) || 0, d = u ? Math.floor((Date.now() - u) / 864e5) : null;
  return { n, u, d, toca: n >= 10 && (d == null || d >= 14) };
}
let copiaAvisada = false;
function avisoCopia() {
  if (copiaAvisada) return; const c = copiaAntigua(); if (!c.toca) return;
  const ult = +store.leer('copiaRecordada', 0) || 0; if (Date.now() - ult < 7 * 864e5) return;
  copiaAvisada = true; store.escribir('copiaRecordada', Date.now());
  setTimeout(() => aviso(c.d == null ? 'Aún no has hecho copia de seguridad: Ajustes → Exportar' : `Hace ${c.d} días de tu última copia: Ajustes → Exportar`), 2500);
}
function exportar() {
  const juegos = {}; JUEGOS.forEach(j => { const e = store.getJuego(j.id); if (e) juegos[j.id] = e; });
  const podios = {}; JUEGOS.forEach(j => { const p = store.leer('podio:' + j.id, null); if (p) podios[j.id] = p; });
  const obj = { app: 'juegos-reunidos', version: 2, fecha: new Date().toISOString(), juegos, stats: stats.todas(), ajustes: aj.ajustes(), logros: logros.conseguidos(), retos: logros.todosRetos(), dias: stats.dias(), podios };
  const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })), download: `juegos-reunidos-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  store.escribir('ultcopia', Date.now());
  msgAj = { t: 'Archivo exportado.', err: false }; vAjustes();
}
// Valida cada partida con el propio módulo del juego (validar / migrarV1) antes de guardarla.
async function ingestar(j, datos, desdeV1) {
  const mod = await j.cargar();
  const d = mod.validar(desdeV1 ? mod.migrarV1(datos) : datos);
  if (!d) return false;
  const r = mod.resumen ? mod.resumen(d) : null;
  store.setJuego(j.id, d, r ? r.texto : null, r ? r.fin : false);
  return true;
}
async function importar(o) {
  o = traducirCopia(o);
  if (!o || typeof o !== 'object' || o.app !== 'juegos-reunidos') throw new Error('El archivo no es una copia de JugamiGO.');
  const got = [];
  for (const j of JUEGOS) {
    try {
      if (o.version === 2 && o.juegos && o.juegos[j.id] && typeof o.juegos[j.id] === 'object') { if (await ingestar(j, o.juegos[j.id].datos, false)) got.push(j.nombre); }
      else if (o.version === 1 && o[j.v1] && typeof o[j.v1] === 'object') { if (await ingestar(j, o[j.v1], true)) got.push(j.nombre); }
    } catch (e) { console.error(e); }
  }
  if (o.version === 2) {
    stats.importar(o.stats); aj.importar(o.ajustes); logros.importar(o.logros); logros.importarRetos(o.retos); stats.importarDias(o.dias); store.escribir('ultcopia', Date.now());
    if (o.podios && typeof o.podios === 'object') for (const j of JUEGOS) importarPodio(j.id, o.podios[j.id]);
  }
  if (!got.length && o.version !== 2) throw new Error('El archivo no contiene partidas reconocibles de JugamiGO.');
  return got;
}
// Podio (top 10) de un juego: se mezcla con el de este dispositivo
function importarPodio(id, P) {
  if (!P || typeof P !== 'object') return;
  const A = store.leer('podio:' + id, {}) || {};
  for (const [v, l] of Object.entries(P)) {
    if (typeof v !== 'string' || v.length > 60 || !Array.isArray(l)) continue;
    const ok = l.filter(x => x && typeof x.n === 'string' && Number.isFinite(x.p) && Number.isFinite(x.f)).map(x => ({ n: x.n.slice(0, 14), p: x.p, f: x.f }));
    const menos = /sprint/i.test(v), todo = [...(A[v] || []), ...ok].filter((x, k, a) => a.findIndex(y => y.f === x.f && y.n === x.n) === k);
    A[v] = todo.sort((a, b) => (menos ? a.p - b.p : b.p - a.p) || a.f - b.f).slice(0, 10);
  }
  store.escribir('podio:' + id, A);
}
// Migración única desde la versión 1 (una sola clave con todo). La clave antigua se conserva como respaldo.
async function migrarV1() {
  if (store.leer('migrado')) return;
  try {
    const raw = localStorage.getItem(V1_KEY);
    if (raw) await importar(JSON.parse(raw));
  } catch (e) { console.error('Migración v1:', e); }
  store.escribir('migrado', true);
}

/* ---------- instalar la app y avisar de versiones nuevas ---------- */
const enApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
let promptInstalar = null;
function bandaAviso(id, html, botones) {
  document.getElementById(id)?.remove();
  const b = el('div', { class: 'banda', id, role: 'region', 'aria-label': 'Aviso' });
  b.innerHTML = `<span class="banda-t">${html}</span>`;
  const g = el('span', { class: 'banda-b' }); botones.forEach(([t, f, on]) => g.append(el('button', { class: 'btn' + (on ? ' on' : ''), type: 'button', onclick: () => { b.remove(); f(); } }, t))); b.append(g);
  document.body.append(b); return b;
}
async function instalar() { if (!promptInstalar) return; const p = promptInstalar; promptInstalar = null; p.prompt(); try { await p.userChoice; } catch { /* sin respuesta */ } if (ruta().v === 'ajustes') vAjustes(); }
function ofrecerInstalar() {
  if (enApp() || ruta().v === 'juego') return;
  if (Date.now() - (store.leer('instNo', 0) || 0) < 30 * 864e5) return;
  if ((store.leer('visitas', 0) || 0) < 2) return;
  const no = () => store.escribir('instNo', Date.now());
  if (promptInstalar) bandaAviso('bandaInst', '📲 <b>Instala JugamiGO</b> en tu móvil: se abre como una app y funciona sin conexión.', [['Ahora no', no], ['Instalar', instalar, true]]);
  else if (esIOS()) bandaAviso('bandaInst', '📲 Para instalarla: pulsa <b>Compartir ⬆️</b> y «Añadir a pantalla de inicio».', [['Entendido', no, true]]);
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptInstalar = e; setTimeout(ofrecerInstalar, 1500); });
window.addEventListener('appinstalled', () => { promptInstalar = null; document.getElementById('bandaInst')?.remove(); aviso('✅ JugamiGO instalada'); });
try { if (!sessionStorage.getItem('jr2:visita')) { sessionStorage.setItem('jr2:visita', '1'); store.escribir('visitas', (store.leer('visitas', 0) || 0) + 1); } } catch { /* sin sessionStorage */ }

/* ---------- arranque ---------- */
// Service worker: comprueba si hay versión nueva en cada arranque y, cuando la nueva toma el control, recarga una vez
// para que se vea al momento (sin esto, la versión nueva solo aparecía en la siguiente apertura de la app).
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const habiaVersion = !!navigator.serviceWorker.controller;
  let recargado = false;
  // Versión nueva: se recarga sola si no estás jugando; en una partida se avisa y se espera (la partida ya está guardada).
  const recargarYa = () => { if (recargado) return; recargado = true; try { sessionStorage.setItem('jr2:upd', '1'); } catch { /* sin sessionStorage */ } location.reload(); };
  let pendiente = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habiaVersion || recargado) return;
    if (ruta().v !== 'juego') return recargarYa();
    pendiente = true; bandaAviso('bandaUpd', '✨ <b>Hay una versión nueva.</b> Tu partida está guardada.', [['Luego', () => {}], ['Actualizar', recargarYa, true]]);
  });
  window.addEventListener('hashchange', () => { if (pendiente && ruta().v !== 'juego') recargarYa(); });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
  // en segundo plano: guardar las imágenes de los naipes para jugar sin conexión (solo baja las que falten)
  // Como baraja y dorso cambian al azar, se guardan todas las imágenes (~3 MB), salvo con «Ahorro de datos» activado.
  const elegidas = () => [...BARAJAS.espanola, ...BARAJAS.francesa, ...BARAJAS.dorsos, ...BARAJAS.tapetes, ...BARAJAS.fondos].map(x => x.id);
  const ahorro = navigator.connection && navigator.connection.saveData;
  if (!ahorro) navigator.serviceWorker.ready.then(r => setTimeout(() => r.active && r.active.postMessage({ tipo: 'guardar-cartas', ids: elegidas() }), 4000)).catch(() => {});
}
migrarV1().then(render).then(() => {
  import('./core/iconos.js').then(m => m.iniciarIconos()).catch(() => {});
  try { if (sessionStorage.getItem('jr2:upd')) { sessionStorage.removeItem('jr2:upd'); aviso(`✨ JugamiGO se ha actualizado (versión ${VERSION})`, 3200); } } catch { /* sin sessionStorage */ }
  setTimeout(ofrecerInstalar, 3500);
});
