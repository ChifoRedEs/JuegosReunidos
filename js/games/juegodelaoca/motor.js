// Motor del Juego de la Oca (reglas clásicas españolas). Sin DOM, probable con Node.
// Casillas 1..63 (0 = salida). Cada tirada devuelve el camino recorrido y los «eventos» para que la vista los anime.
export const OCAS = [5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59];
export const FIN = 63;
export const CASILLAS = {
  6: { tipo: 'puente', nombre: 'Puente', ico: '🌉' }, 12: { tipo: 'puente', nombre: 'Puente', ico: '🌉' },
  19: { tipo: 'posada', nombre: 'Posada', ico: '🏨' }, 31: { tipo: 'pozo', nombre: 'Pozo', ico: '🕳️' },
  42: { tipo: 'laberinto', nombre: 'Laberinto', ico: '🌀' }, 56: { tipo: 'carcel', nombre: 'Cárcel', ico: '⛓️' },
  26: { tipo: 'dados', nombre: 'Dados', ico: '🎲' }, 53: { tipo: 'dados', nombre: 'Dados', ico: '🎲' },
  58: { tipo: 'muerte', nombre: 'Muerte', ico: '💀' }, 63: { tipo: 'fin', nombre: 'Jardín de la Oca', ico: '🏁' },
};
OCAS.forEach(n => { CASILLAS[n] = { tipo: 'oca', nombre: 'Oca', ico: '🦢' }; });
export const COLORES = ['#E0243A', '#2F6BFF', '#12A05C', '#F2B600'];
export const NOMBRES_COLOR = ['Roja', 'Azul', 'Verde', 'Amarilla'];
const PIERDE = { posada: 1, carcel: 2 };

