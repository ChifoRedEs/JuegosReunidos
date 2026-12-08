import { $, esperar } from '../../core/dom.js';
import { cartaHTML } from '../../core/cartas.js';
import { grupoMesa, grupoDorso, grupoBarajaFr } from '../../core/aspectos.js';
import { mk, mkPon, espejo } from '../../core/marcador.js';
import * as BJ from './motor.js';

let S = null, api = null, asp = null, root = null, prev = { banca: 0, manos: [] }, bloqueo = false, tBloq = null, regRonda = 0, consejoOn = true, contarOn = false, apAbierto = false;
const NOMBRE_RES = { gana: 'Gana', bj: '¡Blackjack!', pierde: 'Pierdes', empate: 'Empate', rend: 'Rendida', pasa: 'Te pasas' };
const netoMano = h => h.res === 'gana' ? h.ap : h.res === 'bj' ? h.ap * 1.5 : h.res === 'pierde' || h.res === 'pasa' ? -h.ap : h.res === 'rend' ? -h.ap / 2 : 0;
const signo = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);

/* ---------- validación / resumen ---------- */
export function validar(d) {
  const e = d && BJ.validarEstado(d.s); if (!e) return null;
  if (e.fase === 'banca') return null;
  return { s: e, regRonda: Number.isInteger(d.regRonda) && d.regRonda >= 0 ? d.regRonda : 0 };
}
export const migrarV1 = d => d;
export const resumen = d => ({ texto: `${d.s.fichas} fichas · mejor ${d.s.pico}`, fin: false });

/* ---------- ciclo de vida ---------- */
export async function mount(r, a) {
  api = a; root = r; bloqueo = false;
  asp = api.aspecto([grupoMesa(), grupoDorso(), grupoBarajaFr()]);
  await api.css(new URL('../../../css/cartas.css', import.meta.url)); await api.css(new URL('./blackjack.css', import.meta.url));
  const g = api.cargar(); S = g ? g.s : BJ.nuevoEstado(); regRonda = g ? g.regRonda : 0; consejoOn = api.pref('consejo', true); contarOn = api.pref('contar', false);
  prev = { banca: S.banca.length, manos: S.manos.map(h => h.c.length) };
  root.innerHTML = `
    ${mk([{ id: 'bjF', l: 'Fichas', v: '0' }, { id: 'bjPico', l: 'Mejor', v: '0' }])}<div class="mk-txt" id="bjTxt"></div>
    <div class="mesa bjmesa"><div><div class="bjlbl">Banca <span class="bjb" id="bjTB"></span></div><div class="bjrow" id="bjBanca"></div></div>
      <div class="bjmsg" id="bjMsg" role="status" aria-live="polite"></div>
      <div><div class="bjmanos" id="bjManos"></div></div></div>
    <div class="bjcuenta" id="bjCuenta" hidden></div>
    <div id="bjPanel"></div>
    <div class="mk mka"><button class="btn" data-ac="consejo" id="bjCons"></button><button class="btn" data-ac="contar" id="bjContar"></button></div>${api.barraHtml()}`;
  espejo('#bjMsg', '#bjTxt');
  root.addEventListener('click', clic);
  api.barra({ nueva: () => reiniciar(),
    salir: () => { location.hash = '#/cat/cartas'; },
    etiqueta: 'Nueva partida',
    config: { valores: () => ({ consejo: consejoOn, contar: contarOn }), grupos: v => [{ clave: 'consejo', titulo: 'Consejo de estrategia', opciones: [[true, 'Sí'], [false, 'No']] }, { clave: 'contar', titulo: 'Contador de cartas (Hi-Lo)', opciones: [[true, 'Sí'], [false, 'No']] }], aplicar: v => { consejoOn = v.consejo; contarOn = v.contar; api.setPref('consejo', consejoOn); api.setPref('contar', contarOn); reiniciar(true); } } });
  api.menu([{ texto: 'Consejo de estrategia', accion: () => alternarConsejo(), activo: consejoOn }, { texto: '🧮 Contador de cartas (Hi-Lo)', accion: () => alternarContar(), activo: contarOn }, { texto: '🎨 Apariencia', accion: () => asp.abrir() }, { texto: 'Empezar de cero (1000 fichas)', accion: reiniciar, peligro: true }, { texto: '📖 Reglas', accion: reglas }]);
  pintar();
}
export function unmount() { clearTimeout(tBloq); if (root) root.removeEventListener('click', clic); S = null; asp = null; }
function guardar() { if (!S) return; const d = { s: S, regRonda }; const r = resumen(d); api.guardar(d, r.texto, r.fin); }
function alternarContar() { contarOn = !contarOn; api.setPref('contar', contarOn); pintar(); }
// Panel del contador: cuenta corriente, cuenta real y qué significa para la siguiente apuesta
function pintarCuenta() {
  const el = $('#bjCuenta'), b = $('#bjContar'); if (b) { b.textContent = `🧮 Contar: ${contarOn ? 'sí' : 'no'}`; b.classList.toggle('on', contarOn); }
  if (!el) return; el.hidden = !contarOn; if (!contarOn) return;
  if (bloqueo) { el.innerHTML = '<b>🧮 Cuenta…</b>'; return; }
  const { rc, tc, mazos } = BJ.cuenta(S), f = n => (n > 0 ? '+' : '') + n.toLocaleString('es-ES', { maximumFractionDigits: 1 });
  const t = Math.round(tc * 10) / 10;
  const lectura = t >= 2 ? '🟢 Quedan muchas cartas altas: la ventaja está de tu parte. Es el momento de apostar más.' : t <= -1 ? '🔴 Quedan muchas cartas bajas: la banca tiene ventaja. Apuesta el mínimo.' : '⚪ Zapato neutro: apuesta normal.';
  el.innerHTML = `<div class="bjc"><span>Cuenta<b>${f(rc)}</b></span><span>Cuenta real<b>${f(t)}</b></span><span>Barajas por salir<b>${f(Math.round(mazos * 10) / 10)}</b></span></div><p class="note">${lectura}</p>`;
}
function alternarConsejo() { consejoOn = !consejoOn; api.setPref('consejo', consejoOn); pintar(); }
async function reiniciar(sinPreguntar) { if (sinPreguntar !== true && !await api.confirmar('¿Volver a 1000 fichas y barajar de nuevo?')) return; S = BJ.nuevoEstado(); regRonda = 0; prev = { banca: 0, manos: [] }; pintar(); guardar(); }

