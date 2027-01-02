// Daño y reparación: los golpes fuertes gastan `vida`. Al llegar a cero, los objetos se rompen y las máquinas quedan averiadas.
import * as THREE from 'three';
import { C, G, ents, world, scene, terrain, addEntity, removeEntity, setStatic, setDynamic, plant, boxShape, boxCorners, puff } from './world.js';
import { machines, hooks, release, straighten } from './machines.js';
import { mat, glassMat, part } from './models.js';
import { abollar, APLASTADO, PEDAZOS } from './autos.js';
import { audio } from './audio.js';

// Por debajo de ROCE × umbral no hay daño; de ahí al umbral, hasta LEVE por golpe. Cualquier máquina a su velocidad máxima sin turbo (12) queda justo abajo; con turbo, arriba.
// tipo: [umbral, aguante por encima del umbral, cómo se llama]
const T = { auto: [9.4, 15, 'el auto'], autoViejo: [9.4, 15, 'el auto viejo'], barril: [12.5, 25, 'el barril'], bano: [12, 22, 'el baño'], tubo: [9.8, 15, 'el tubo'], pino: [12.5, 25, 'el bolo'], cono: [12.5, 28, 'el cono'], cartel: [12, 20, 'el cartel'], playa: [13, 56, 'la pelota'], arbol: [8.6, 8, 'el árbol'] };
const COL = { auto: ['#b46cf0', '#9fdcf5', '#5b6168'], autoViejo: ['#5fa8a0', '#8a4a2a', '#5b6168'], bano: ['#38b6c9', '#ffffff', '#2a6fd6'], arbol: ['#3fa34d', '#4fbb5d', '#8a5a30'], playa: ['#ff5b8a', '#ffffff'], tubo: ['#aab4bd', '#d6dbe0'] };
const ROCE = 0.45, LEVE = 0.06;
const MAQ = [7.5, 15], CAIDA_M = [12, 18], CAIDA_C = [10.5, 16]; // [umbral, aguante] de los golpes a máquinas y de las caídas contra el piso
const sucio = Object.assign(mat.clone(), { color: new THREE.Color('#c4bcb0') }), quemado = Object.assign(mat.clone(), { color: new THREE.Color('#77716b') }), vidrioRoto = Object.assign(glassMat.clone(), { color: new THREE.Color('#3b4750') });
const rotos = []; // { e, piezas, sacado }
const rnd = (a) => (Math.random() - 0.5) * 2 * a, vx = new THREE.Vector3(), qx = new THREE.Quaternion();
const OTROS = { bloque: 'el bloque suelto', escombro: 'el escombro', pedazo: 'los pedazos', techo: 'el techo', antena: 'la antena', puente: 'el tramo', medio: 'la mitad del molde', molde: 'el molde', tolva: 'la tolva', piso: 'el piso suelto' };
export const nombre = (e) => (e.isMachine ? (e.id === 'volcador' || e.id === 'cemento' ? 'el ' : 'la ') + e.name.toLowerCase() : e.smash ? 'la bola' : e.nom || OTROS[e.kind] || (T[e.tipo] ? T[e.tipo][2] : 'lo que está ahí'));

