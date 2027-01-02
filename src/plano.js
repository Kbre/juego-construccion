// El plano de la obra: cuentas antes de cada misión y entre etapas. Se responde eligiendo entre cuatro números.
// Al primer error el dibujo ayuda a contar; al segundo se explica y viene otra, más fácil. Nadie queda trabado.
import { audio } from './audio.js';

const $ = (q) => document.querySelector('#plano ' + q), az = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
/* ---------- Dibujo ---------- */
const L='fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"',P='fill="none" stroke="#a9c9f2" stroke-width="2" stroke-dasharray="7 6"';
const tx=(x,y,t,c='',s=19)=>`<text x="${x}" y="${y}" class="${c}" style="font-size:${s}px">${t}</text>`;
const re=(x,y,w,h,a=L)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" ${a}/>`,ci=(x,y,r,a=L)=>`<circle cx="${x}" cy="${y}" r="${r}" ${a}/>`,li=(d,a=L)=>`<path d="${d}" ${a}/>`;
const TI='fill="#e0a063" stroke="#fff" stroke-width="2"';
const ct=(x1,y1,x2,y2,t,c='')=>{const v=x1===x2,w=String(t).length*11+14,mx=(x1+x2)/2,my=(y1+y2)/2;return li(v?`M${x1} ${y1}V${y2}M${x1-7} ${y1+6}l14 -12M${x1-7} ${y2+6}l14 -12`:`M${x1} ${y1}H${x2}M${x1-6} ${y1+7}l12 -14M${x2-6} ${y1+7}l12 -14`,'stroke="#a9c9f2" stroke-width="2" fill="none"')+re(mx-w/2,my-14,w,28,'fill="#1d4f91"')+tx(mx,my+7,t,c,20)};
const cam=(x,y,s=1,pl)=>`<g transform="translate(${x} ${y}) scale(${s})">${li((pl?'M0 36H82V42H0Z':'M0 4L6 40H82V4Z')+'M86 40V10H104L116 24V40ZM4 46H116')}${ci(22,52,9)}${ci(46,52,9)}${ci(100,52,9)}</g>`;
const bl=(x,y,w,h,ll,n)=>re(x,y,w,h,ll===2?P:ll?'fill="#8fa9c9" stroke="#fff" stroke-width="2.5"':L)+(n?tx(x+w/2,y+h/2+8,n,ll?'':'am',22):'');
const pila=(n,x,y)=>{let s='',k=Math.ceil((Math.sqrt(8*n+1)-1)/2),q=n,f=0;while(q>0){const c=Math.min(k-f,q);s+=rep(c,(i)=>ci(x+(i-(c-1)/2)*29,y-f*25,13,TI));q-=c;f++}return s};
const viajes=(n,cap,tot,et,bq)=>{const h=Math.min(74,370/n),s=Math.min(1,h/74);return rep(n,(i)=>{const y=(390-n*h)/2+i*h,q=Math.min(cap,tot-i*cap);return cam(20,y,s,bq)+tx(182,y+h*.48,et(i),'',17)+rep(cap,(j)=>bq?bl(255+j*56,y+h*.12,46,h*.55,j<q?0:2):ci(270+j*42,y+h*.38,13,j<q?TI:P))})};
const suelo=(y)=>li(`M20 ${y}H540`)+rep(26,(i)=>li(`M${30+i*20} ${y}l-9 10`,'stroke="#a9c9f2" stroke-width="1.5"'));
const torre=(n,alto,o={})=>{const h=Math.min(78,290/(n+(o.techo?.7:0))),y0=360,x=170;return suelo(y0)+rep(n,(i)=>{const y=y0-h*(i+1);return re(x,y,200,h,o.nuevo&&i>=o.nuevo?P:L)+rep(4,(j)=>re(x+16+j*46,y+h*.28,30,h*.42,o.nuevo&&i>=o.nuevo?P:L))+(o.ay?tx(x-50,y+h/2+7,o.ay(i),'am'):'')})+(o.techo?li(`M${x-14} ${y0-h*n}L270 ${y0-h*(n+.7)}L384 ${y0-h*n}Z`)+(o.ay?tx(x-50,y0-h*(n+.25),o.ayT,'am'):ct(425,y0-h*n,425,y0-h*(n+.7),o.techo+' m')):'')+ct(425,y0,425,y0-h,alto+' m')+ct(500,y0,500,y0-h*(n+(o.techo?.7:0)),'?','am')};
const rio=()=>li('M20 190H90L120 330H440L470 190H540')+li('M140 300q20 -12 40 0t40 0t40 0t40 0t40 0t40 0t40 0','stroke="#7fc4ff" stroke-width="3" fill="none"');
/* ---------- Cuentas ---------- */
// Por tema: [título, fácil, medio, difícil]. t: pregunta, r: respuesta, e: cómo se hace, o: errores típicos, d(ay): dibujo sin ayuda o con ayuda para contar
const CU={
tierra:['Sacar la tierra',()=>{const a=az(3,6),b=az(2,4);return{t:`El camión ya tiene ${a} paladas de tierra. Le ponés ${b} más. ¿Cuántas paladas lleva?`,r:a+b,e:`${a} + ${b} = ${a+b}`,d:(y)=>cam(120,190,2.6)+rep(a+b,(i)=>{const q=[165+(i%5)*37,272-Math.floor(i/5)*34];return ci(...q,15,i<a?TI:P)+(y?tx(q[0],q[1]+7,i+1,'',18):'')})+tx(280,90,`${a} paladas + ${b} paladas`,'',24)}},
()=>{const c=az(3,5),n=az(2,5);return{t:`Hay que sacar ${c*n} paladas de tierra. En el camión entran ${c}. ¿Cuántos viajes hacen falta?`,r:n,e:`${c*n} ÷ ${c} = ${n}`,d:(y)=>y?viajes(n,c,c*n,(i)=>'viaje '+(i+1)):pila(c*n,160,330)+tx(160,378,`${c*n} paladas`)+cam(350,240,1.35)+rep(c,(i)=>ci(365+i*25,222,10,P))+tx(430,378,`entran ${c}`)}},
()=>{const c=az(3,5),n=az(3,5),m=az(2,4);return{t:`Hay que sacar ${c*n} paladas. En el camión entran ${c} y cada viaje tarda ${m} minutos. ¿Cuántos minutos son en total?`,r:n*m,e:`${c*n} ÷ ${c} = ${n} viajes, y ${n} × ${m} = ${n*m} minutos`,o:[n,n+m],d:(y)=>y?viajes(n,c,c*n,()=>m+' min'):pila(c*n,160,330)+tx(160,378,`${c*n} paladas`)+cam(350,240,1.35)+rep(c,(i)=>ci(365+i*25,222,10,P))+tx(430,358,`entran ${c}`)+tx(430,384,`${m} min por viaje`)}}],
cemento:['Llenar los bloques',()=>{const n=az(6,10),k=az(2,n-2);return{t:`Son ${n} bloques y ya llenaste ${k} de cemento. ¿Cuántos faltan?`,r:n-k,e:`${n} − ${k} = ${n-k}`,d:(y)=>rep(n,(i)=>bl(45+(i%5)*96,120+Math.floor(i/5)*100,82,80,i<k?1:0,y&&i>=k?i-k+1:''))+bl(120,340,26,26,1)+tx(190,360,'lleno')+bl(310,340,26,26,0)+tx(375,360,'vacío')}},
()=>{const c=az(3,5),p=az(2,5);return{t:`En cada fila van ${c} bloques y hay ${p} filas. ¿Cuántos bloques hay que llenar?`,r:c*p,e:`${p} × ${c} = ${c*p}`,o:[c+p],d:(y)=>{const h=Math.min(64,300/p);return suelo(350)+rep(p,(f)=>rep(c,(i)=>bl(110+i*72,350-h*(f+1),72,h,f&&!y?2:0,y?f*c+i+1:''))+tx(62,350-h*(f+.5)+7,'fila '+(f+1),'',17))}}},
()=>{const c=4,q=az(2,4),s=az(1,3),n=q*c+s;return{t:`Hacen falta ${n} bloques y el camión trae hasta ${c} por viaje. ¿Cuántas veces tiene que venir?`,r:q+1,e:`En ${q} viajes trae ${q*c}. ${s>1?"Faltan":"Falta"} ${s}, así que tiene que venir una vez más: ${q+1}`,o:[q],d:(y)=>y?viajes(q+1,c,n,(i)=>'viaje '+(i+1),1):rep(n,(i)=>bl(40+(i%7)*70,60+Math.floor(i/7)*68,58,56,0))+cam(60,305,1.1,1)+rep(4,(i)=>bl(215+i*58,305,50,46,2))+tx(325,388,'hasta 4 por viaje')}}],
grúa:['Apilar con la grúa',()=>{const h=az(2,4),n=az(2,3),a=h*n;return{t:`El edificio mide ${a} metros. Le ponés un piso de ${h} metros arriba. ¿Cuánto mide ahora?`,r:a+h,e:`${a} + ${h} = ${a+h}`,d:(y)=>torre(n+1,h,{nuevo:n,ay:(i)=>y?h*(i+1)+' m':i===n?'nuevo':''})}},
()=>{const h=az(2,4),n=az(3,5);return{t:`Cada piso mide ${h} metros de alto. ¿Cuánto mide un edificio de ${n} pisos?`,r:h*n,e:`${n} × ${h} = ${h*n}`,o:[h+n],d:(y)=>torre(n,h,y?{ay:(i)=>h*(i+1)+' m'}:{})}},
()=>{const h=az(3,4),n=az(3,5),t=az(1,2);return{t:`El edificio tiene ${n} pisos de ${h} metros y un techo de ${t} ${t>1?'metros':'metro'}. ¿Hasta qué altura tiene que subir la grúa?`,r:h*n+t,e:`${n} × ${h} = ${h*n}, y ${h*n} + ${t} = ${h*n+t}`,o:[h*n],d:(y)=>torre(n,h,y?{techo:t,ay:(i)=>h*(i+1)+' m',ayT:h*n+t+' m'}:{techo:t})}}],
puente:['Colocar los tramos',()=>{const p=az(2,5),n=az(3,4),k=az(1,n-1),w=350/n;return{t:`El puente mide ${p*n} metros. Ya colocaste ${p*k} metros. ¿Cuántos metros faltan?`,r:p*(n-k),e:`${p*n} − ${p*k} = ${p*(n-k)}`,d:(y)=>rio()+re(105,160,w*k,28,'fill="#8fa9c9" stroke="#fff" stroke-width="2.5"')+re(105+w*k,160,w*(n-k),28,P)+ct(105,80,455,80,p*n+' m')+ct(105,125,105+w*k,125,p*k+' m')+ct(105+w*k,125,455,125,'?','am')+(y?rep(p*(n-k),(i)=>{const u=w*(n-k)/(p*(n-k));return li(`M${105+w*k+i*u} 160v28`)+tx(105+w*k+(i+.5)*u,212,i+1,'am',Math.min(18,u*.8))}):'')}},
()=>{const p=az(3,6),n=az(3,5),w=350/n;return{t:`El puente mide ${p*n} metros y cada tramo mide ${p}. ¿Cuántos tramos hacen falta?`,r:n,e:`${p*n} ÷ ${p} = ${n}`,d:(y)=>rio()+(y?rep(n,(i)=>re(105+i*w,160,w,28)+tx(105+(i+.5)*w,182,i+1,'am')+ct(105+i*w,125,105+(i+1)*w,125,p+' m')):re(105,160,350,28,P)+re(280-w/2,365,w,22,'fill="#8fa9c9" stroke="#fff" stroke-width="2.5"')+tx(280+w/2+62,383,`tramo: ${p} m`,'',18))+ct(105,80,455,80,p*n+' m')}},
()=>{const p=az(3,6),n=az(3,5),w=330/n;return{t:`El puente mide ${p*n} metros y cada tramo mide ${p}. Va un pilar en cada punta y uno en cada unión. ¿Cuántos pilares hacen falta?`,r:n+1,e:`${p*n} ÷ ${p} = ${n} tramos, y siempre hay un pilar más que tramos: ${n+1}`,o:[n],d:(y)=>li('M20 190H80L105 330H455L480 190H540')+re(115,160,330,28,y?L:P)+ct(115,80,445,80,p*n+' m')+ct(115,125,115+w,125,p+' m')+(y?rep(n+1,(i)=>re(108+i*w,188,14,142)+li(i&&i<n?`M${115+i*w} 160v28`:'M0 0')+tx(115+i*w,358,i+1,'am',22)):re(108,188,14,142)+tx(115,358,'pilar'))}}]};

