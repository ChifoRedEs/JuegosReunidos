// Motor de Pasaporte (antes Trivia Quesitos) para 2-4 jugadores (sin DOM, probable con Node).
// Tablero ovalado = grafo de 61 nodos: anillo de 36 casillas (0..35; cada 6: [sello, normal, normal, vuelo directo, normal, normal]),
// 6 radios (36..59, de fuera hacia dentro): los dos verticales (k=0 y 3) de 6 casillas y los cuatro oblicuos de 3; y el centro (60).
// Reglas: sacas un dado y eliges a cuál de las casillas alcanzables vas (los radios son atajos que cruzan el tablero);
// respondes la pregunta de la casilla; si aciertas sigues tirando; en la casilla de sello ganas el sello de esa categoría;
// con los 6 sellos vas al centro y juegas la ronda final: una pregunta de cada categoría seguidas y sin fallar.
import { BLOQUES, analizar, claveTexto, enmascarar } from '../../core/definiciones.js';
import { shuffle, rnd } from '../../core/dom.js';
import { CLASICAS } from './clasicas.js';
// De dónde salen las preguntas: definiciones (adivina el término), clásicas (preguntas tipo test) o mezcla de las dos
export const BANCOS = { def: 'Definiciones', cla: 'Clásicas', mix: 'Mezcla' };

export const NIVEL = { facil: { nombre: 'Fácil', p: .38 }, medio: { nombre: 'Medio', p: .58 }, dificil: { nombre: 'Difícil', p: .78 } };
// Con «Mezcla», cuanto más difícil el nivel, menos preguntas clásicas (más básicas) y más definiciones
const PCLA = { facil: .65, medio: .5, dificil: .3 };
export const COLORES_J = ['#FF4757', '#2F6BFF', '#12B76A', '#FFB400'];
// 6 categorías de viaje, reutilizando los bancos de preguntas existentes (el orden es el de BLOQUES para no romper partidas guardadas)
const NOMBRES = { geo: ['Viajes y Destinos', '🧭'], his: ['Cuentos y Monumentos', '🏰'], cie: ['Naturaleza y Cultura', '🌿'], art: ['Relatos y Museos', '🖼️'], esp: ['Folklore y Tradiciones', '🎭'], dep: ['Curiosidades del Mundo', '🎈'] };
export const CATS = ['geo', 'his', 'cie', 'art', 'esp', 'dep'].map(id => { const b = BLOQUES.find(x => x.id === id); return { ...b, nombre: NOMBRES[id][0], icono: NOMBRES[id][1] }; });
export const categorias = (n = 6) => CATS.slice(0, n);
export const ANILLO = 36, CENTRO = 60, NODOS = 61;
export const RAMAS = [6, 3, 3, 6, 3, 3], INI = [36, 42, 45, 48, 54, 57];   // casillas de cada radio y primer nodo de cada uno
export const ramaDe = i => { let k = 5; while (INI[k] > i) k--; return { k, j: i - INI[k], m: RAMAS[k] }; };
export function vecinos(i) {
  if (i < ANILLO) return [(i + 35) % 36, (i + 1) % 36, ...(i % 6 === 0 ? [INI[i / 6]] : [])];
  if (i === CENTRO) return [0, 1, 2, 3, 4, 5].map(k => INI[k] + RAMAS[k] - 1);
  const { k, j, m } = ramaDe(i);
  return [j === 0 ? k * 6 : i - 1, j === m - 1 ? CENTRO : i + 1];
}
// Casillas a las que puede llegar con un dado de d: caminos de exactamente d pasos sin dar media vuelta; el centro solo se cruza
export function alcanzables(pos, d) {
  const res = new Set();
  const dfs = (n, prev, resto) => {
    if (resto === 0) { if (n !== CENTRO && n !== pos) res.add(n); return; }
    for (const v of vecinos(n)) if (v !== prev) dfs(v, n, resto - 1);
  };
  dfs(pos, -1, d); return [...res].sort((a, b) => a - b);
}
export function casilla(S, i) {
  if (i === CENTRO) return { tipo: 'centro', cat: -1 };
  if (i >= ANILLO) { const { k, j } = ramaDe(i); return { tipo: 'normal', cat: (k + j + 1) % S.nCat }; }
  const r = i % 6, b = i / 6 | 0;
  if (r === 0) return { tipo: 'sello', cat: b % S.nCat };
  if (r === 3) return { tipo: 'repite', cat: -1 };
  const k = b * 4 + (r === 1 ? 0 : r === 2 ? 1 : r === 4 ? 2 : 3);
  return { tipo: 'normal', cat: k % S.nCat };
}
export function crear(cfg) {
  const js = cfg.jugadores.slice(0, 4), N = NODOS, SALIDAS = { 2: [3, 21], 3: [3, 15, 27], 4: [3, 15, 21, 33] }[js.length] || [3, 21];
  return { v: 2, nCat: cfg.nCat, modo: cfg.modo, nivel: cfg.nivel, N, banco: BANCOS[cfg.banco] ? cfg.banco : 'def', usadasC: Object.fromEntries(CATS.map(b => [b.id, []])),
    jug: js.map((j, k) => ({ nombre: j.nombre, cpu: !!j.cpu, pos: SALIDAS[k], q: Array(cfg.nCat).fill(false), centro: false, final: [], pericia: Array.from({ length: cfg.nCat }, () => Math.max(.08, Math.min(.95, NIVEL[cfg.nivel].p + (Math.random() - .5) * .3))) })),
    turno: 0, fase: 'tirar', dado: 0, destinos: [], pregunta: null, usadas: Object.fromEntries(CATS.map(b => [b.id, []])), ganador: -1, ronda: 1, log: ['¡Empieza la partida!'], aciertos: js.map(() => 0), fallos: js.map(() => 0) };
}
const log = (S, t) => { S.log.unshift(t); if (S.log.length > 6) S.log.length = 6; };
export const jugador = S => S.jug[S.turno];