export function iniciarDanio() {
  for (const e of ents) if (e.kind === 'cosa' && T[e.tipo]) e.vida = 1;
  for (const m of machines) if (!m.fixed) m.vida = 1;
}
function golpear(e, v, piso, k = 1, coraza = 1, fijo = 0) {
  if (e.vida === undefined || e.gone || e.roto || e.rota || e.root || e.tween) return;
  const [u, r] = piso ? (e.isMachine ? CAIDA_M : CAIDA_C) : e.isMachine ? MAQ : T[e.tipo];
  // Roces: nada. Choques sin turbo: un poco. Por encima de `u` (turbo, caídas altas): mucho más
  let d = fijo || (v > u ? (piso ? 0 : LEVE) + (v - u) / r : piso ? 0 : (LEVE * (v - u * ROCE)) / (u * (1 - ROCE))); if (d <= 0) return;
  if (e.tipo === 'arbol') { k = Math.max(k, 2); if (d <= LEVE) d *= 2; } // un árbol ya volteado se astilla fácil
  if (G.time - (e.golT ?? -9) > 0.5) { e.golT = G.time; e.golD = 0; } // los contactos de un mismo choque cuentan una vez: el más fuerte
  const antes = e.vida; d = piso ? Math.min(d, 0.6) : v > u ? Math.min(d * k, k > 2 ? 2 : 0.4 * k) : d; d *= coraza; if (d <= 0) return; e.vida -= Math.max(0, d - e.golD); e.golD = Math.max(e.golD, d);
  if (e.vida <= 0 && !(e.deMision && !APLASTADO[e.tipo])) return e.isMachine ? averiar(e) : romper(e);
  e.vida = Math.max(e.vida, 0.02);
  { const p = e.body.position; puff(p.x, p.y + 0.8, p.z, 12, ['#ffd21f', '#ffffff', ...(COL[e.tipo] || ['#8d969f'])], { speed: 5, size: 0.16, spread: 1.6, up: 1.3 }); audio.clank(); }
  if (e.isMachine) { vestir(e); if (antes >= 0.35 && e.vida < 0.35) { audio.bad(); e.player && e.player.say('¡Cuidado! La máquina está muy golpeada'); } }
  else if (['auto', 'autoViejo', 'barril', 'bano'].includes(e.tipo)) { // se abolla desde el primer golpe fuerte
    const n = e.vida < 0.5 ? 2 : e.vida < 0.97 ? 1 : 0; if (n > (e.abollado || 0)) { e.abollado = n; e.geo0 = e.geo0 || e.mesh.geometry; e.mesh.geometry = abollar(e.geo0, [0, 0.09, 0.19][n], [1, 0.96, 0.88][n], [0, 0.08, 0.22][n]); }
  }
}
const suelto = (e) => machines.forEach((c) => { if (c.cargo === e) release(c, true); if (c.auto && c.auto.ent === e) c.auto = null; });

/* ---------- Pedazos ---------- */
// `obj` ya está dibujado en el marco de `e`: se centra en su caja y sale volando como cuerpo aparte
function pedazo(e, obj, masa, empuje) {
  obj.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3()), h = b.getSize(new THREE.Vector3()).multiplyScalar(0.46), g = new THREE.Group(), B = e.body, q = new THREE.Quaternion(B.quaternion.x, B.quaternion.y, B.quaternion.z, B.quaternion.w);
  for (const k of ['x', 'y', 'z']) h[k] = Math.max(h[k], 0.07);
  obj.position.sub(c); g.add(obj); vx.copy(c).applyQuaternion(q);
  const p = addEntity({ kind: 'pedazo', tipo: 'barril', mass: masa, pesado: false, sinBrazo: true, mesh: g, pos: [B.position.x + vx.x, B.position.y + vx.y, B.position.z + vx.z], attachY: h.y, linDamp: 0.05, angDamp: 0.4, shapes: [boxShape(h.x, h.y, h.z)], contacts: boxCorners(h.x, h.y, h.z).map((c) => ({ ...c, s: 0.4 })) });
  p.body.quaternion.copy(B.quaternion); p.body.collisionResponse = false; p.suelta = 0.55; p.centro = c.clone();
  const l = Math.hypot(vx.x, vx.z) || 1, k = empuje;
  p.body.velocity.set(B.velocity.x * 0.5 + (vx.x / l) * k + rnd(1.5), 4 + Math.random() * 3, B.velocity.z * 0.5 + (vx.z / l) * k + rnd(1.5)); p.body.angularVelocity.set(rnd(5), rnd(4), rnd(5)); p.body.wakeUp();
  return p;
}
const ruido = (e, fuerte) => { const p = e.body.position, col = e.isMachine ? ['#5b6168', '#ffb514', '#8d969f'] : COL[e.tipo] || ['#ffffff', '#ff7a1a']; puff(p.x, p.y + 0.4, p.z, fuerte ? 45 : 26, col, { speed: 6, size: 0.24, spread: 2, up: 1.3 }); audio.thud(12, e.mass); audio.clank(); G.shakes.push({ x: p.x, z: p.z, a: fuerte ? 0.45 : 0.2 }); };
function romper(e) {
  suelto(e); ruido(e, e.mass > 500);
  const piezas = (PEDAZOS[e.tipo] ? PEDAZOS[e.tipo]() : []).map((l) => pedazo(e, part(l), Math.max(4, Math.min(60, e.mass / 12)), 3));
  const R = { e, piezas, sacado: !APLASTADO[e.tipo] };
  if (R.sacado) removeEntity(e); else { e.geo0 = e.geo0 || e.mesh.geometry; e.mesh.geometry = APLASTADO[e.tipo](e.geo0); e.roto = true; }
  e.vida = 0; rotos.push(R);
}

