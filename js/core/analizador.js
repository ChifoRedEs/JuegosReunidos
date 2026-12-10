// Analizador común de los solitarios (Klondike lo lleva integrado; Carta Blanca, Spider y Mahjong usan este módulo).
// Una burbuja bajo el tablero dice si la partida todavía se puede ganar, y toca para ver el detalle.
// Un buscador de soluciones (Web Worker) recibe { id, S, ms } y responde { id, r: 'ganable' | 'cerrado' | 'incierto' }.
//
// Uso:  const an = crearAnalizador({ api, root, workerUrl, getS, ganada, texto });
//       HTML: an.html  (burbuja)  ·  an.nueva() al repartir  ·  an.antes() antes de cada jugada  ·  an.despues() tras ella
//       an.deshecho() tras deshacer  ·  an.destruir() al salir
import { $ } from './dom.js';

const ESTADOS = {
  calc: ['🔍', 'Analizando la partida…', 50, 'calc', '…'],
  ganable: ['🟢', 'Camino abierto · se puede ganar', 100, 'ok', '100 %'],
  cerrado: ['🔴', 'Camino cerrado · ya no se puede ganar', 0, 'mal', '0 %'],
  incierto: ['🟡', 'No está claro · no he encontrado solución a tiempo', 50, 'dud', '?'],
  gana: ['🏆', '¡Partida ganada!', 100, 'ok', '✔'],
  nd: ['⚪', 'Analizador no disponible en este navegador', 0, '', '–'],
};

export function crearAnalizador({ api, root, workerUrl, getS, ganada, ms = 3500, ayuda = '' }) {
  let worker = null, jobId = 0, estado = 'calc', pendiente = false, antesDe = null, ac = api.pref('anAc', null) || { b: 0, m: 0 };
  let feedback = '', tAn = null, sinWorker = false, pop = null, burbEstado = null, vivo = true;
  const id = 'anBurb' + Math.random().toString(36).slice(2, 6);
  const html = `<button type="button" class="klburb calc" id="${id}" data-an="1" aria-label="Abrir el analizador de la partida"></button>`;

  const guardarAc = () => { try { api.setPref('anAc', ac); } catch { /* sin guardado */ } };
  function pintar() {
    if (!vivo || !getS()) return;
    const E = ESTADOS[estado], b = document.getElementById(id);
    if (b) {
      b.className = 'klburb ' + E[3] + (burbEstado && burbEstado !== estado && estado !== 'calc' ? ' cambio' : '');
      b.innerHTML = `<span aria-hidden="true">${E[0]}</span><b>${E[4]}</b>`;
      b.setAttribute('aria-label', `Analizador: ${E[1]}. Toca para ver el detalle.`);
      if (estado !== 'calc') burbEstado = estado;
    }
    const el = pop && pop.querySelector('.klprob'); if (!el) return;
    const total = ac.b + ac.m, ok = total ? Math.round(ac.b / total * 100) : null;
    el.className = 'klprob ' + E[3];
    el.innerHTML = `<div class="kt"><b>${E[0]} ${E[1]}</b>${estado === 'ganable' || estado === 'cerrado' || estado === 'gana' ? `<span class="kp">${E[2]} %</span>` : ''}</div>
      <div class="kbar"><i style="width:${E[2]}%"></i></div>
      <div class="ks">${ok === null ? 'Acierto de tus jugadas: aún sin datos' : `Acierto de tus jugadas: <b>${ok} %</b> (${ac.b} de ${total} evaluadas)`}${feedback ? ` · ${feedback}` : ''}</div>`;
  }
  function resultado(r) {
    if (!vivo || !getS() || r.id !== jobId) return;
    estado = r.r;
    if (pendiente) {                                           // ¿la última jugada mantuvo abierto el camino?
      if (antesDe === 'ganable' && r.r === 'ganable') { ac.b++; feedback = '👍 Jugada acertada: el camino sigue abierto.'; }
      else if (antesDe === 'ganable' && r.r === 'cerrado') { ac.m++; feedback = '⚠️ Esa jugada cerró el camino. Prueba con ↶ Deshacer.'; if (!pop) api.aviso(feedback); }
      else if (antesDe === 'ganable' && r.r === 'incierto') feedback = '🤔 Ya no está tan claro que haya solución.';
      else feedback = '';
      pendiente = false; guardarAc();
    }
    pintar();
  }
  function analizar() {
    clearTimeout(tAn); jobId++;
    const S = getS(); if (!S) return;
    if (ganada(S)) { estado = 'gana'; pintar(); return; }
    estado = 'calc'; pintar();
    if (sinWorker) { estado = 'nd'; pintar(); return; }
    const mi = jobId;
    tAn = setTimeout(() => {
      if (!vivo || mi !== jobId || !getS()) return;
      try {
        if (worker) worker.terminate();
        worker = new Worker(workerUrl, { type: 'module' });
        worker.onmessage = e => resultado(e.data);
        worker.onerror = () => { sinWorker = true; estado = 'nd'; pintar(); };
        worker.postMessage({ id: mi, S: getS(), ms });
      } catch { sinWorker = true; estado = 'nd'; pintar(); }
    }, 300);
  }
  function abrir() {
    if (pop) return;
    pop = document.createElement('div'); pop.className = 'modal klpop cfg-modal'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'true');
    pop.innerHTML = `<div class="hoja cfg-auto"><div class="cfg-cab"><span class="cfg-eng" aria-hidden="true">🔍</span><div><h2>Analizador</h2></div></div>
      <div class="cfg-cuerpo"><div class="klprob calc" role="status" aria-live="polite"></div>
      <p class="note">Tras cada jugada se analiza si la partida todavía se puede ganar. Verde = hay solución; rojo = ya no se puede (prueba con ↶ Deshacer). «Acierto de tus jugadas» es el porcentaje de jugadas que mantuvieron el camino abierto.${ayuda ? ' ' + ayuda : ''}</p></div>
      <div class="bar cfg-pie"><button class="btn on" data-cerrar>Cerrar</button></div></div>`;
    pop.addEventListener('click', e => { if (e.target === pop || e.target.closest('[data-cerrar]')) cerrar(); });
    document.addEventListener('keydown', esc);
    document.body.append(pop); pintar();
  }
  function cerrar() { if (!pop) return; pop.remove(); pop = null; document.removeEventListener('keydown', esc); }
  function esc(e) { if (e.key === 'Escape') cerrar(); }
  const clic = e => { if (e.target.closest('[data-an]')) abrir(); };
  root.addEventListener('click', clic);

  return {
    html,
    nueva() { ac = { b: 0, m: 0 }; guardarAc(); feedback = ''; pendiente = false; antesDe = null; analizar(); },
    antes() { antesDe = estado; pendiente = true; feedback = ''; },
    despues() { analizar(); },
    deshecho() { pendiente = false; feedback = ''; analizar(); },
    cancelarPendiente() { pendiente = false; },
    pintar,
    iniciar() { analizar(); },
    destruir() { vivo = false; clearTimeout(tAn); if (worker) { worker.terminate(); worker = null; } cerrar(); root.removeEventListener('click', clic); },
  };
}