/* ---------- Pantalla ---------- */
const caja = document.querySelector('#plano');
let temas, num, nivel, c, mal, fin, fallos, sobre, listo, desde = 0, vistas;
export const planoAbierto = () => caja.classList.contains('on');
function opciones(q) {
  const s = new Set([q.r]); for (const x of q.o || []) if (x > 0 && s.size < 4) s.add(x);
  while (s.size < 4) { const x = q.r + az(-3, 3); if (x > 0) s.add(x); }
  return [...s].sort((a, b) => a - b);
}
const pinta = () => { $('.dibujo').innerHTML = `<svg viewBox="0 0 560 400" role="img" aria-label="Dibujo de la cuenta">${c.d(mal > 0 || fin)}</svg>`; };
function nueva(nv) {
  const t = CU[temas[num]]; do c = t[nv](); while (vistas.has(c.t)); vistas.add(c.t);
  mal = 0; fin = false; caja.classList.remove('bien'); callar();
  $('h2').textContent = `${sobre}: ${t[0].toLowerCase()}`; $('.cta').textContent = temas.length > 1 ? `Cuenta ${num + 1} de ${temas.length}` : 'Una cuenta para seguir';
  $('.preg').textContent = c.t; $('.msg').textContent = ''; $('.sig').style.display = 'none'; $('.opc').innerHTML = '';
  opciones(c).forEach((v, i) => { const b = document.createElement('button'); b.innerHTML = `<small>${i + 1}</small>${v}`; b.v = v; b.onclick = () => responder(b); $('.opc').append(b); });
  pinta();
}
function cerrar(texto) {
  fin = true; for (const b of $('.opc').children) { b.disabled = true; if (b.v === c.r) b.className = 'si'; }
  $('.sig').textContent = texto; $('.sig').style.display = 'block'; $('.sig').focus({ preventScroll: true }); pinta();
}
const ultima = () => num === temas.length - 1, seguir = () => (ultima() ? '¡A la obra!' : 'Siguiente cuenta');
function responder(b) {
  if (fin || b.disabled || performance.now() - desde < 600) return; // un clic que venía del juego no cuenta
  if (b.v === c.r) { caja.classList.add('bien'); audio.good(); $('.msg').textContent = `¡Muy bien! ${c.e}.`; return cerrar(seguir()); }
  b.className = 'no'; b.disabled = true; audio.bad();
  if (++mal < 2) { $('.msg').textContent = 'Casi. Mirá el dibujo: ahora podés contar.'; return pinta(); }
  fallos++; $('.msg').textContent = `Se hace así: ${c.e[0].toLowerCase() + c.e.slice(1)}.`; cerrar(fallos < 2 ? 'Probar con otra' : seguir());
}
$('.sig').onclick = () => {
  if (!caja.classList.contains('bien') && fallos < 2) return nueva(Math.max(1, nivel - 1));
  fallos = 0; if (!ultima()) { num++; return nueva(nivel); }
  callar(); caja.classList.remove('on'); listo();
};
const voz = window.speechSynthesis, callar = () => { if (voz) voz.cancel(); };
if (!voz) $('.voz').style.display = 'none';
$('.voz').onclick = (e) => { e.currentTarget.blur(); callar(); const u = new SpeechSynthesisUtterance(c.t); u.lang = 'es-AR'; voz.speak(u); };
addEventListener('keydown', (e) => { const b = planoAbierto() && !e.repeat && /^(Digit|Numpad)[1-4]$/.test(e.code) && $('.opc').children[+e.code.slice(-1) - 1]; if (b) responder(b); });
// temas: una cuenta de cada uno. nv: 1 fácil, 2 medio, 3 difícil. fn: qué hacer al terminar
export function abrirPlano(titulo, lista, nv, fn) {
  temas = lista; nivel = nv; sobre = titulo; listo = fn; num = fallos = 0; vistas = new Set(); desde = performance.now();
  if (document.activeElement) document.activeElement.blur();
  caja.classList.add('on'); nueva(nivel);
}