/* ---------- Máquinas averiadas ---------- */
const CAE = { excavadora: ['stick'], topadora: ['blade'], volcador: ['bed'], cemento: ['drum'], grua: ['boom'], aplanadora: ['drum'], asfaltadora: ['plancha'] };
function vestir(m) { // de limpia a sucia y a quemada
  const k = m.rota ? 2 : m.vida < 0.7 ? 1 : 0; if (k === (m.traje || 0)) return; m.traje = k;
  m.mesh.traverse((o) => { if (!o.isMesh) return; o.userData.m0 = o.userData.m0 || o.material; const a = o.userData.m0; o.material = a === mat ? [mat, sucio, quemado][k] : a === glassMat && k === 2 ? vidrioRoto : a; });
}
function averiar(m) {
  suelto(m); if (m.cargo) release(m, true); m.auto = null; m.vida = 0; m.rota = true; m.arreglo = null; ruido(m, true); audio.creak(); vestir(m);
  const p = m.mdl, nodos = [...CAE[m.id].map((k) => p[k]), ...(p.steerN !== undefined && p.wheels && m.id !== 'aplanadora' ? p.wheels.filter((w) => w.position.x > 0) : [])];
  m.mesh.position.copy(m.body.position); m.mesh.quaternion.copy(m.body.quaternion); m.mesh.updateMatrixWorld(true);
  const inv = m.mesh.matrixWorld.clone().invert(), piezas = [];
  m.ocultos = nodos;
  nodos.forEach((n, i) => {
    const o = n.clone(); new THREE.Matrix4().multiplyMatrices(inv, n.matrixWorld).decompose(o.position, o.quaternion, o.scale); n.visible = false;
    piezas.push(pedazo(m, o, i < CAE[m.id].length ? 260 : 70, i < CAE[m.id].length ? 5.5 : 3.5));
  });
  // Sin esas ruedas, el chasis se apoya en el piso de ese lado
  m.bajos = m.contacts.filter((c) => c.wheel && (m.id === 'aplanadora' ? c.p.z > 0 : p.wheels && c.p.x > 0)); m.bajos.forEach((c) => { c.p.y += 0.45; });
  if (m.hookMesh) m.hookMesh.visible = m.rope.visible = false;
  if (m.id === 'excavadora') p.boom.rotation.x = -0.15;
  if (p.heap) p.heap.visible = false; if (p.heap && p.cas) p.cas.visible = false;
  rotos.push({ e: m, piezas, sacado: false });
  m.player && m.player.say('¡Se rompió! Hay que repararla');
}

