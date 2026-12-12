import { elige } from '../core/tutorial.js';
export const TUTORIAL = {
  titulo: 'Pasaporte',
  pasos: [
    { t: 'Tu turno', h: `<p>Tira el dado y viaja esa cantidad de casillas: toca una de las que parpadean para elegir destino (los <b>radios</b> son atajos que cruzan el tablero). El color de la casilla decide la <b>categoría</b> de la pregunta.</p><p>Si <b>aciertas</b>, vuelves a tirar; si fallas, pasa el turno.</p>` },
    { t: 'Ejercicio', h: `<p>Caes en una casilla de <b>sello</b> (el círculo grande con el icono) y aciertas la pregunta. ¿Qué ganas?</p>`, req: true,
      demo(z, ctx) { return elige(z, [{ h: 'El sello de esa categoría', ok: 1, por: '✅ Y vuelves a tirar.' }, { h: 'La partida', por: '❌ Para ganar hacen falta todos los quesitos.' }], ctx); } },
    { t: 'La ronda final', h: `<p>Con los <b>6 sellos</b> vuelas al centro del mundo: una pregunta de <b>cada categoría</b>, seguidas y sin fallar. Si fallas una, pasa el turno y en el siguiente vuelves a intentarlo desde el principio. Las casillas ✈️ (vuelo directo) te dejan tirar otra vez sin pregunta.</p>` },
  ],
};
