// Robot de prueba (para la consola del navegador): maneja con las mismas teclas que un jugador.
window.bot=(()=>{const J=__juego,p=J.players[0];J.st.cuentas=0; // sin cuentas: el robot solo maneja
const run=(s,f)=>{for(let i=0;i<s*60;i++){J.st.paused=false;p.keysAim=true;f&&f(i);J.tick(1/60);if(i%30==0)for(const e of J.ents)if(!isFinite(e.body.position.x))throw 'NaN '+e.kind}};
const aim=(x,z)=>{p.quieto=false;const b=p.m.body.position;p.off={x:x-b.x,z:z-b.z}};
const click=()=>J.hit.add('KeyP');
const wr=a=>Math.atan2(Math.sin(a),Math.cos(a));
const goTo=(x,z,max=25,rev=false,tol=1.5)=>{const m=p.m;let t=0;const D=['KeyW','KeyS','KeyA','KeyD'];while(t<max&&p.m===m){const b=m.body.position,dx=x-b.x,dz=z-b.z;if(Math.hypot(dx,dz)<tol)break;const f=m.body.quaternion.vmult({x:0,y:0,z:1});let e=wr(Math.atan2(dx,dz)-Math.atan2(f.x,f.z));if(rev)e=wr(e+Math.PI);
D.forEach(k=>J.down.delete(k));J.down.add(rev?'KeyS':'KeyW');if(Math.abs(e)>.6&&(m.tracked||Math.abs(m.v)>4))J.down.delete(rev?'KeyS':'KeyW');if(Math.abs(e)>.06)J.down.add((e>0)!==rev?'KeyA':'KeyD');run(1/20);t+=.05}
D.forEach(k=>J.down.delete(k));run(.4);return +t.toFixed(1)};
const take=i=>p.take(J.machines[i-1]);
const level=()=>{take(3);const d=J.byId.topadora;let T=0,flip=0;for(let r=0;r<3;r++)for(const [i,x] of [-3.5,0,-6.5,3.5,6.5,-3.5,1.5,-1.5,5,-5,0,3].entries()){if(J.obra.siteReady)return[+T.toFixed(0),flip];if(d.blade){click();run(.2)}T+=goTo(x,i%2?-10.5:13,18,false,1.6)+.4;click();run(.2);T+=goTo(x,i%2?12:-9,15,false,1.8)+.6;if(d.body.quaternion.vmult({x:0,y:1,z:0}).y<.5)flip++}return['NO',J.terrain.levelProgress(),flip]};
return{J,p,run,aim,click,goTo,take,level}})();
bot.cement=()=>{const {J,p,run,aim,goTo,take}=bot,ce=J.byId.cemento,L=[];take(5);
const near=(b)=>Math.hypot(b.position.x-ce.body.position.x,b.position.z-ce.body.position.z);
goTo(28,6,20,false,3);run(4);goTo(20,8,10,true);goTo(38,-9,20);goTo(34,-12.5,12);
for(const x of [30,25,20]){goTo(x,-12.5,12,false,1);for(const e of J.ents.filter(e=>e.kind=='bloque'&&!e.filled&&near(e.body)<12)){aim(e.body.position.x,e.body.position.z);run(1.3);if(ce.target===e){J.down.add('KeyP');for(let i=0;i<10&&!e.filled;i++)run(.5);J.down.delete('KeyP')}L.push([x,+e.fill.toFixed(2)])}}
return{L,tank:ce.tank,at:[ce.body.position.x,ce.body.position.z],b:J.ents.filter(e=>e.kind=='bloque').map(e=>[+e.body.position.x.toFixed(1),+e.body.position.z.toFixed(1),e.filled])}};
bot.paso=(id)=>(bot.J.steps().find(s=>s.id==id)||{p:1}).p;
bot.stack=()=>{const {J,p,run,aim,click,take}=bot,t=J.byId.torre,L=[];take(6);
for(let g=0;g<24&&!J.obra.done;g++){const e=J.ents.find(e=>!e.slot&&!e.viaja&&!(e.montado&&!e.listo)&&((e.kind=='bloque'&&e.filled&&(bot.J.obra.def.escuela||bot.paso('apilar')<1))||['techo','puente','antena'].includes(e.kind))&&!e.bad);if(!e){L.push('nada');break}
aim(e.body.position.x,e.body.position.z);run(.5);click();let k=0;while(!t.cargo&&k++<100)run(.25);if(!t.cargo){L.push(['no agarra',e.kind]);e.bad=1;continue}
if(e.kind=='techo'||e.kind=='antena'){J.down.add('KeyR');run(J.obra.def.ny>2?4:1.8);J.down.delete('KeyR')}else if(e.kind=='bloque'&&J.obra.def.ny>2){J.down.add('KeyR');for(let i=0;i<30&&t.hy<15.5;i++)run(.25);J.down.delete('KeyR')}run(1);const s=e.kind=='techo'?J.obra.techos.find(s=>!s.ent&&s.k===e.k):e.kind!='bloque'?J.obra.extra.find(s=>!s.ent):J.obra.slots.find(s=>!s.ent&&(s.lv==0||J.obra.slots.some(o=>o.id==s.id&&o.lv==s.lv-1&&o.ent)));
aim(s.x,s.z);let w=0,q=0,mx=0;do{run(.25);w+=.25;const d=Math.hypot(e.body.position.x-s.x,e.body.position.z-s.z);q=d<1?q+1:0;if(w>12)mx=Math.max(mx,d)}while(w<40&&q<3);const c=e.body.position,off=Math.hypot(c.x-s.x,c.z-s.z),y=c.y;click();run(1.5);L.push([e.kind,k/4,'viaje '+w,'off '+off.toFixed(2),'y '+y.toFixed(1),!!e.slot]);if(e.kind=='techo'||e.kind=='puente')run(1.5)}
return{L,done:J.obra.done,steps:J.steps().map(s=>s.p)}};
bot.flat=()=>{const J=bot.J;J.terrain.eachSite(k=>J.terrain.h[k]=0);bot.run(1)};
bot.fillAll=()=>{let r;for(let i=0;i<4;i++){r=bot.cement();if(bot.paso('llenar')>=1)break}return[r.L,r.b,bot.paso('llenar')]};
// Construye la misión actual (con el terreno ya listo) usando bloques ya llenos.
bot.edificar=()=>{const {J,run}=bot,L=[];for(let q=0;q<1;q++){const N=J.obra.slots.length;let r;for(let k=0;k<8&&!J.obra.done;k++){run(20);for(const e of J.ents)if(e.kind=='bloque'&&!e.filled)bot.fillBlock(e);r=bot.stack()}
L.push([J.obra.def.name,N,J.obra.done,r.L.filter(x=>x[5]===false||x[0]=='no agarra')]);}return L};
bot.fillBlock=(e)=>bot.J.hooks.fill(e,1);
bot.limpio=()=>{const J=bot.J;J.obra.demolido=true;let i=0;for(const e of J.ents)if(e.kind=="escombro"){e.body.position.set(-45+(i%6)*2,1,-30-(i++>5?2:0));e.body.wakeUp()}bot.flat()};
// Choque: pone la máquina b parada en el pasto y le tira la a encima; mide cuánto se mueve cada una.
bot.crash=(a,b,turbo)=>{const {J,run,take}=bot,A=J.byId[a],B=J.byId[b],L=(m,x,z,y)=>{m.body.position.set(x,m.ride+.05,z);m.body.quaternion.setFromEuler(0,y,0);m.body.velocity.setZero();m.body.angularVelocity.setZero();m.body.wakeUp()};
document.querySelector('#mH').click();take(A.num);L(A,-38,-2,0);L(B,-38,24,Math.PI/2);run(.3);J.down.add('KeyW');if(turbo)J.down.add('Space');let t=0,vi=0;while(t<8&&Math.abs(B.body.velocity.z)<.6){vi=A.body.velocity.z;run(.034);t+=.034}
J.down.clear();const y0=[A.body.position.y,B.body.position.y];let my=0;run(3,()=>{my=Math.max(my,B.body.position.y-B.ride)});const up=m=>+m.body.quaternion.vmult({x:0,y:1,z:0}).y.toFixed(2);
return[a+'>'+b,'v '+vi.toFixed(1),'corrio '+(B.body.position.z-24).toFixed(1),'salto '+my.toFixed(2),up(A),up(B)]};
bot.cava=()=>{const {J,run,click}=bot;J.down.add('KeyP');click();run(1.2);J.down.delete('KeyP')};
bot.dirt=()=>{const {J,p,run,aim,click,goTo,take}=bot,L=[],ex=J.byId.excavadora,vo=J.byId.volcador;take(1);
for(let k=0;k<4;k++){aim(-3.8+(k%3)*.8-.5,5+(k%2)*-1.2);run(1.8);bot.cava();const b=ex.bucketLoad;aim(vo.body.position.x+1,vo.body.position.z);run(2.2);click();run(.9);L.push([+b.toFixed(1),+vo.load.toFixed(1)])}
take(2);goTo(-31,10);J.down.add('KeyP');run(4);J.down.delete('KeyP');run(1.5);L.push(['tierra',+J.obra.dirt.toFixed(1)]);return L};
bot.demoler=()=>{const {J,run,aim,click,take}=bot,T=J.byId.torre,b=J.ents.find(e=>e.smash);take(6);aim(b.body.position.x,b.body.position.z);run(8);click();let k=0;while(!T.cargo&&k++<100)run(.25);aim(-17,-3);run(9);T.lift=0;T.hy=Math.min(T.hy,4);run(3);
const N=()=>J.obra.slots.filter(s=>s.ent).length,n0=N();aim(6,2);let v=0,near=99;run(10,()=>{const p=b.body.position;v=Math.max(v,b.body.velocity.length());near=Math.min(near,Math.hypot(p.x,p.z))});const p=b.body.position;return{agarro:!!T.cargo,antes:n0,despues:N(),velMax:v,cerca:near,fin:[p.x,p.y,p.z],torre:!T.fallen}};
// Golpes a la torre: tira la máquina a contra la base a velocidad v
bot.golpe=(a,v)=>{const {J,run}=bot,A=J.byId[a],T=J.byId.torre,b=A.body;b.position.set(-7,A.ride+.05,-17);b.quaternion.setFromEuler(0,Math.PI/2,0);b.angularVelocity.setZero();b.wakeUp();b.velocity.set(v,0,0);A.v=v;run(1.5);const r=[a,v,'daño '+T.damage.toFixed(2),'cayo '+!!T.fallen];if(!T.fallen){b.position.set(-30,A.ride+.1,-30);b.velocity.setZero()}return r};
// Mide la caída: velocidad máxima hacia arriba de los tramos después de tocar el piso y cuánto tardan en quedarse quietos
bot.caida=()=>{const {J,run}=bot,T=J.byId.torre;let t=0;while(T.falling&&t<15){run(.05);t+=.05}const caer=t,P=T.pieces;let up=0,alto=0,q=0;for(let s=0;s<8;s+=.05){run(.05);for(const e of P)if(s>.6){up=Math.max(up,e.body.velocity.y)}if(!q&&P.every(e=>e.body.velocity.length()<.15))q=s}return{caer,tramos:P.length,subeMax:+up.toFixed(2),quietos:q,fin:P.map(e=>[e.key,...['x','y','z'].map(k=>+e.body.position[k].toFixed(1))])}};
// Choca un objeto de cada tipo a velocidad v y mide cuánto frena la máquina y lo que se mueve el objeto
bot.objetos=(id,v)=>{const {J,run}=bot,A=J.byId[id],b=A.body,L=[],tipos={};bot.take(1);J.players[0].zoom=1;for(const e of J.ents){const k=e.tipo||(e.kind=='bloque'&&!e.slot?'bloque':0);if(k&&!tipos[k])tipos[k]=e}
for(const k in tipos){const e=tipos[k],o=e.body,g=o.position.clone(),q=o.quaternion.clone();for(let n=0;n<(e.root?3:1);n++){if(n==0){o.position.set(-42,(e.y||1.2)+.02,3);o.quaternion.set(0,0,0,1);o.velocity.setZero();o.angularVelocity.setZero();o.aabbNeedsUpdate=true;e.root||o.wakeUp()}
b.position.set(-42,A.ride+.03,-7);b.quaternion.setFromEuler(0,0,0);b.angularVelocity.setZero();b.wakeUp();let hit=0,pre=0,des=0,mv=0;const f=ev=>{if(ev.body===b&&!hit)hit=1};o.addEventListener('collide',f);
for(let i=0;i<150;i++){if(!hit){b.velocity.x=0;b.velocity.z=v;pre=v}run(1/60);if(hit&&hit<4&&++hit==4)des=b.velocity.z;mv=Math.max(mv,o.velocity.length())}o.removeEventListener('collide',f);
L.push([k,e.mass+' kg',hit?'conserva '+Math.round(des/pre*100)+'%':'no chocó','objeto vmax '+mv.toFixed(1),'corrió '+Math.hypot(o.position.x+42,o.position.z-3).toFixed(1)+' m',e.root===undefined?'':e.root?'sigue plantado':'arrancado'].join(', '));if(e.root===null)break}
o.position.copy(g);o.quaternion.copy(q);o.velocity.setZero();o.angularVelocity.setZero();o.aabbNeedsUpdate=true}return L};
// Misión 0 entera, con las teclas.
bot.aprender=()=>{const {J,p,run,aim,click,goTo}=bot,L=[],o=J.obra,vo=J.byId.volcador,ex=J.byId.excavadora,log=k=>{const antes=o.lec,m0=p.m.id;let t=0;while(o.pausa>0&&t<5){run(.1);t+=.1}L.push([k,'lec '+antes+'>'+o.lec,m0+'>'+p.m.id,'pausa '+t.toFixed(1),o.done]);foto(k)},foto=k=>{run(1.2);J.render();const q=J.players[0],v=q.meta&&q.ring.position.clone().set(q.meta.x,q.meta.y-2,q.meta.z).project(q.cam);bot.fotos.push([k+' > '+p.m.id,J.renderer.domElement.toDataURL('image/jpeg',.7),v&&[v.x.toFixed(2),v.y.toFixed(2)],q.guia.classList.contains('on')])};bot.fotos=[];foto('inicio');
run(.3);for(const q of [[-23,10],[-36,1],[-27,-10]])L.push(goTo(...q,25,false,2.6));run(.5);log('aros');if(o.lec!=1)return L;
for(let k=0;k<6&&o.lec==1;k++){aim(-3.8+(k%3)*.8-.5,5-(k%2)*1.2);run(1.8);bot.cava();const b=ex.bucketLoad;aim(vo.body.position.x+1,vo.body.position.z);run(2.2);click();run(.9);L.push([+b.toFixed(1),+vo.load.toFixed(1)])}log('excavadora');if(o.lec!=2)return L;
goTo(-31,10);J.down.add('KeyP');run(4);J.down.delete('KeyP');run(2);log('descarga '+o.dirt.toFixed(1));if(o.lec!=3)return L;
click();run(.3);for(const q of [[-3.5,13],[-3.5,-9],[-1,-10],[-1,12],[-5,12],[-5,-9]])if(o.lec==3)goTo(...q,20);log('topadora');if(o.lec!=4)return L;
for(const q of [[9,8],[4,-2],[-2,-9],[2,9],[-3,-8]])if(o.lec==4)goTo(...q,15);log('aplanadora');if(o.lec!=5)return L;
bot.cement();log('cemento');if(o.lec!=6)return L;
const g=J.byId.grua,a=J.ents.find(e=>e.tipo=='autoViejo');aim(a.body.position.x,a.body.position.z);run(1);click();let k=0;while(!g.cargo&&k++<80)run(.25);L.push(['auto',!!g.cargo]);aim(-26,11);run(8);click();run(3);log('auto '+a.body.position.x.toFixed(1)+','+a.body.position.z.toFixed(1));if(o.lec!=7)return L;
L.push(bot.stack());run(1);log('fin');return L};
// Rascacielos: un paso del molde o de la tolva. Devuelve qué hizo
bot.molde=()=>{const {J,p,run,aim,click,take}=bot,S=J.ents,m=S.find(e=>e.kind=='molde'),t=S.find(e=>e.kind=='tolva'),n=J.obra.slots.filter(s=>s.ent).length,g=()=>p.m;
const agarra=e=>{take(bot.grua||6);const q=e.body.position;aim(q.x,q.z);run(.5);click();let k=0;while(!g().cargo&&k++<120)run(.25);return !!g().cargo};
const sube=y=>{J.down.add('KeyR');for(let i=0;i<60&&g().hy<y;i++)run(.25);J.down.delete('KeyR');run(.5)},baja=y=>{J.down.add('KeyF');for(let i=0;i<60&&g().hy>y;i++)run(.25);J.down.delete('KeyF');run(.5)};
const va=(e,x,z,r=.7)=>{aim(x,z);let q=0,w=0;do{run(.25);w+=.25;q=Math.hypot(e.body.position.x-x,e.body.position.z-z)<r?q+1:0}while(w<40&&q<4);return w};
if(!m){const e=S.find(e=>e.kind=='medio'&&!e.slot&&!e.viaja&&(e.listo||!e.montado));if(!e){run(3);return 'espera camion'}if(!agarra(e))return 'no agarra medio';sube(7);va(e,e.k*1.9,0);click();run(2);return 'medio '+!!e.slot}
if(!m.slot||m.listo){const lv=m.slot?m.slot.lv:-1;if(!m.carrier&&!agarra(m))return 'no agarra molde';if(n<4){sube(.08+n*2.4+6.6);va(m,0,0)}else{run(1);va(m,-15,0,1.5);baja(6.5)}click();run(2.5);return 'molde '+(n<4?!!m.slot:'abajo '+m.body.position.y.toFixed(1))}
const bar=bot.paso('llenar');if(t.fill<.99&&t.carrier){const c=S.filter(e=>!1);va(t,15,2,1);baja(3.6);click();run(1.5)}
if(t.fill<.99)J.hooks.cargar(t,1);if(!agarra(t))return 'no agarra tolva';sube(.08+m.slot.lv*2.4+2.7+3.9);va(t,0,0,1.5);J.hit.add('KeyP');J.down.add('KeyP');run(3);J.down.delete('KeyP');run(.2);const d=bot.paso('llenar');va(t,15,2,1);baja(3.6);click();run(1.5);if(d*4%1<.01)run(5);return 'tolva '+bar.toFixed(2)+'>'+d.toFixed(2)};
// Agarra con la grúa (6 o 7) la cosa e y la suelta en x,z
bot.llevar=(e,x,z)=>{const {J,p,run,aim,click}=bot,g=p.m;aim(e.body.position.x,e.body.position.z);run(1);click();let k=0;while(!g.cargo&&k++<80)run(.25);if(!g.cargo)return 'no agarra';aim(x,z);let w=0;do{run(.5);w+=.5}while(w<25&&Math.hypot(e.body.position.x-x,e.body.position.z-z)>1.5);const a=e.body.position.y;click();run(2.5);return[k/4,w,'alto '+a.toFixed(1),e.body.position.x.toFixed(1)+','+e.body.position.z.toFixed(1)]};
bot.despejar=()=>{const {J,take}=bot;take(6);const L=J.obra.items.map((e,i)=>[e.tipo,bot.llevar(e,-13,-14+i*6)]);bot.run(1);return[L,J.steps()[0].p,J.obra.despejado]};
bot.viejo=()=>{const {J,run,aim,take}=bot,T=J.byId.torre,b=J.ents.find(e=>e.smash),N=()=>J.ents.filter(e=>e.kind=='viejo').length,L=[];take(6);aim(b.body.position.x,b.body.position.z);run(1);bot.click();let k=0;while(!T.cargo&&k++<100)run(.25);
aim(-8,2);run(4);J.down.add('KeyF');while(T.hy>4.2)run(.1);J.down.delete('KeyF');for(let i=0;i<8&&N();i++){const e=J.ents.find(e=>e.kind=='viejo').body.position,r=Math.hypot(e.x,e.z+17),a=Math.atan2(e.x,e.z+17),g=i%2?1:-1;for(const k of [g*.7,-g*.7]){aim(Math.sin(a+k)*r,-17+Math.cos(a+k)*r);run(6)}L.push(N())}aim(-14,-10);run(5);bot.click();run(2);return[L,J.ents.filter(e=>e.kind=='escombro').length,J.steps().map(s=>s.p)]};
bot.escombros=()=>{const {J,p,run,aim,click,goTo,take}=bot,o=J.obra,ex=J.byId.excavadora,vo=J.byId.volcador,L=[],E=()=>J.ents.filter(e=>e.kind=='escombro'&&!e.carrier);
for(let v=0;v<5&&!o.demolido;v++){for(let i=0;i<9&&E().length&&vo.load<7.5;i++){take(1);const c=ex.body.position,e=E().sort((a,b)=>a.body.position.distanceTo(c)-b.body.position.distanceTo(c))[0].body.position,d=Math.hypot(e.x-c.x,e.z-c.z);if(d>8.5){goTo(e.x,e.z,12,false,7.5)}
aim(e.x,e.z);run(1.8);bot.cava();const n=ex.bucketLoad;if(n<.1){L.push('erró '+d.toFixed(1));continue}
if(Math.hypot(vo.body.position.x-c.x,vo.body.position.z-c.z)>9.5){const h=ex.mdl;take(2);goTo(c.x-6,c.z+4,15,false,3);take(1)}
aim(vo.body.position.x,vo.body.position.z);run(2.5);click();run(1);L.push([n,+vo.load.toFixed(1),+(vo.rub||0).toFixed(1)])}
take(2);L.push(goTo(-14,10,20,false,4),goTo(-31,10,20));J.down.add('KeyP');run(5);J.down.delete('KeyP');run(2);L.push(['esc',+o.esc.toFixed(1),'quedan',E().length,'tierra',+o.dirt.toFixed(1)])}return[L,o.demolido]};
// Puente: carga el camión y cruza. carga = tierra en la caja
bot.cruzar=(carga)=>{const {J,run,goTo,take}=bot,vo=J.byId.volcador,b=vo.body,P=[];take(2);b.position.set(-22,1.2,0);b.quaternion.setFromEuler(0,Math.PI/2,0);b.velocity.setZero();b.wakeUp();vo.load=carga;run(1);let my=0,mn=9;const f=()=>{const p=b.position;if(Math.abs(p.x)<5){mn=Math.min(mn,p.y);my=Math.max(my,p.y)}P.push(p.x)};const k=J.tick;J.tick=d=>{k(d);f()};const t=goTo(18,0,20);J.tick=k;return{t,x:b.position.x.toFixed(1),z:b.position.z.toFixed(1),yMin:+mn.toFixed(2),yMax:+my.toFixed(2),done:J.obra.done,toast:document.querySelector('.p1 .toast').textContent}};
// Empujón con el brazo de la excavadora a otra máquina parada. modo: 'giro' (barre con el brazo) o 'avance' (la embiste con el balde adelante)
bot.brazo=(id,modo,turbo)=>{const {J,run,take,aim}=bot,A=J.byId.excavadora,B=J.byId[id],L=(m,x,z,y)=>{m.body.position.set(x,m.ride+.05,z);m.body.quaternion.setFromEuler(0,y,0);m.body.velocity.setZero();m.body.angularVelocity.setZero();m.body.wakeUp()};
J.down.clear();take(1);J.obra.n&&0;const g=modo=='giro';L(A,-38,-4,0);L(B,-38+(g?6.5:0),g?-4:14,g?0:Math.PI/2);aim(-38+(g?-3:0),g?4:3);A.hover=.5;run(1.2);A.hover=.5;const p0=B.body.position.clone();let v=0,h=0,inc=1;const T=J.tick;J.tick=d=>{T(d);v=Math.max(v,B.body.velocity.length());h=Math.max(h,B.body.position.y-p0.y);inc=Math.min(inc,B.body.quaternion.vmult({x:0,y:1,z:0}).y)};
if(g){aim(-30,-4);run(3);aim(-34,-12);run(2)}else{J.down.add('KeyW');if(turbo)J.down.add('Space');for(let i=0;i<40;i++){aim(A.body.position.x,A.body.position.z+7);run(.1)}J.down.clear();run(1)}J.tick=T;return[id,modo+(turbo?' turbo':''),'vmax '+v.toFixed(1),'corrió '+Math.hypot(B.body.position.x-p0.x,B.body.position.z-p0.z).toFixed(1),'saltó '+h.toFixed(2),'inclin '+inc.toFixed(2)].join(', ')};
bot.choques=()=>{const L=[];for(const i of ['volcador','aplanadora'])for(const a of [['giro'],['avance'],['avance',1]])L.push(bot.brazo(i,...a));for(const c of [['topadora','volcador'],['volcador','excavadora'],['volcador','excavadora',1],['cemento','aplanadora']])L.push(bot.crash(...c).join(' '));return L};
// Puente armado: carga asfalto, llena la tolva, asfalta y alisa, todo con las teclas
bot.asfaltar=()=>{const {J,p,run,goTo,take,click}=bot,vo=J.byId.volcador,as=J.byId.asfaltadora,L=[],H=()=>J.hint([p.m]).text,P=m=>m.body.position,volcar=(s)=>{J.down.add('KeyP');run(s);J.down.delete('KeyP');run(1.5)};
const cargar=()=>{take(2);L.push(['planta',goTo(-20,8.5,20,false,3),goTo(-27.5,3,15,false,2.5),goTo(-28,-8,15,false,1.5)]);run(4);L.push(['asfalto',vo.asf,+vo.load.toFixed(1),+vo.vida.toFixed(2)])};
// Entra de cola a la tolva: se pone adelante, alineado con la calle, y retrocede
const atracar=()=>{L.push([H(),goTo(-28,-16,12,false,2.5),goTo(-18,-14.5,15,false,2.5),goTo(-13.5,-8,15,false,2),goTo(-9.5,-1.2,12,false,1.5),goTo(1,0,12,false,1.5)]);L.push(goTo(P(as).x+6.4,0,20,true,.5));L.push(H())};
cargar();atracar();volcar(4);L.push(['tolva',+as.tank.toFixed(2),'camion',+vo.load.toFixed(2),H()]);
goTo(20,0,15,false,2);L.push(['espera en',P(vo).x.toFixed(1),H()]);take(8);L.push(H());goTo(-14.6,0,25,false,.5);L.push(H());click();run(1);L.push(H());L.push(goTo(9,0,40,false,.8),['asf',+J.calle.asf.toFixed(2),'tanque',+as.tank.toFixed(2),'z',+P(as).z.toFixed(2),H()]);
take(2);L.push(H());goTo(P(as).x+6.4,0,15,true,.5);volcar(3);L.push(['tolva',+as.tank.toFixed(2),'camion',+vo.load.toFixed(2)]);goTo(30,3,12,false,2.5);take(8);L.push(H(),goTo(20.5,0,25,false,.6),['asf',+J.calle.asf.toFixed(2),+as.tank.toFixed(2),J.steps().map(s=>+s.p.toFixed(2))]);return L};
bot.alisar=()=>{const {J,p,run,goTo,take}=bot,L=[];take(4);L.push(J.hint([p.m]).text);const as=J.byId.asfaltadora.body.position;L.push(goTo(17,7,12,false,2),goTo(14,.5,12,false,1));L.push(goTo(-19,0,40,false,1),J.calle.lis,J.calle.lista,J.hint([p.m]).text);return L};
// Lo mismo que edificar, pero de a un paso por vez, para no colgar la consola: await bot.obraEntera(n)
bot.obraEntera=async(n,seg=40)=>{const {J,run}=bot,t0=performance.now(),L=[],Z=()=>new Promise(r=>setTimeout(r,30));if(bot.enCurso!==n){J.elegir(n);await new Promise(r=>setTimeout(r,1200));bot.enCurso=n;run(2);if(n==2)bot.despejar();if(n==3){bot.viejo();bot.limpio()}bot.flat();run(1)}
while(!J.obra.done&&performance.now()-t0<seg*1e3){if(J.obra.def.molde&&(bot.paso('apilar')<1||J.ents.find(e=>e.kind=='molde').carrier)){L.push(bot.molde());await Z();continue}run(5);if(n==5&&bot.paso('tramos')>=1)break;for(const e of J.ents)if(e.kind=='bloque'&&!e.filled&&!e.viaja)bot.fillBlock(e);if(J.ents.some(e=>!e.slot&&!e.viaja&&(e.kind=='bloque'&&bot.paso('apilar')<1||['techo','antena','puente'].includes(e.kind)))){const r=bot.stack();L.push(...r.L.filter(x=>x[5]===false||x[0]=='no agarra').slice(0,3))}await Z()}
return[n,J.obra.done,L,J.steps().map(s=>+s.p.toFixed(2)),Math.round((performance.now()-t0)/1e3)+' s']};