/* ---------- Reparar: cada pedazo vuelve a su lugar ---------- */
function lugar(e) { // el sitio libre más cercano a donde quedó
  const p = e.body.position, r = Math.min(2.4, e.body.boundingRadius), libre = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 55 && !ents.some((o) => o !== e && o.kind !== 'pedazo' && o.body.collisionResponse && Math.hypot(o.body.position.x - x, o.body.position.z - z) < r + (o.fixed ? 1.5 : Math.min(3, o.body.boundingRadius)));
  for (let k = 0; k < 40; k++) { const a = k * 2.4, d = k * 0.3, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (libre(x, z)) return [x, z]; }
  return [p.x, p.z];
}
// Altura a la que nada queda enterrado, con el cuerpo en x, z y girado q
function altura(e, x, z, q, y0) { let y = -99; for (const c of e.contacts) { const r = q.vmult(c.p); y = Math.max(y, terrain.top(x + r.x, z + r.z, y0) + c.r - r.y); } return y; }
// Apoyado según la pendiente: si quedara horizontal en una lomada, el piso lo despediría hacia arriba
function apoyo(e, x, z, yaw, y0) {
  const q = new C.Quaternion().setFromEuler(0, yaw, 0); if (e.tipo === 'arbol' || !e.contacts.length) return q;
  const a = Math.max(0.3, ...e.contacts.map((c) => Math.abs(c.p.x))), l = Math.max(0.3, ...e.contacts.map((c) => Math.abs(c.p.z))), h = (u, w) => { const r = q.vmult(new C.Vec3(u, 0, w)); return terrain.top(x + r.x, z + r.z, y0); };
  const n = q.vmult(new C.Vec3((h(-a, l) + h(-a, -l) - h(a, l) - h(a, -l)) / (4 * a), 1, (h(a, -l) + h(-a, -l) - h(a, l) - h(-a, l)) / (4 * l))); n.normalize();
  return new C.Quaternion().setFromVectors(C.Vec3.UNIT_Y, n).mult(q);
}
function reparar(R) {
  if (R.yendo) return; R.yendo = true; suelto(R.e);
  const e = R.e, b = e.body, m = e.isMachine, [x, z] = m ? [b.position.x, b.position.z] : lugar(e);
  const f = b.quaternion.vmult(C.Vec3.UNIT_Z), yaw = Math.abs(f.x) + Math.abs(f.z) > 0.2 ? Math.atan2(f.x, f.z) : 0, q1 = apoyo(e, x, z, yaw, b.position.y), y = e.tipo === 'arbol' || !e.contacts.length ? terrain.top(x, z, b.position.y) + (e.y ?? e.pos[1]) + 0.03 : altura(e, x, z, q1, b.position.y) + 0.02, p1 = new C.Vec3(x, y, z);
  R.p1 = p1; R.q1 = q1; audio.jump();
  if (!R.sacado) { setStatic(e); e.tween = { t: 0, dur: 0.7, p0: b.position.clone(), p1, q0: b.quaternion.clone(), q1 }; }
  qx.set(q1.x, q1.y, q1.z, q1.w);
  const n = R.piezas.length; if (!n) R.fin = 0.75;
  R.piezas.forEach((o, i) => {
    suelto(o); setStatic(o); o.body.collisionResponse = false; vx.copy(o.centro).applyQuaternion(qx);
    o.tween = { t: -0.4 - i * 0.22, dur: 0.8, p0: o.body.position.clone(), p1: new C.Vec3(x + vx.x, y + vx.y, z + vx.z), q0: o.body.quaternion.clone(), q1: q1.clone(), done: () => { audio.clank(); if (i === n - 1) R.fin = 0; } };
  });
}
function terminar(R, quieto) { // deja todo como nuevo, de una vez
  const e = R.e, b = e.body, i = rotos.indexOf(R); if (i >= 0) rotos.splice(i, 1);
  R.piezas.forEach((o) => { suelto(o); if (!o.gone) removeEntity(o); });
  e.tween = null; e.vida = 1; e.golT = -9;
  if (R.sacado) { e.gone = false; ents.push(e); scene.add(e.mesh); world.addBody(b); }
  if (R.p1) { b.position.copy(R.p1); b.quaternion.copy(R.q1); if (e.tipo !== 'arbol' && e.contacts.length) b.position.y = Math.max(b.position.y, altura(e, b.position.x, b.position.z, b.quaternion, b.position.y) + 0.02); }
  if (e.geo0) { e.mesh.geometry = e.geo0; e.roto = false; e.abollado = 0; }
  if (e.isMachine) {
    m0(e);
  }
  setDynamic(e); b.velocity.setZero(); b.angularVelocity.setZero(); b.collisionResponse = true;
  if (e.tipo === 'arbol' && R.p1) plant(e, 17, true);
  if (!quieto) { puff(b.position.x, b.position.y + 1, b.position.z, 24, ['#ffd21f', '#ffffff', '#35b56a'], { speed: 4, up: 1.6, size: 0.2, spread: 2 }); audio.good(); }
}
function m0(m) {
  if (!m.rota) return; m.rota = false; vestir(m); m.ocultos.forEach((n) => { n.visible = true; }); m.bajos.forEach((c) => { c.p.y -= 0.45; });
  if (m.hookMesh) { m.hookMesh.visible = m.rope.visible = true; m.fold = 1; m.ang = 0; m.angV = 0; m.volc = false; m.cae = 0; }
}
const cerca = (m) => { const p = m.fixed ? m.hook : m.body.position; let best = null, bd = m.fixed ? 9 : 13; for (const R of rotos) if (!R.yendo && R.e !== m) { const q = R.e.body.position, d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = R; } } return best; };
const volcada = (m) => !m.fixed && m.body.quaternion.vmult(C.Vec3.UNIT_Y).y < 0.7;
// Tecla T: arregla la máquina propia; si no hace falta, lo que haya roto cerca; y si no hay nada, endereza
export function arreglar(m) {
  const R = rotos.find((r) => r.e === m); if (R) { R.quien = m.player; return reparar(R); }
  if (m.fallen || volcada(m)) return straighten(m);
  const c = cerca(m); if (c) { c.quien = m.player; return reparar(c); }
  straighten(m);
}
// Qué cartel mostrar: { propia } si la máquina está rota, { otra } si hay algo roto cerca
export function avisoRoto(m) { const R = rotos.find((r) => r.e === m); if (R) return { propia: true, yendo: R.yendo }; if (m.fallen) return null; const c = cerca(m); return c ? { otra: nombre(c.e) } : null; }
hooks.sana = (m) => { const R = rotos.find((r) => r.e === m); if (R) terminar(R, true); if (m.vida !== undefined) { m.vida = 1; vestir(m); } };
hooks.repararTodo = () => { while (rotos.length) terminar(rotos[0], true); for (const e of ents) if (e.vida !== undefined) { e.vida = 1; if (e.geo0) e.mesh.geometry = e.geo0; e.abollado = 0; } };

