import { ciclo } from '../core/tutorial.js';
// Tutorial de CruciSumas (modos Ecuaciones y Cuadro de sumas)
const op = t => `<span style="display:flex;align-items:center;justify-content:center;font-weight:900">${t}</span>`;
const neg = () => '<div class="tt-k neg"></div>';
const dado = v => `<div class="tt-k fijo">${v}</div>`;
const hueco = () => '<button class="tt-k" type="button"></button>';
export const TUTORIAL = {
  titulo: 'CruciSumas',
  pasos: [
    { t: 'Dos juegos en uno', h: `<p>CruciSumas tiene <b>dos modos</b> que eliges al pulsar <b>Jugar</b> (o en ⚙️ Configurar partida):</p>
      <ul><li><b>Ecuaciones</b>: cada fila y cada columna es una suma, <i>a + b = total</i>. Hay que completar las casillas vacías, también los totales.</li>
      <li><b>Cuadro de sumas</b>: se colocan los números <b>1, 2, 3…</b> una sola vez en un cuadrado y las filas, columnas y la diagonal deben dar los totales que ves en los bordes.</li></ul>
      <p>En los dos modos hay <b>una única solución</b> y siempre se puede deducir con lógica.</p>` },
    { t: 'Ecuaciones: complétalas', h: `<p>Las casillas de dentro son <b>todas distintas</b>. Los totales ya están sumados: la última fila y columna son las sumas, y la esquina es el total de los totales. Pulsa las casillas vacías para cambiar su número (1 al 12) y cuadra las cuatro ecuaciones.</p>`, req: true,
      demo(z, ctx) {
        z.innerHTML = `<div class="tt-g" style="grid-template-columns:repeat(5,44px)">${dado(3)}${op('+')}${hueco()}${op('=')}${dado(7)}${op('+')}${neg()}${op('+')}${neg()}${op('+')}${hueco()}${op('+')}${dado(2)}${op('=')}${hueco()}${op('=')}${neg()}${op('=')}${neg()}${op('=')}${dado(4)}${op('+')}${hueco()}${op('=')}${hueco()}</div>`;
        const c = [...z.querySelectorAll('button')].map(b => ciclo(b, 12, ver));   // b, c, total fila 2, total col 2, total final
        function ver() {
          const [b, cc, r2, c2, tt] = c.map(k => k.get()); if (!b || !cc || !r2 || !c2 || !tt) { ctx.info(''); return; }
          const bien = b === 4 && cc === 1 && r2 === 3 && c2 === 6 && tt === 10;
          if (bien) ctx.ok('✅ 3 + 4 = 7, 1 + 2 = 3, 3 + 1 = 4, 4 + 2 = 6 y 7 + 3 = 4 + 6 = 10. ¡Todo cuadra!'); else ctx.mal('❌ Alguna suma no cuadra. Empieza por la fila de 7: 3 + ? = 7.');
        }
        return { ver: () => { [4, 1, 3, 6, 10].forEach((v, k) => c[k].set(v)); } };
      } },
    { t: 'Cuadro de sumas: colócalos', h: `<p>Aquí se usan los números del <b>1 al 4</b>, cada uno <b>una sola vez</b>. Los números de fuera son los totales: la fila de arriba suma <b>3</b>, la de abajo <b>7</b>, las columnas <b>4</b> y <b>6</b>, y la diagonal ↘ suma <b>5</b>.</p><p>Ya están el 1 y el 4. Pon el 2 y el 3 donde corresponda.</p>`, req: true,
      demo(z, ctx) {
        z.innerHTML = `<div class="tt-g" style="grid-template-columns:repeat(3,52px)">${dado(1)}${hueco()}<div class="tt-k neg">3</div>${hueco()}${dado(4)}<div class="tt-k neg">7</div><div class="tt-k neg">4</div><div class="tt-k neg">6</div><div class="tt-k neg">↘ 5</div></div>`;
        const c = [...z.querySelectorAll('button')].map(b => ciclo(b, 4, ver));
        function ver() {
          const [a, b] = c.map(k => k.get()); if (!a || !b) { ctx.info(''); return; }
          if (a === b || [a, b].some(x => x === 1 || x === 4)) { ctx.mal('❌ El 1 y el 4 ya están puestos y no se repiten.'); return; }
          if (a === 2 && b === 3) ctx.ok('✅ 1 + 2 = 3 y 3 + 4 = 7. ¡Y las columnas suman 4 y 6!'); else ctx.mal('❌ La fila de arriba tiene que sumar 3.');
        }
        return { ver: () => { c[0].set(2); c[1].set(3); } };
      } },
    { t: 'Ayudas de la app', h: `<ul><li>🔢 Toca una casilla y escribe con el teclado de números. En <b>Ecuaciones</b> los números de varias cifras se escriben cifra a cifra; en el <b>Cuadro</b> los números ya usados salen tachados.</li>
      <li>🔴 Si un número se repite, o una fila o columna completa no suma lo que debe, se marca en rojo.</li>
      <li>✔ <b>Comprobar</b> marca los errores y 💡 <b>Pista</b> rellena una casilla (con pistas no cuenta el récord).</li><li>↶ <b>Deshacer</b> no tiene límite.</li></ul>
      <p>Empieza siempre por la fila o columna con <b>menos casillas vacías</b>.</p>` },
  ],
};
