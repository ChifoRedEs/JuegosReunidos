// Cumbre Blanca (juego «hotel» en el código) · datos del tablero y de los 8 hoteles (sin DOM).
// Juego propio de compra y construcción de hoteles de montaña: nombres, precios y tarifas propios.
// El tablero (7 × 13 casillas de 5:4, como Aeropuerto) tiene el lago helado de 3 × 3 en el centro y el Valle (salida) abajo.

export const COLORES_JUGADOR = ['#E0243A', '#2F6BFF', '#12A05C', '#F2B600'];
export const NOMBRES_COLOR = ['Rojo', 'Azul', 'Verde', 'Amarillo'];
export const FICHAS_DEF = ['moto-nieve', 'trineo-lobos', 'esquiador', 'snowrider'];   // figura de cada asiento por defecto (img/fichas/c)
export const IMG = n => `img/cumbre/${n}.webp`;

// ---------- reglas generales ----------
export const DINERO_INICIAL = 12000;
export const SALARIO = 2000;           // al cruzar la Taquilla de forfaits
export const PRECIO_MIN_PUJA = 100;
export const MAX_ENTRADAS = 8;         // tope de accesos por hotel
// Dado de permiso de obras (6 caras): 3 verdes (concedido), 1 rojo (alud, denegado), 1 «H» (cuadrilla gratis), 1 «×2» (temporal, doble coste)
export const DADO_PERMISO = ['verde', 'verde', 'verde', 'rojo', 'H', 'x2'];

// ---------- hoteles ----------
// edif: [{ c: coste, r: tarifa por noche una vez construido }] en orden (el primero es el edificio principal)
// inst: instalación de ocio, solo cuando el hotel está completo. Sin permiso de obras. img: nombre base de las imágenes (img/cumbre).
export const HOTELES = {
  fuji: { nombre: 'Casa del Esquiador', tierra: 1000, entrada: 100, edif: [{ c: 2200, r: 100 }, { c: 1400, r: 100 }, { c: 1400, r: 200 }], inst: { c: 500, r: 400 }, color: '#D0503A', img: 'casa' },
  boom: { nombre: 'Cabaña del Pastor', tierra: 500, entrada: 100, edif: [{ c: 1800, r: 400 }], inst: { c: 250, r: 600 }, color: '#8A5A34', img: 'cabana' },
  etoile: { nombre: 'Palacio Alpino', tierra: 3000, entrada: 250, edif: [{ c: 3300, r: 150 }, { c: 2200, r: 300 }, { c: 1800, r: 300 }, { c: 1800, r: 300 }, { c: 1800, r: 450 }], inst: { c: 4000, r: 750 }, color: '#C19A2E', img: 'palacio' },
  pres: { nombre: 'Torre de la Cumbre', tierra: 3500, entrada: 250, edif: [{ c: 5000, r: 200 }, { c: 3000, r: 400 }, { c: 2275, r: 600 }, { c: 1725, r: 800 }], inst: { c: 5000, r: 1200 }, color: '#5B7A96', img: 'torre' },
  royal: { nombre: 'Gran Chalé del Lago', tierra: 2500, entrada: 200, edif: [{ c: 3600, r: 150 }, { c: 2600, r: 300 }, { c: 1800, r: 300 }, { c: 1800, r: 450 }], inst: { c: 3000, r: 600 }, color: '#2D6FD1', img: 'chale' },
  waik: { nombre: 'Ladera del Sol', tierra: 2500, entrada: 200, edif: [{ c: 3500, r: 200 }, { c: 2500, r: 350 }, { c: 2500, r: 500 }, { c: 1725, r: 500 }, { c: 1725, r: 650 }], inst: { c: 2500, r: 1000 }, color: '#EC8A1C', img: 'ladera' },
  taj: { nombre: 'Posada del Abeto', tierra: 1500, entrada: 100, edif: [{ c: 2400, r: 100 }, { c: 1000, r: 100 }, { c: 500, r: 200 }], inst: { c: 1000, r: 300 }, color: '#2F6F4E', img: 'posada' },
  safari: { nombre: 'Aldea de los Pinos', tierra: 2000, entrada: 150, edif: [{ c: 2600, r: 100 }, { c: 1200, r: 100 }, { c: 1200, r: 250 }], inst: { c: 2000, r: 500 }, color: '#6E9A3C', img: 'aldea' },
};
export const IDS_HOTEL = Object.keys(HOTELES);
export const nEdif = id => HOTELES[id].edif.length;
// Tarifa por noche del hotel según lo construido (etapa = nº de edificios; inst = instalación hecha)
export const tarifa = (id, etapa, inst) => (etapa <= 0 ? 0 : inst ? HOTELES[id].inst.r : HOTELES[id].edif[Math.min(etapa, nEdif(id)) - 1].r);
// Coste total de dejar un hotel completo (terreno + edificios + instalación), sin accesos
export const costeTotal = id => { const h = HOTELES[id]; return h.tierra + h.edif.reduce((a, e) => a + e.c, 0) + h.inst.c; };