/* ---------- Barra que aparece sobre lo golpeado ---------- */
const barras = [];
function barra(e, v) {
  let b = barras.find((q) => q.e === e);
  if (!b) {
    if (barras.length > 7) { b = barras.shift(); } else { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 24; const tex = new THREE.CanvasTexture(cv), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false })); s.scale.set(3.2, 0.6, 1); s.renderOrder = 9; scene.add(s); b = { cv, tex, s }; }
    b.e = e; b.v = -1; barras.push(b);
  }
  b.t = 3.5; if (Math.abs(v - b.v) < 0.004) return; b.v = v;
  const g = b.cv.getContext('2d'); g.fillStyle = '#23272b'; g.fillRect(0, 0, 128, 24); g.fillStyle = '#5b6168'; g.fillRect(4, 4, 120, 16); g.fillStyle = color(v); g.fillRect(4, 4, 120 * Math.max(0, v), 16); b.tex.needsUpdate = true;
}
export const color = (v) => (v > 0.6 ? '#35b56a' : v > 0.35 ? '#ffb514' : '#e8453c');
// Estado de una máquina, de 0 a 1 (la torre lleva su propia cuenta)
export const estado = (m) => (m.fixed ? (m.fallen ? 0 : 1 - m.damage) : m.vida);
function moverBarras(dt) {
  for (const e of ents) if (e.golT !== undefined && G.time - e.golT < 0.1 && G.time >= e.golT) barra(e, e.fixed ? estado(e) : e.vida);
  for (const b of barras) { b.t -= dt; b.s.visible = b.t > 0 && !b.e.gone; const p = b.e.body.position; if (b.e.fixed) b.s.position.set(p.x, 7, p.z); else b.s.position.set(p.x, p.y + b.e.attachY + 1.6, p.z); }
}
export function updateDanio(dt) {
  moverBarras(dt);
  for (const g of G.golpes.splice(0)) golpear(...g);
  for (const R of rotos.slice()) {
    for (const o of R.piezas) if (o.suelta > 0 && (o.suelta -= dt) <= 0 && !R.yendo) { o.body.collisionResponse = true; o.noBounce = true; }
    if (R.fin !== undefined && (R.fin -= dt) <= 0) { const n = nombre(R.e); terminar(R); for (const q of new Set([R.quien, R.e.player])) q && q.say('¡Listo! Quedó como nuevo: ' + n); }
  }
  for (const m of machines) {
    if (m.vida === undefined) continue;
    if (!m.rota && m.vida < 1) { m.vida = Math.min(1, m.vida + 0.001 * dt); vestir(m); }
    if (m.vida < 0.5 && Math.random() < dt * (m.rota ? 9 : 4)) { const p = m.body.position; puff(p.x, p.y + 1.2, p.z, 1, m.rota ? ['#4a4e54', '#6b7077'] : '#a9adb2', { size: m.rota ? 0.5 : 0.36, spread: 1, speed: 0.5, vy: 1.8, g: -1.2, life: 1.8 }); }
  }
}
export { rotos };