/* ---------- pintado ---------- */
const totTxt = c => { const { t, suave } = BJ.total(c); return suave && t <= 21 ? `${t - 10}/${t}` : String(t); };
function filaCartas(cs, previas, { oculta2 = false, esBanca = false, inicial = false } = {}) {
  return cs.map((c, i) => {
    const nueva = i >= previas; let dl = 0;
    if (nueva) dl = inicial ? (esBanca ? [.2, .6] : [0, .4])[i] ?? 0 : esBanca ? (i - previas) * .45 : (i - previas) * .2;
    return cartaHTML(c, { oculta: oculta2 && i === 1, clase: nueva ? 'in' : '', estilo: nueva ? `--dl:${dl}s` : '' });
  }).join('');
}
function pintar() {
  if (!S) return;
  const jugando = S.fase === 'jugador' || S.fase === 'seguro', inicial = prev.banca === 0 && S.banca.length > 0;
  mkPon('bjF', S.fichas); mkPon('bjPico', S.pico);
  $('#bjCons').textContent = `💡 Consejo: ${consejoOn ? 'sí' : 'no'}`;
  $('#bjBanca').innerHTML = filaCartas(S.banca, prev.banca, { oculta2: jugando || bloqueo && false, esBanca: true, inicial });
  $('#bjTB').textContent = !S.banca.length ? '' : jugando ? String(BJ.valor(S.banca[0])) : bloqueo ? '…' : totTxt(S.banca);
  $('#bjManos').innerHTML = S.manos.map((h, i) => {
    const act = S.fase === 'jugador' && i === S.act, fin = S.fase === 'fin' && !bloqueo;
    return `<div class="mano ${act ? 'act' : ''} ${fin && h.res === 'bj' ? 'bj' : ''}"><div class="bjrow">${filaCartas(h.c, prev.manos[i] ?? 0, { inicial })}</div>
      <span class="bjb">${totTxt(h.c)}</span><span class="bjb apu">🪙 ${h.ap}</span>${fin && h.res ? `<span class="bjb ${h.res === 'bj' ? 'bj' : h.res}">${NOMBRE_RES[h.res]} ${signo(netoMano(h))}</span>` : ''}</div>`;
  }).join('');
  prev = { banca: S.banca.length, manos: S.manos.map(h => h.c.length) };
  const m = $('#bjMsg');
  if (S.fase === 'apuesta') m.textContent = S.fichas < BJ.APUESTA_MIN ? 'Te has quedado sin fichas' : S.barajado ? 'Se ha barajado el zapato · haz tu apuesta' : 'Haz tu apuesta';
  else if (S.fase === 'seguro') m.textContent = 'La banca enseña un as';
  else if (S.fase === 'jugador') m.textContent = S.manos.length > 1 ? `Mano ${S.act + 1} de ${S.manos.length}` : 'Tu turno';
  else if (bloqueo) m.textContent = 'La banca juega…';
  else { const r = S.resultado, bj = S.manos.find(h => h.res === 'bj'); m.textContent = bj ? `🎉 ¡BLACKJACK! Cobras 3 a 2: ${signo(netoMano(bj))} fichas` : r.texto === 'victoria' ? `¡Ganas ${r.neto} fichas!` : r.texto === 'derrota' ? `Pierdes ${-r.neto} fichas` : 'Empate: recuperas tu apuesta'; }
  pintarCuenta();
  panel();
}
function panel() {
  const p = $('#bjPanel'), c = BJ.consejo(S);
  if (bloqueo) { p.innerHTML = ''; return; }
  if (S.fase === 'apuesta') {
    if (S.fichas < BJ.APUESTA_MIN) { p.innerHTML = '<div class="mk mka"><button class="btn on" data-ac="recargar">Recargar 1000 fichas</button></div>'; return; }
    if (!apAbierto) p.innerHTML = `<div class="note" style="text-align:center">Victoria normal: <b>+100 %</b> de la apuesta · Blackjack (A + 10, J, Q o K): <b>+150 %</b></div>
      <div class="mk mka"><button class="btn" data-ac="apabrir"><b class="ic">🪙</b><small>Apuesta ${S.apuesta || 'mín. ' + BJ.APUESTA_MIN}</small></button><button class="btn on" data-ac="repartir" ${S.apuesta < BJ.APUESTA_MIN ? 'disabled' : ''}>▶️ Repartir</button></div>`;
    else p.innerHTML = `<div class="apcant"><span>Apuesta</span><b>${S.apuesta}</b><span>mín. ${BJ.APUESTA_MIN} · máx. ${S.fichas}</span></div>
      <div class="apchips" role="group" aria-label="Fichas">${BJ.FICHAS.map(f => `<button type="button" class="chip c${f}" data-ch="${f}" ${S.apuesta + f > S.fichas ? 'disabled' : ''} aria-label="Añadir ${f} fichas">${f}</button>`).join('')}</div>
      <div class="mk mka"><button class="btn" data-ac="borrar">⌫ Borrar</button><button class="btn" data-ac="todo" ${S.fichas ? '' : 'disabled'}>🔥 Todo</button></div>
      <div class="mk mka"><button class="btn" data-ac="apcerrar">↩️ Volver</button><button class="btn go" data-ac="repartir" style="grid-column:span 2" ${S.apuesta < BJ.APUESTA_MIN ? 'disabled' : ''}>▶️ Repartir ${S.apuesta}</button></div>`;
  } else if (S.fase === 'seguro') {
    const coste = Math.floor(S.manos[0].ap / 2);
    p.innerHTML = `<div class="bjtip">¿Quieres seguro? Cuesta 🪙 ${coste} y paga 2 a 1 si la banca tiene blackjack.${consejoOn ? `<br>💡 ${BJ.consejoSeguro()}` : ''}</div>
      <div class="mk mka"><button class="btn" data-ac="seg-no">No, gracias</button><button class="btn on" data-ac="seg-si" ${S.fichas < coste ? 'disabled' : ''}>Sí, seguro</button></div>`;
  } else if (S.fase === 'jugador') {
    const ok = BJ.acciones(S), B = (a, t) => `<button class="btn ${consejoOn && c && c.accion === a ? 'on' : ''}" data-ac="${a}" ${ok[a] ? '' : 'disabled'}>${t}</button>`;
    p.innerHTML = `${consejoOn && c ? `<div class="bjtip">💡 ${c.texto}</div>` : ''}<div class="bjact mk mka">${B('pedir', 'Pedir')}${B('plantarse', 'Plantarse')}${B('doblar', 'Doblar')}${B('dividir', 'Dividir')}${B('rendirse', 'Rendirse')}</div>`;
  } else p.innerHTML = '<div class="mk mka"><button class="btn on" data-ac="siguiente">Siguiente mano</button></div>';
}
async function tras(prevFase) {            // animación de la banca y registro de resultados
  const nuevasBanca = Math.max(0, S.banca.length - prev.banca);
  if (prevFase !== 'fin' && S.fase === 'fin') {
    bloqueo = nuevasBanca > 0; pintar();
    if (bloqueo) { await esperar(nuevasBanca * 450 + 600); if (!S) return; bloqueo = false; }
    if (regRonda !== S.ronda) {
      regRonda = S.ronda; const r = S.resultado;
      api.registrar({ res: r.texto === 'victoria' ? 'victoria' : r.texto === 'derrota' ? 'derrota' : 'tablas', silencio: true });
      if (S.fichas < BJ.APUESTA_MIN) api.final('derrota');
      api.sonido(r.texto === 'victoria' ? 'ganar' : r.texto === 'derrota' ? 'perder' : 'ok'); if (r.texto === 'victoria') api.vibrar(S.manos.some(h => h.res === 'bj') ? [60, 40, 60, 40, 120] : [40, 30, 40]);
    }
  }
  pintar(); guardar();
}
function clic(e) {
  const b = e.target.closest('button'); if (!b || !S || bloqueo) return;
  const f = S.fase, d = b.dataset;
  if (d.ch) { BJ.apostar(S, +d.ch); api.sonido('click'); return pintar(); }
  const ac = d.ac;
  if (ac === 'aspecto') return asp.abrir(); if (ac === 'reglas') return reglas(); if (ac === 'consejo') return alternarConsejo(); if (ac === 'contar') return alternarContar();
  if (ac === 'apabrir') { apAbierto = true; return pintar(); }
  if (ac === 'apcerrar') { apAbierto = false; return pintar(); }
  if (ac === 'borrar') { BJ.apostar(S, 0); return pintar(); }
  if (ac === 'todo') { S.apuesta = S.fichas; return pintar(); }
  if (ac === 'recargar') { BJ.recargar(S); api.registrar({ res: 'derrota' }); return tras(f); }
  if (ac === 'repartir') { if (BJ.repartir(S)) { apAbierto = false; api.sonido('mover'); tras(f); } return; }
  if (ac === 'seg-si' || ac === 'seg-no') { BJ.seguro(S, ac === 'seg-si'); return tras(f); }
  if (ac === 'siguiente') { BJ.nuevaRonda(S); prev = { banca: 0, manos: [] }; return tras(f); }
  if (['pedir', 'plantarse', 'doblar', 'dividir', 'rendirse'].includes(ac)) { if (BJ.accion(S, ac)) { api.sonido('mover'); tras(f); } }
}
function reglas() {
  api.modal('BlackJack', `<ul><li>Suma más que la banca sin pasarte de <b>21</b>. Las figuras valen 10 y el as 1 u 11.</li>
    <li>Un <b>blackjack</b> (as + 10, J, Q o K con tus dos primeras cartas) paga <b>3 a 2: ganas el 150 % de tu apuesta</b>, mientras que una victoria normal paga el 100 %. Un 21 conseguido con tres o más cartas, o tras dividir, es una victoria normal. La banca se planta con 17 (también con 17 blando) y juega con 6 barajas.</li>
    <li><b>Doblar</b>: duplicas la apuesta y recibes una sola carta. <b>Dividir</b>: con dos cartas de igual valor haces dos manos (hasta 4; con ases solo una carta más por mano).</li>
    <li><b>Rendirse</b>: recuperas la mitad de la apuesta (solo con las dos primeras cartas). <b>Seguro</b>: si la banca enseña un as, apuestas media apuesta a que tiene blackjack.</li>
    <li>💡 El <b>consejo</b> te dice la jugada de la estrategia básica; jugando así la ventaja de la casa baja a menos de un 0,5 %.</li>
    <li>Las fichas son ficticias y se guardan. Si te quedas sin ellas, puedes recargar.</li>
    <li>🧮 <b>Contador de cartas Hi-Lo</b> (para aprender): cada 2-6 que sale suma +1, cada 7-9 vale 0 y cada 10, figura o as resta 1. La <b>cuenta real</b> es la cuenta dividida entre las barajas que quedan: con +2 o más el zapato favorece al jugador (más blackjacks), y con valores negativos a la banca. Cuando el zapato llega al corte se baraja y la cuenta vuelve a 0. Pruébalo: intenta llevar la cuenta de cabeza y compara.</li></ul>`);
}