export function crear({ jugadores, dados = 1, pozo = 'rescate' }) {
  return { dados: dados === 2 ? 2 : 1, pozo: pozo === 'turnos' ? 'turnos' : 'rescate', turno: 0, fase: 'tirar', ganador: -1, nTurno: 1, ultima: null, log: [],
    jug: jugadores.slice(0, 4).map((j, k) => ({ nombre: String(j.nombre).slice(0, 14) || `Jugador ${k + 1}`, cpu: !!j.cpu, color: j.color ?? k, pos: 0, pierde: 0, pozo: false, tiradas: 0 })) };
}
const v = (J, el, tu) => (J.nombre === 'Tú' ? tu : el);          // «CPU saca» / «Tú sacas»
const log = (S, t) => { S.log.unshift(t); if (S.log.length > 7) S.log.length = 7; };
const nombre = (S, j) => S.jug[j].nombre;
// Siguiente jugador que puede tirar (los que pierden turno lo van consumiendo; los del pozo esperan rescate)
function pasarTurno(S) {
  for (let vuelta = 0; vuelta < 50; vuelta++) {
    S.turno = (S.turno + 1) % S.jug.length; S.nTurno++;
    const J = S.jug[S.turno];
    if (J.pozo) { log(S, `${J.nombre} ${v(J, 'sigue', 'sigues')} en el pozo.`); continue; }
    if (J.pierde > 0) { J.pierde--; log(S, `${J.nombre} ${v(J, 'pierde', 'pierdes')} el turno${J.pierde ? ` (${v(J, 'le', 'te')} queda${J.pierde > 1 ? 'n' : ''} ${J.pierde})` : ''}.`); continue; }
    return;
  }
}
// tirada: valores de los dados (opcional, para pruebas). Devuelve { dados, camino, eventos, otra, fin }
export function tirar(S, valores) {
  if (S.fase !== 'tirar') return null;
  const j = S.turno, J = S.jug[j], d = valores || Array.from({ length: S.dados }, () => 1 + Math.floor(Math.random() * 6));
  const suma = d.reduce((a, b) => a + b, 0), camino = [], eventos = [];
  let pos = J.pos, otra = false;
  J.tiradas++;
  // primera tirada con dos dados: 6+3 → 26, 5+4 → 53
  if (S.dados === 2 && J.tiradas === 1 && J.pos === 0 && (has(d, 6, 3) || has(d, 5, 4))) {
    const a = has(d, 6, 3) ? 26 : 53; for (let k = 1; k <= suma; k++) camino.push(k);
    eventos.push({ tipo: 'dados', de: suma, a, texto: `¡${d.join(' y ')} en la primera tirada! Va directa a la ${a}.` }); pos = a;
  } else {
    // avanzar casilla a casilla, rebotando si se pasa de la 63
    let dir = 1;
    for (let k = 0; k < suma; k++) { if (pos === FIN) dir = -1; pos += dir; camino.push(pos); }
    if (dir === -1) eventos.push({ tipo: 'rebote', de: FIN, a: pos, texto: `Se pasa de la 63 y rebota hasta la ${pos}.` });
  }
  // efecto de la casilla (puede encadenar: rebote → oca, etc.)
  for (let g = 0; g < 1; g++) {                            // una sola casilla especial por tirada
    const c = CASILLAS[pos]; if (!c) break;
    if (c.tipo === 'oca' && !eventos.some(e => e.tipo === 'oca' && e.de === pos)) {
      const sig = OCAS.find(n => n > pos) ?? FIN; eventos.push({ tipo: 'oca', de: pos, a: sig, texto: sig === FIN ? '¡De oca a oca… y al jardín de la Oca!' : 'De oca a oca y tiro porque me toca.' }); pos = sig; otra = sig !== FIN; break;
    }
    if (c.tipo === 'puente' && !eventos.some(e => e.tipo === 'puente')) { const a = pos === 6 ? 12 : 6; eventos.push({ tipo: 'puente', de: pos, a, texto: 'De puente a puente y tiro porque me lleva la corriente.' }); pos = a; otra = true; break; }
    if (c.tipo === 'dados' && !eventos.some(e => e.tipo === 'dados')) { const a = pos === 26 ? 53 : 26; eventos.push({ tipo: 'dados', de: pos, a, texto: 'De dado a dado y tiro porque me ha tocado.' }); pos = a; otra = true; break; }
    if (c.tipo === 'laberinto') { eventos.push({ tipo: 'laberinto', de: 42, a: 30, texto: '¡Laberinto! Vuelve a la casilla 30.' }); pos = 30; break; }
    if (c.tipo === 'muerte') { eventos.push({ tipo: 'muerte', de: 58, a: 1, texto: '¡La muerte! Vuelve a empezar desde la casilla 1.' }); pos = 1; break; }
    if (c.tipo === 'posada' || c.tipo === 'carcel') { J.pierde = PIERDE[c.tipo]; eventos.push({ tipo: c.tipo, de: pos, a: pos, texto: c.tipo === 'posada' ? 'Se queda en la posada: pierde 1 turno.' : '¡A la cárcel! Pierde 2 turnos.' }); break; }
    if (c.tipo === 'pozo') {
      if (S.pozo === 'turnos') { J.pierde = 2; eventos.push({ tipo: 'pozo', de: 31, a: 31, texto: 'Cae en el pozo: pierde 2 turnos.' }); }
      else {
        const otro = S.jug.findIndex((x, k) => k !== j && x.pozo);
        J.pozo = true; eventos.push({ tipo: 'pozo', de: 31, a: 31, texto: otro >= 0 ? `Cae en el pozo y rescata a ${nombre(S, otro)}.` : 'Cae en el pozo: no saldrá hasta que otro jugador caiga y lo rescate.' });
        if (otro >= 0) S.jug[otro].pozo = false;
      }
      break;
    }
    break;
  }
  J.pos = pos;
  S.ultima = { j, dados: d, de: camino.length ? camino[0] - 1 : J.pos, a: pos };
  log(S, `${J.nombre} ${v(J, 'saca', 'sacas')} ${d.join(' + ')}${d.length > 1 ? ` = ${suma}` : ''} → casilla ${pos}.${eventos.length ? ' ' + eventos[eventos.length - 1].texto : ''}`);
  if (pos === FIN) { S.fase = 'fin'; S.ganador = j; log(S, `🏆 ¡${J.nombre} ${v(J, 'llega', 'llegas')} al jardín de la Oca y ${v(J, 'gana', 'ganas')}!`); return { dados: d, camino, eventos, otra: false, fin: true }; }
  if (otra) log(S, `${J.nombre} ${v(J, 'vuelve', 'vuelves')} a tirar.`); else pasarTurno(S);
  return { dados: d, camino, eventos, otra, fin: false };
}
const has = (d, a, b) => d.length === 2 && ((d[0] === a && d[1] === b) || (d[0] === b && d[1] === a));

export function validar(d) {
  if (!d || typeof d !== 'object' || ![1, 2].includes(d.dados) || !['rescate', 'turnos'].includes(d.pozo) || !Array.isArray(d.jug) || d.jug.length < 2 || d.jug.length > 4) return null;
  const ent = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  const jug = [];
  for (const j of d.jug) { if (!j || typeof j.nombre !== 'string' || !ent(j.pos, 0, 63) || !ent(j.pierde, 0, 3) || !ent(j.color, 0, 3) || !ent(j.tiradas, 0, 99999)) return null; jug.push({ nombre: j.nombre.slice(0, 14), cpu: !!j.cpu, color: j.color, pos: j.pos, pierde: j.pierde, pozo: !!j.pozo && j.pos === 31, tiradas: j.tiradas }); }
  if (!['tirar', 'fin'].includes(d.fase) || !ent(d.turno, 0, jug.length - 1) || !ent(d.ganador, -1, jug.length - 1)) return null;
  return { dados: d.dados, pozo: d.pozo, turno: d.turno, fase: d.fase, ganador: d.ganador, nTurno: ent(d.nTurno, 1, 999999) ? d.nTurno : 1, jug,
    ultima: d.ultima && ent(d.ultima.j, 0, jug.length - 1) && Array.isArray(d.ultima.dados) && d.ultima.dados.every(v => ent(v, 1, 6)) ? { j: d.ultima.j, dados: d.ultima.dados.slice(0, 2), de: ent(d.ultima.de, 0, 63) ? d.ultima.de : 0, a: ent(d.ultima.a, 0, 63) ? d.ultima.a : 0 } : null,
    log: Array.isArray(d.log) ? d.log.filter(x => typeof x === 'string').slice(0, 7).map(x => x.slice(0, 160)) : [] };
}