export function tirar(S, v = 1 + rnd(6)) {
  if (S.fase !== 'tirar') return false;
  const p = jugador(S);
  if (p.centro) { p.final = []; log(S, `${p.nombre} empieza la ronda final en el centro.`); preguntar(S, siguienteFinal(S, p), true); return true; }
  S.dado = v; S.destinos = alcanzables(p.pos, v); S.fase = 'mover'; log(S, `${p.nombre} saca un ${v}.`); return true;
}
export function mover(S, nodo) {                          // nodo: una de las casillas de S.destinos
  if (S.fase !== 'mover' || !S.destinos.includes(nodo)) return false;
  const p = jugador(S); p.pos = nodo; S.destinos = [];
  const c = casilla(S, p.pos);
  if (c.tipo === 'repite') { S.fase = 'tirar'; log(S, `${p.nombre} cae en «vuelo directo»: tira otra vez.`); return true; }
  preguntar(S, c.cat, false); return true;
}
// Ronda final: categorías que aún le faltan por acertar en este intento (en orden aleatorio)
export const faltanFinal = (S, p = jugador(S)) => Array.from({ length: S.nCat }, (_, k) => k).filter(k => !p.final.includes(k));
function siguienteFinal(S, p) { const f = faltanFinal(S, p); return f[rnd(f.length)]; }
// Pregunta clásica: el texto es la pregunta y las opciones vienen del banco (la correcta es la primera)
function preguntaClasica(S, cat, final) {
  const bl = CATS[cat], lista = CLASICAS[bl.id] || [], usadas = S.usadasC[bl.id] || (S.usadasC[bl.id] = []);
  let libres = lista.map((_, i) => i).filter(i => !usadas.includes(i)); if (!libres.length) { usadas.length = 0; libres = lista.map((_, i) => i); }
  const idx = elegirNivel(lista, libres, S.nivel); usadas.push(idx);
  S.pregunta = construirClasica(S.modo, cat, idx, final, null, S.nivel); S.fase = 'pregunta';
}
// «Forma» de una pregunta clásica: respuestas del mismo tipo (número / texto) y misma pregunta inicial («¿Quién…», «¿Cuántos…»)
const forma = q => (/^[\d.,\s]+[^a-záéíóúñ]{0,6}$/i.test(q[1]) ? 'n' : 't') + '|' + q[0].split(' ').slice(0, 5).join(' ').toLowerCase();
const normC = t => String(t).toLowerCase();
// Distractores: fácil = los 3 del banco; medio = 2 del banco + 1 de otra pregunta parecida; difícil = 1 del banco + 2 de otras parecidas
function distractoresClasica(lista, idx, ok, mal, nivel) {
  const extra = nivel === 'dificil' ? 2 : nivel === 'medio' ? 1 : 0; if (!extra) return mal;
  const f = forma(lista[idx]), usados = new Set([normC(ok), ...mal.map(normC)]);
  let cand = shuffle(lista.filter((q, i) => i !== idx && forma(q) === f).map(q => q[1]).filter(t => !usados.has(normC(t))));
  const nuevos = cand.slice(0, extra); if (!nuevos.length) return mal;
  return [...shuffle(mal).slice(0, 3 - nuevos.length), ...nuevos];
}
// Nivel de dificultad de cada pregunta clásica (6.º elemento; por defecto 1) y reparto según el nivel de la partida
const nivelQ = q => q[5] || 1;
const REPARTO = { facil: [.7, .3, 0], medio: [.25, .5, .25], dificil: [0, .3, .7] };
function elegirNivel(lista, libres, nivel) {
  const r = Math.random(), w = REPARTO[nivel] || REPARTO.medio, n = r < w[0] ? 1 : r < w[0] + w[1] ? 2 : 3;
  for (const k of [n, 2, 3, 1]) { const c = libres.filter(i => nivelQ(lista[i]) === k); if (c.length) return c[rnd(c.length)]; }
  return libres[rnd(libres.length)];
}
export function construirClasica(modo, cat, idx, final, opciones = null, nivel = 'medio') {
  const lista = CLASICAS[CATS[cat].id], [preg, ok, ...resto] = lista[idx], mal = resto.slice(0, 3);
  const opc = modo === 'opciones' ? (opciones || shuffle([ok, ...distractoresClasica(lista, idx, ok, mal, nivel)])) : null;
  return { fuente: 'c', cat, idx, tema: 'Pregunta', def: preg, resp: ok, principal: ok, opciones: opc, correcta: opc ? opc.indexOf(ok) : -1, final: !!final, respuesta: null, acierto: null };
}
export function preguntar(S, cat, final) {
  const hayC = (CLASICAS[CATS[cat].id] || []).length > 0;
  if (hayC && (S.banco === 'cla' || (S.banco === 'mix' && Math.random() < PCLA[S.nivel]))) return preguntaClasica(S, cat, final);
  const bl = CATS[cat], usadas = S.usadas[bl.id];
  let libres = bl.fichas.map((_, i) => i).filter(i => !usadas.includes(i)); if (!libres.length) { usadas.length = 0; libres = bl.fichas.map((_, i) => i); }
  const idx = libres[rnd(libres.length)]; usadas.push(idx);
  const [tema, def, resp] = bl.fichas[idx], { principal } = analizar(resp);
  let opciones = null, correcta = -1;
  if (S.modo === 'opciones') {
    const claves = new Set([claveTexto(principal)]), pool = bl.fichas.filter((f, i) => i !== idx).map(f => ({ tema: f[0], t: analizar(f[2]).principal }));
    const pal = t => t.split(/\s+/).length, parecido = x => Math.abs(x.t.length - principal.length) / Math.max(principal.length, 6) + Math.abs(pal(x.t) - pal(principal)) * .4;
    const ruido = S.nivel === 'dificil' ? .12 : .5, mismas = shuffle(pool.filter(x => x.tema === tema)), otras = shuffle(pool.filter(x => x.tema !== tema)), elegidas = [];
    // fácil: como siempre (primero del mismo tema, al azar); medio y difícil: los más parecidos en longitud y nº de palabras (y del mismo tema), con más o menos azar
    const orden = S.nivel === 'facil' ? [...mismas, ...otras] : pool.map(x => ({ x, v: parecido(x) + (x.tema === tema ? -.6 : 0) + Math.random() * ruido * 3 })).sort((a, b) => a.v - b.v).map(o => o.x);
    for (const x of orden) { const k = claveTexto(x.t); if (!claves.has(k) && x.t.length <= 42) { claves.add(k); elegidas.push(x.t); } if (elegidas.length === 3) break; }
    opciones = shuffle([principal, ...elegidas]); correcta = opciones.indexOf(principal);
  }
  S.pregunta = { fuente: 'd', cat, idx, tema, def: enmascarar(def, resp), resp, principal, opciones, correcta, final: !!final, respuesta: null, acierto: null };
  S.fase = 'pregunta';
}
const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
export function coincide(texto, resp) {
  const t = claveTexto(texto); if (!t) return false;
  return analizar(resp).variantes.some(v => { const k = claveTexto(v); if (!k) return false; if (k === t) return true; const tol = k.length >= 12 ? 2 : k.length >= 5 ? 1 : 0; return tol > 0 && lev(t, k) <= tol; });
}
export function responder(S, r) {                         // r: índice de opción (número), texto, o null = «no sé»
  if (S.fase !== 'pregunta') return false;
  const q = S.pregunta, p = jugador(S);
  q.respuesta = r; q.acierto = r == null ? false : S.modo === 'opciones' ? r === q.correcta : coincide(String(r), q.resp);
  S.fase = 'resultado';
  if (q.acierto) { S.aciertos[S.turno]++; log(S, `${p.nombre} acierta: ${q.principal}.`); } else { S.fallos[S.turno]++; log(S, `${p.nombre} falla. Era: ${q.principal}.`); }
  return true;
}
export function continuar(S) {
  if (S.fase !== 'resultado') return false;
  const q = S.pregunta, p = jugador(S);
  if (q.acierto) {
    if (q.final) {
      if (!p.final.includes(q.cat)) p.final.push(q.cat);
      if (p.final.length >= S.nCat) { S.ganador = S.turno; S.fase = 'fin'; log(S, `¡${p.nombre} acierta las ${S.nCat} preguntas finales y gana la partida!`); return true; }
      log(S, `${p.nombre} lleva ${p.final.length}/${S.nCat} en la ronda final.`);
      preguntar(S, siguienteFinal(S, p), true); return true;          // sigue sin tirar el dado: la siguiente categoría
    }
    const c = casilla(S, p.pos);
    if (c.tipo === 'sello' && !p.q[c.cat]) { p.q[c.cat] = true; log(S, `${p.nombre} sella el pasaporte en ${CATS[c.cat].nombre}.`); if (p.q.every(Boolean)) { p.centro = true; log(S, `${p.nombre} tiene los 6 sellos: ¡va al centro!`); } }
    S.fase = 'tirar'; S.pregunta = null;
  } else {
    if (q.final) { p.final = []; log(S, `${p.nombre} falla en la ronda final: lo intentará de nuevo en su próximo turno.`); }
    S.pregunta = null; S.turno = (S.turno + 1) % S.jug.length; if (S.turno === 0) S.ronda++; S.fase = 'tirar';
  }
  return true;
}
/* ---------- CPU ---------- */
export function cpuDestino(S) {
  const p = jugador(S);
  const val = pos => { const c = casilla(S, pos); return c.tipo === 'sello' ? (p.q[c.cat] ? 1 + p.pericia[c.cat] : 5 + p.pericia[c.cat]) : c.tipo === 'repite' ? 2.4 : 1 + p.pericia[c.cat]; };
  let mejor = S.destinos[0], mv = -1; for (const d of S.destinos) { const v = val(d) + Math.random() * .4; if (v > mv) { mv = v; mejor = d; } } return mejor;
}
export function cpuRespuesta(S) {
  const p = jugador(S), q = S.pregunta, sabe = Math.random() < p.pericia[q.cat];
  if (S.modo === 'opciones') { if (sabe) return q.correcta; const o = q.opciones.map((_, i) => i).filter(i => i !== q.correcta); return o[rnd(o.length)]; }
  return sabe ? q.principal : null;
}
/* ---------- validación del estado guardado ---------- */
export function validar(d) {
  if (!d || typeof d !== 'object' || d.v !== 2 || d.nCat !== 6 || !['opciones', 'escribir'].includes(d.modo) || !NIVEL[d.nivel] || !Array.isArray(d.jug) || d.jug.length < 2 || d.jug.length > 4) return null;
  const ent = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, N = NODOS;
  const jug = []; for (const p of d.jug) {
    if (!p || typeof p.nombre !== 'string' || !ent(p.pos, 0, N - 1) || !Array.isArray(p.q) || p.q.length !== d.nCat || !Array.isArray(p.pericia) || p.pericia.length !== d.nCat || !p.pericia.every(v => Number.isFinite(v) && v >= 0 && v <= 1)) return null;
    const fin = Array.isArray(p.final) ? [...new Set(p.final.filter(v => ent(v, 0, d.nCat - 1)))].slice(0, d.nCat - 1) : [];
    jug.push({ nombre: p.nombre.slice(0, 14), cpu: !!p.cpu, pos: p.pos, q: p.q.map(Boolean), centro: !!p.centro, final: p.centro ? fin : [], pericia: p.pericia.slice() });
  }
  if (!['tirar', 'mover', 'pregunta', 'resultado', 'fin'].includes(d.fase) || !ent(d.turno, 0, jug.length - 1) || !ent(d.dado, 0, 6) || !ent(d.ganador, -1, jug.length - 1)) return null;
  const destinos = Array.isArray(d.destinos) && d.destinos.every(v => ent(v, 0, N - 1)) ? d.destinos.slice() : [];
  if (d.fase === 'mover' && (!destinos.length || destinos.length > 40)) return null;
  let pregunta = null;
  if (d.fase === 'pregunta' || d.fase === 'resultado') {
    const q = d.pregunta; if (!q || !ent(q.cat, 0, d.nCat - 1) || !ent(q.idx, 0, 199)) return null;
    const opc = Array.isArray(q.opciones) && q.opciones.length === 4 && q.opciones.every(x => typeof x === 'string' && x.length < 120) ? q.opciones.slice() : null;
    if (d.modo === 'opciones' && (!opc || !ent(q.correcta, 0, 3))) return null;
    const resp = q.respuesta == null || ent(q.respuesta, 0, 3) || typeof q.respuesta === 'string' ? (typeof q.respuesta === 'string' ? q.respuesta.slice(0, 60) : q.respuesta) : null;
    if (q.fuente === 'c') {
      const lista = CLASICAS[CATS[q.cat].id] || []; if (!lista[q.idx]) return null;
      const ok = lista[q.idx][1]; const todas = new Set(lista.flatMap(x => x.slice(1, 5))); if (opc && !(opc.includes(ok) && opc.every(o => todas.has(o)))) return null;
      pregunta = { ...construirClasica(d.modo, q.cat, q.idx, q.final, opc, d.nivel), respuesta: resp, acierto: q.acierto == null ? null : !!q.acierto };
    }
  }
  if ((d.fase === 'pregunta' || d.fase === 'resultado') && !pregunta) {
    const q = d.pregunta; if (!ent(q.idx, 0, 49)) return null;
    const f = CATS[q.cat].fichas[q.idx]; if (!f) return null;
    const opc = Array.isArray(q.opciones) && q.opciones.length === 4 && q.opciones.every(x => typeof x === 'string' && x.length < 80) ? q.opciones.slice() : null;
    pregunta = { fuente: 'd', cat: q.cat, idx: q.idx, tema: f[0], def: enmascarar(f[1], f[2]), resp: f[2], principal: analizar(f[2]).principal, opciones: opc, correcta: opc ? q.correcta : -1, final: !!q.final, respuesta: q.respuesta == null || ent(q.respuesta, 0, 3) || typeof q.respuesta === 'string' ? (typeof q.respuesta === 'string' ? q.respuesta.slice(0, 60) : q.respuesta) : null, acierto: q.acierto == null ? null : !!q.acierto };
  }
  const usadas = {}, usadasC = {}; for (const b of CATS) { usadas[b.id] = d.usadas && Array.isArray(d.usadas[b.id]) ? d.usadas[b.id].filter(v => ent(v, 0, 49)) : []; usadasC[b.id] = d.usadasC && Array.isArray(d.usadasC[b.id]) ? d.usadasC[b.id].filter(v => ent(v, 0, 199)) : []; }
  const nums = a => (Array.isArray(a) && a.length === jug.length ? a.map(v => (ent(v, 0, 9999) ? v : 0)) : jug.map(() => 0));
  return { v: 2, nCat: d.nCat, modo: d.modo, nivel: d.nivel, N, banco: BANCOS[d.banco] ? d.banco : 'def', usadasC, jug, turno: d.turno, fase: d.fase, dado: d.dado, destinos, pregunta, usadas, ganador: d.ganador, ronda: ent(d.ronda, 1, 9999) ? d.ronda : 1, log: Array.isArray(d.log) ? d.log.filter(x => typeof x === 'string').slice(0, 6).map(x => x.slice(0, 160)) : [], aciertos: nums(d.aciertos), fallos: nums(d.fallos) };
}
