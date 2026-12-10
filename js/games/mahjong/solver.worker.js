// Segundo plano: el analizador de Mahjong no bloquea la pantalla.
import { resolver } from './solver.js';
self.onmessage = e => { const { id, S, ms } = e.data; self.postMessage({ id, ...resolver(S, { ms }) }); };
