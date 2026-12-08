// Menú de apuestas común de Texas Hold'em y Póker Cubierto (3.144): «cajón».
// Cerrado: tres tarjetas (Retirarse · Pasar/Igualar · Subir…). Abierto: cantidad, fichas, atajos (½ bote, Bote, All-in, Borrar) y confirmar.
export const FICHAS = [5, 10, 50, 100, 500];
// o: { L (legal), subir, abierto, rotulo ('Subir a' | 'Apostar' | 'Abrir con'), verbo ('Subir' | 'Apostar' | 'Abrir'), stack }
export function apuestaHtml(o) {
  const { L, subir, abierto, rotulo, verbo, stack } = o;
  if (!abierto || !L.subir) {
    return `<div class="mk mka"><button class="btn danger" data-act="fold">🏳️ Retirarse</button>${L.pasar ? '<button class="btn" data-act="check">✅ Pasar</button>' : `<button class="btn" data-act="call">✅ ${L.llamar >= stack ? 'All-in ' : 'Igualar '}${L.llamar}</button>`}${L.subir ? `<button class="btn go" data-ac="apabrir">⬆️ ${verbo}…</button>` : ''}</div>`;
  }
  const tope = subir >= L.maxTo;
  return `<div class="apcant"><span>${rotulo}</span><b>${subir}</b><span>mín. ${L.minTo} · máx. ${L.maxTo}</span></div>
    <div class="apchips" role="group" aria-label="Fichas">${FICHAS.map(f => `<button type="button" class="chip c${f}" data-ch="${f}" ${subir + f > L.maxTo ? 'disabled' : ''} aria-label="Añadir ${f} fichas">${f}</button>`).join('')}</div>
    <div class="mk mka"><button class="btn" data-pre="0.5">½ bote</button><button class="btn" data-pre="1">Bote</button><button class="btn" data-pre="max">🔥 All-in</button><button class="btn" data-ac="apborrar">⌫ Borrar</button></div>
    <div class="mk mka"><button class="btn" data-ac="apcerrar">↩️ Volver</button><button class="btn go" data-act="raise" style="grid-column:span 2">⬆️ ${tope ? 'All-in' : verbo} ${subir}</button></div>`;
}
// Gestiona los toques del cajón. Devuelve true si lo ha tratado. e: {subir, abierto} se modifican en `est`.
export function apuestaClic(d, est, L) {
  if (d.ch) { est.subir = Math.min(L.maxTo, est.subir + +d.ch); return true; }
  if (d.ac === 'apabrir') { est.abierto = true; est.subir = L.minTo; return true; }
  if (d.ac === 'apcerrar') { est.abierto = false; return true; }
  if (d.ac === 'apborrar') { est.subir = L.minTo; return true; }
  return false;
}
