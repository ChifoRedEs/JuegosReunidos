import { elige } from '../core/tutorial.js';
// Tutorial de Cumbre Blanca (código «hotel»)
export const TUTORIAL = {
  titulo: 'Cumbre Blanca',
  pasos: [
    { t: 'El objetivo', h: `<p>Eres un promotor de hoteles de montaña. Empiezas con <b>12.000 €</b>, compras parcelas, construyes hoteles y cobras estancias a quien se aloje en ellos. Gana el último jugador con dinero.</p>` },
    { t: 'Tu turno', h: `<ul><li>🎲 Tira y avanza.</li><li>🏷️ En una <b>parcela en venta</b> puedes comprar el terreno de un hotel pegado a ella.</li><li>📋 Para construir hace falta un <b>permiso de obras</b> (se tira el dado de permiso).</li><li>⛸️ Las <b>instalaciones</b> de ocio suben lo que cobras.</li><li>🏔️ En la <b>Oficina de Montaña</b> compras accesos para tus hoteles.</li></ul><p>Al cruzar la Taquilla de forfaits cobras <b>2.000 €</b>.</p>` },
    { t: 'Prueba', h: `<p>Caes en un acceso del hotel de un rival. ¿Qué pasa?</p>`, req: true,
      demo(z, ctx) { return elige(z, [{ h: 'Pago la estancia al dueño', ok: 1, por: '✅ Las estancias se pagan según el edificio y las instalaciones.' }, { h: 'No pasa nada', por: '❌ Pagas estancia al propietario.' }], ctx); } },
    { t: 'Deudas', h: `<p>Si no puedes pagar, subastas tus hoteles entre los demás. Si aun así no llegas, quedas <b>eliminado</b>.</p>` },
  ],
};