// ---------- tablero ----------
export const MAPA = { W: 7, H: 13 };
// Camino de 42 casillas. [fila, columna]. La 0 es el Valle (salida, abajo a la derecha) y se sube serpenteando hasta la Cumbre.
export const CAMINO = [
  [12, 6], [11, 6], [10, 6], [10, 5], [10, 4], [10, 3], [9, 3],
  [8, 3], [8, 4], [8, 5], [8, 6], [7, 6], [6, 6], [5, 6],
  [4, 6], [4, 5], [3, 5], [3, 4], [2, 4], [1, 4], [0, 4],
  [0, 3], [0, 2], [1, 2], [2, 2], [3, 2], [3, 1], [4, 1],
  [5, 1], [5, 0], [6, 0], [7, 0], [8, 0], [9, 0], [10, 0],
  [10, 1], [11, 1], [11, 2], [12, 2], [12, 3], [12, 4], [12, 5],
];
export const N = CAMINO.length;
// Tipos de casilla: P Valle (salida) · C parcela en venta · O permiso de obras · E pase libre · F cuadrilla de invierno · N pista
const TIPOS = 'POCCECCOFCNCOCCNCOCCNEOCCFCCOECCOCCOCCEFOC';
export const TIPO = TIPOS.slice(0, N).split('');
export const INFO_TIPO = {
  P: { nombre: 'Valle', corto: 'VALLE', ico: 'valle', color: '#3B6FD8', desc: 'Casilla de salida, abajo del todo: aquí empiezan las fichas y de aquí se sube hacia la Cumbre. No pasa nada al caer.' },
  C: { nombre: 'Parcela en venta', corto: 'PARCELA', ico: 'cartel', color: '#E5A100', desc: 'Puedes comprar el terreno de un hotel pegado a esta casilla (solo uno por turno). Si el terreno de un rival sigue vacío, puedes quedártelo por la mitad del precio. No puedes construir en él hasta tu siguiente turno.' },
  O: { nombre: 'Permiso de obras', corto: 'OBRAS', ico: 'mazo', color: '#2F7DE1', desc: 'Si tienes algún terreno, declaras qué construyes (edificio principal, luego ampliaciones) y tiras el dado de permiso: concedido (pagas), Alud (denegado), cuadrilla gratis o temporal (doble precio).' },
  E: { nombre: 'Pase libre', corto: 'PASE', ico: 'pase', color: '#1E9E63', desc: 'Pones gratis un acceso en un hotel tuyo que ya tenga edificio principal, en una casilla del camino junto a su terreno.' },
  F: { nombre: 'Cuadrilla de invierno', corto: 'CUADRILLA', ico: 'cuadrilla', color: '#E8690F', desc: 'Construyes gratis una fase: el edificio principal de un terreno vacío tuyo, o la siguiente ampliación de un hotel en obras.' },
  N: { nombre: 'Pista', corto: '', ico: '', color: '#C3C9D6', desc: 'Casilla de paso. Si tiene un acceso de un hotel rival, pagas las noches (dado × tarifa por noche del hotel).' },
};
export const EXTRA_LEYENDA = [
  { ico: 'taquilla', nombre: 'Taquilla de forfaits', color: '#F2B600', desc: 'Cada vez que cruzas la línea dorada, junto al Valle, cobras 2.000 € (con 3-4 jugadores, deja de pagar cuando quedan dos).' },
  { ico: 'oficina', nombre: 'Oficina de Montaña', color: '#2F9BFF', desc: 'Al cruzar la línea azul, arriba del todo, puedes comprar un acceso por cada hotel tuyo con edificio principal (máximo 8 por hotel, uno por casilla).' },
  { ico: 'verja', nombre: 'Acceso de un hotel', color: '#888', desc: 'Pórtico del color del hotel en el borde del camino. Si un rival cae en esa casilla, tira el dado y te paga noches × tarifa del hotel.' },
  { ico: 'llave', nombre: 'Bandera del dueño', color: '#E0243A', desc: 'Marca de qué jugador es el propietario del hotel.' },
];
// Líneas que se cruzan entre dos casillas consecutivas: la Taquilla (cobras) y la Oficina de Montaña (compras accesos)
export const LINEA_BANCO = 41;          // entre la última casilla y el Valle
export const LINEA_AYTO = 20;           // entre la 20 y la 21 (arriba, en el centro del camino)
// Terrenos: celdas [fila, columna] de cada hotel
export const TERRENOS = {
  fuji: [[9, 4], [9, 5], [9, 6]],
  boom: [[11, 0], [12, 0], [12, 1]],
  etoile: [[0, 5], [0, 6], [1, 5], [1, 6], [2, 5], [2, 6], [3, 6]],
  pres: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1], [3, 0], [4, 0]],
  royal: [[6, 1], [7, 1], [8, 1], [8, 2], [9, 1], [9, 2], [10, 2]],
  waik: [[1, 3], [2, 3], [3, 3], [4, 2], [4, 3], [4, 4]],
  taj: [[5, 5], [6, 5], [7, 5]],
  safari: [[11, 3], [11, 4], [11, 5]],
};
// Lago helado de 3 × 3 en el centro (zona de los dados)
export const LAGO = { f0: 5, c0: 2, f1: 7, c1: 4 };
export const CAJA = { r0: 0, c0: 0, r1: 12, c1: 6 };

