const {chromium}=require('playwright');const fs=require('fs');
const ALL=[...fs.readFileSync('/home/claude/work/jr/js/registry.js','utf8').matchAll(/id: '([a-z0-9]+)'/g)].map(m=>m[1]);const ids=ALL.filter((_,i)=>i%2==+process.argv[2]);
const medir=`(()=>{const o=[];document.querySelectorAll('.modal .hoja, .modal > *').forEach(h=>{const r=h.getBoundingClientRect();if(r.width<50||r.height<50)return;o.push({c:h.className.slice(0,30),bot:Math.round(innerHeight-r.bottom),l:Math.round(r.left),r:Math.round(innerWidth-r.right),h:Math.round(r.height)})});return o})()`;
(async()=>{const b=await chromium.launch();const malos=[];let n=0;
for(const id of ids){const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});const p=await c.newPage();const er=[];p.on('pageerror',e=>er.push(e.message));
await p.goto('http://localhost:8765/#/juego/'+id).catch(()=>{});await p.waitForTimeout(900);
const ver=async(et)=>{const m=await p.evaluate(medir);n+=m.length;m.forEach(x=>{if(x.bot<12||x.l<12||x.r<12)malos.push(id+' '+et+' '+JSON.stringify(x))})};
await ver('inicio');
await p.evaluate(()=>document.querySelectorAll('.modal,.cfg-bloq').forEach(m=>m.remove()));
const jug=p.locator('#iniJuego [data-ij=jugar]');if(await jug.count())await jug.click().catch(()=>{});await p.waitForTimeout(700);await p.evaluate(()=>document.querySelectorAll('.modal,.cfg-bloq').forEach(m=>m.remove()));
const txt=['Reglas','Apariencia','Pausa / Salir','Nueva partida','Ayuda','Config','Ajustes','Menú','Opciones'];
for(const t of txt){const l=p.locator(`button:has-text("${t}"), a:has-text("${t}")`);if(await l.count()){await l.first().click({timeout:1500}).catch(()=>{});await p.waitForTimeout(500);await ver(t);await p.evaluate(()=>document.querySelectorAll('.modal,.cfg-bloq').forEach(m=>m.remove()));}}
await c.close()}
console.log('ventanas medidas',n,'juegos',ids.length);console.log(malos.join('\n')||'ninguna ventana con margen <12px');await b.close()})()