// Tablero rectangular 7 columnas × 10 filas. ESPIRAL[casilla] = [fila de pantalla (0 = arriba), columna]. 0 = salida (abajo a la izquierda).
// Zigzag inicial de 3 filas, vuelta exterior por la derecha, arriba y la izquierda, vuelta interior, y la 63 junto al jardín del centro.
export const COLS = 7, FILAS = 10;
export const ESPIRAL = (() => {
  const r = [];                                            // coordenadas (fila desde abajo, columna)
  for (let c = 0; c <= 6; c++) r.push([0, c]);             // 0..6
  for (let c = 6; c >= 0; c--) r.push([1, c]);             // 7..13
  for (let c = 0; c <= 6; c++) r.push([2, c]);             // 14..20
  for (let f = 3; f <= 9; f++) r.push([f, 6]);             // 21..27  sube por la derecha
  for (let c = 5; c >= 0; c--) r.push([9, c]);             // 28..33  cruza por arriba
  for (let f = 8; f >= 3; f--) r.push([f, 0]);             // 34..39  baja por la izquierda
  for (let c = 1; c <= 5; c++) r.push([3, c]);             // 40..44
  for (let f = 4; f <= 8; f++) r.push([f, 5]);             // 45..49
  for (let c = 4; c >= 1; c--) r.push([8, c]);             // 50..53
  for (let f = 7; f >= 4; f--) r.push([f, 1]);             // 54..57
  for (let c = 2; c <= 4; c++) r.push([4, c]);             // 58..60  hacia la derecha
  r.push([5, 4], [6, 4], [7, 4]);                          // 61, 62, 63  sube junto al jardín
  return r.map(([f, c]) => [FILAS - 1 - f, c]);
})();
// Jardín con el lago (no es casilla): 2 columnas × 3 filas en el centro, a la izquierda de la 62 y la 63
export const JARDIN = { fila: 2, col: 2, filas: 3, cols: 2 };

// Imagen de cada casilla especial (img/oca/<archivo>.webp). Las ocas y los puentes/dados alternan variantes.
export const IMG_OCA = { oca: 'oca1', puente: 'puente1', posada: 'posada', pozo: 'pozo', laberinto: 'laberinto', carcel: 'carcel', dados: 'dados1', muerte: 'muerte', fin: 'jardin', salida: 'salida', rebote: 'rebote' };
export function imgCasilla(n) {
  if (n === 0) return 'salida'; const k = CASILLAS[n]; if (!k) return null;
  if (k.tipo === 'oca') return 'oca' + (1 + OCAS.indexOf(n) % 3);
  if (k.tipo === 'puente') return n === 6 ? 'puente1' : 'puente2';
  if (k.tipo === 'dados') return n === 26 ? 'dados1' : 'dados2';
  return IMG_OCA[k.tipo];
}
export const REGLA = { oca: '«De oca a oca y tiro porque me toca»: saltas a la siguiente oca y vuelves a tirar.', puente: '«De puente a puente y tiro porque me lleva la corriente»: saltas al otro puente (6 ↔ 12) y vuelves a tirar.',
  dados: '«De dado a dado y tiro porque me ha tocado»: saltas al otro dado (26 ↔ 53) y vuelves a tirar.', posada: 'Te quedas en la posada: pierdes 1 turno.', carcel: '¡A la cárcel! Pierdes 2 turnos.',
  pozo: 'Caes en el pozo: no sales hasta que otro jugador caiga y te rescate (o pierdes 2 turnos, según la opción elegida).', laberinto: 'Te pierdes en el laberinto: vuelves a la casilla 30.', muerte: '¡La muerte! Vuelves a la casilla 1.',
  fin: 'La meta. Hay que llegar exactamente a la 63; si te pasas, rebotas hacia atrás lo que sobre.', salida: 'Aquí empieza el viaje: todas las fichas salen de esta casilla.', rebote: 'Si te pasas de la 63, rebotas hacia atrás lo que sobre.' };