// ---------- derivados (adyacencias) ----------
const clave = (f, c) => f + ',' + c;
const idxCamino = new Map(CAMINO.map(([f, c], i) => [clave(f, c), i]));
const VEC = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// Para cada casilla: terrenos a los que da y, para cada uno, la dirección [df, dc] hacia el terreno (para colocar el acceso)
export const LADOS = CAMINO.map(() => []);
export const CASILLAS_DE = {};
for (const [id, celdas] of Object.entries(TERRENOS)) {
  CASILLAS_DE[id] = [];
  for (const [f, c] of celdas) for (const [df, dc] of VEC) {
    const i = idxCamino.get(clave(f + df, c + dc)); if (i == null) continue;
    if (!LADOS[i].some(l => l.h === id)) { LADOS[i].push({ h: id, d: [-df, -dc] }); CASILLAS_DE[id].push(i); }
  }
  CASILLAS_DE[id].sort((a, b) => a - b);
}
// Casillas de compra: solo valen si dan a algún terreno
export const ADYACENTES = LADOS.map(l => l.map(x => x.h));
export const casillaCompra = i => TIPO[i] === 'C' && ADYACENTES[i].length > 0;
export const dedicada = (i, h) => ADYACENTES[i].length === 1 && ADYACENTES[i][0] === h;

export const NOMBRE_CASILLA = i => (INFO_TIPO[TIPO[i]].nombre + (ADYACENTES[i].length ? ' · ' + ADYACENTES[i].map(h => HOTELES[h].nombre).join(' / ') : ''));

// Dónde se levanta cada edificio dentro del terreno: [fila0, col0, fila1, col1] (celdas, inclusive). El último rectángulo es la instalación de ocio.
// Si el último rectángulo coincide con el de otro edificio, la instalación se dibuja como una insignia en su esquina.
export const ANCLAS = {
  pres: [[0, 0, 1, 1], [2, 0, 2, 0], [3, 0, 3, 0], [4, 0, 4, 0], [2, 1, 2, 1]],
  etoile: [[0, 5, 0, 6], [1, 5, 1, 5], [1, 6, 1, 6], [2, 5, 2, 5], [2, 6, 2, 6], [3, 6, 3, 6]],
  waik: [[4, 3, 4, 3], [3, 3, 3, 3], [2, 3, 2, 3], [1, 3, 1, 3], [4, 2, 4, 2], [4, 4, 4, 4]],
  royal: [[8, 1, 9, 2], [7, 1, 7, 1], [6, 1, 6, 1], [10, 2, 10, 2], [10, 2, 10, 2]],
  fuji: [[9, 5, 9, 5], [9, 4, 9, 4], [9, 6, 9, 6], [9, 6, 9, 6]],
  taj: [[6, 5, 6, 5], [5, 5, 5, 5], [7, 5, 7, 5], [7, 5, 7, 5]],
  safari: [[11, 4, 11, 4], [11, 3, 11, 3], [11, 5, 11, 5], [11, 5, 11, 5]],
  boom: [[12, 0, 12, 0], [12, 1, 12, 1]],
};
