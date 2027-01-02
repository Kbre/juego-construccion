// Las 7 máquinas y la asfaltadora, que solo está en la misión del puente: manejo arcade + herramienta que sigue el punto al que apunta el jugador.
import * as THREE from 'three';
import * as M from './models.js';
import * as Q from './maquinas.js';
import { C, DT, G, world, setStatic, setDynamic, terrain, ents, scene, addEntity, removeEntity, hitRoot, uproot, APLASTA, palazo, boxShape, boxCorners, puff, PESADO } from './world.js';
import { audio } from './audio.js';
import { S } from './terrain.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const to = (v, t, d) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));
const V = () => new THREE.Vector3();
export const machines = [];
export const hooks = {}; // funciones que define el módulo de misiones
export const DUMP = { x: -30, z: 10, r: 7 }, MIX = { x: 28, z: 6, r: 4.5 }, PLANTA = { x: -28, z: -9, r: 4.5 }, TOLVA = 5; // TOLVA: cuánto asfalto entra en la asfaltadora
export const TABLERO = 1 << 21; // grupo del piso de los puentes
const SIN = 2 | PESADO | 0b11111111000; // con esto el brazo no choca por el motor: lo resuelve empujar()
export const TRUCK_CAP = 8, TANK = 4, SCOOP = 2;

// En el orden en que se usan en la obra: de acá salen los números del menú y del teclado
const DEF = [
  { id: 'excavadora', name: 'Excavadora', model: Q.excavator, mass: 2600, ride: 0.95, speed: 6, acc: 5.5, turn: 1.3, tank: true, w: [[1.25, 1.7], [1.25, -1.7], [-1.25, 1.7], [-1.25, -1.7]],
    boxes: [[1.6, 0.4, 1.95, 0, 0.6, 0], [1.35, 0.75, 1.6, 0, 1.75, -0.3], [1.6, 0.3, 1.8, 0, 0.5, 0]], top: 3.2, home: [-4, 13.2, Math.PI], cam: [15, 0.55],
    help: ['Mantené clic: cavar · Clic: soltar', 'Rueda: brazo arriba y abajo'] },
  { id: 'volcador', name: 'Camión volcador', model: Q.dumper, mass: 2200, ride: 0.95, speed: 12, acc: 6, turn: 1.2, w: [[1.25, 2.2], [1.25, -2.5], [-1.25, 2.2], [-1.25, -2.5]],
    boxes: [[1.25, 0.4, 3.3, 0, 0.95, 0], [1.15, 0.9, 0.62, 0, 2.05, 1.92], [1.45, 0.1, 2.05, 0, 1.5, -1.05], [0.09, 0.65, 2.05, 1.4, 2.18, -1.05], [0.09, 0.65, 2.05, -1.4, 2.18, -1.05], [1.45, 0.8, 0.09, 0, 2.35, 0.85], [1.55, 0.35, 3.1, 0, 0.6, 0], [1.2, 0.75, 0.6, 0, 1.18, 3.03]], top: 3.4, home: [-11.5, 10.5, -Math.PI / 2], cam: [16, 0.5],
    help: ['Mantené clic: levantar la caja', 'La tierra cae por atrás'] },
  { id: 'topadora', name: 'Topadora', model: Q.dozer, mass: 3000, ride: 0.95, speed: 7, acc: 8.5, turn: 1.3, tank: true, w: [[1.35, 1.8], [1.35, -1.8], [-1.35, 1.8], [-1.35, -1.8]],
    boxes: [[1.7, 0.7, 2.05, 0, 0.9, 0], [0.85, 0.87, 0.87, 0, 2.63, -0.85], [2.3, 0.5, 0.2, 0, 1.05, 2.9], [0.6, 0.5, 1.1, 0, 1.6, 1.3]], top: 3.5, home: [7, 17, Math.PI], cam: [14, 0.55],
    help: ['Clic: bajar / subir la pala', 'Avanzá para emparejar la tierra'] },
  { id: 'aplanadora', name: 'Aplanadora', model: Q.roller, mass: 2800, ride: 0.95, speed: 7, acc: 5.5, turn: 1.2, w: [[1.2, 1.8], [1.05, -1.5], [-1.2, 1.8], [-1.05, -1.5]],
    boxes: [[1.4, 0.5, 2.6, 0, 0.95, 0], [0.72, 0.5, 1.4, 0, 1.55, -1.65], [0.95, 0.95, 0.85, 0, 2.65, -0.72]], top: 3.6, home: [17, 13, -2.2], cam: [14, 0.55],
    help: ['Pasá por arriba para alisar', 'Sirve para los últimos retoques'] },
  { id: 'cemento', name: 'Camión de cemento', model: Q.mixer, mass: 2300, ride: 0.95, speed: 11, acc: 5.5, turn: 1.2, w: [[1.25, 2.2], [1.25, -2.5], [-1.25, 2.2], [-1.25, -2.5]],
    boxes: [[1.25, 0.4, 3.3, 0, 0.95, 0], [1.15, 0.9, 0.62, 0, 2.05, 1.92], [1.2, 1.2, 2, 0, 2.7, -1], [1.55, 0.35, 3.1, 0, 0.6, 0], [1.2, 0.75, 0.6, 0, 1.18, 3.03]], top: 4.1, home: [41, 6, -Math.PI / 2], cam: [15, 0.6],
    help: ['Mantené clic: echar cemento', 'Cargá cemento junto al silo'] },
  { id: 'torre', name: 'Grúa torre', model: Q.tower, fixed: true, mass: 0, ride: 9, top: 24, boxes: [[0.85, 11, 0.85, 0, 12, 0], [0.5, 0.6, 19.5, 0, 23.4, 11.5], [1.2, 1.5, 1.2, 0, 22.3, -7.6]], home: [0, -17, 0], crane: true, minR: 3, maxR: 30, slew: 0.34, slewA: 0.3, reachV: 4.5, cam: [37, 0.82],
    help: ['Clic: agarrar / soltar', 'Rueda: gancho arriba y abajo'] },
  { id: 'grua', name: 'Grúa móvil', model: Q.crane, mass: 3600, ride: 0.95, speed: 9, acc: 4.8, turn: 1, w: [[1.35, 3], [1.35, -3.3], [-1.35, 3], [-1.35, -3.3]],
    boxes: [[1.45, 0.5, 4.1, 0, 1.05, 0], [1.1, 0.7, 1.6, 0, 2.3, -1.4], [1.35, 0.92, 0.68, 0, 1.33, 3.55], [1.65, 0.35, 3.8, 0, 0.6, 0]], top: 3, home: [-21, 24, -2], crane: true, minR: 5.5, maxR: 18, slew: 0.6, slewA: 0.7, reachV: 4.5, cam: [25, 0.55],
    help: ['Clic: agarrar / soltar', 'Rueda: gancho arriba y abajo', 'Frená para desplegar la pluma'] },
  { id: 'asfaltadora', name: 'Asfaltadora', model: Q.paver, solo: true, mass: 3200, ride: 0.95, speed: 5.5, acc: 5, turn: 1, tank: true, w: [[1.1, 1.7], [1.1, -1.7], [-1.1, 1.7], [-1.1, -1.7]],
    boxes: [[1.45, 0.45, 2, 0, 0.9, 0], [1.15, 0.5, 0.95, 0, 1.65, -0.55], [1.2, 0.9, 0.85, 0, 3.15, -1.35], [1.65, 0.5, 0.9, 0, 1.2, 1.95], [1.6, 0.3, 0.45, 0, 1, -3]], top: 4.1, home: [-36, 0, Math.PI / 2], cam: [15, 0.6],
    help: ['Clic: bajar / subir la parte de atrás', 'Abajo y avanzando, asfalta'] },
];

const CASCOTE = '#a89f92', ASFALTO = Q.ASFALTO, asfMat = new THREE.MeshPhongMaterial({ color: ASFALTO, shininess: 30, specular: 0x222222 });
const ropeMat = new THREE.MeshBasicMaterial({ color: '#30343a' });
DEF.forEach((d, i) => {
  const mdl = d.model(), g = new THREE.Group();
  mdl.root.position.y = -d.ride; g.add(mdl.root);
  const y0 = d.ride, [hx, hz, yaw] = d.home;
  const contacts = d.fixed ? [] : [
    ...d.w.map(([x, z]) => ({ p: new C.Vec3(x, -y0, z), r: 0, wheel: true })),
    ...boxCorners(1.2, 0.5, d.w[0][1], d.top - 0.5 - y0).filter((c) => c.p.y > d.top - 0.6 - y0),
  ];
  const m = addEntity({
    ...d, kind: 'machine', isMachine: true, num: i + 1, mesh: g, contacts, model: d.model, mdl, angDamp: 0.35,
    shapes: d.boxes.map(([a, b, c, x, y, z]) => boxShape(a, b, c, [x, y - y0, z])), pos: [hx, y0, hz], yaw, attachY: d.top - y0,
    v: 0, spin: 0, ang: 0, angV: 0, rad: 9, input: { t: 0, s: 0 }, tool: V(), player: null,
  });
  m.body.collisionFilterGroup = 1 << (i + 3);
  m.body.shapes.forEach((q) => { q.collisionFilterMask = ~TABLERO; }); // sobre los puentes andan con sus ruedas (ver terrain.decks)
  if (d.id === 'excavadora') {
    Object.assign(m, { rad: 5.5, h: 3, hover: 2, bucketLoad: 0, curl: -2.9, phase: 'libre', pt: 0 });
    const a = (m.arm = new C.Body({ type: C.Body.KINEMATIC, mass: 0, collisionFilterGroup: 2, collisionFilterMask: ~SIN }));
    a.addShape(new C.Sphere(0.75)); a.position.set(0, 60, 0); a.allowSleep = false; a.armOf = m; world.addBody(a);
  }
  if (d.id === 'topadora') Object.assign(m, { blade: false, carried: 0, bladeY: 0.9 });
  if (d.id === 'volcador') Object.assign(m, { load: 0, bed: 0 });
  if (d.id === 'cemento') Object.assign(m, { tank: 1.5, isTracked: false });
  if (d.fixed) {
    Object.assign(m, { sway: 0, damage: 0, hitT: 0, pieces: [], onHit: (v, o) => {
      if (o.gentle) return;
      m.pego = o.player || (o.armOf || o.carrier || {}).player;
      const b = o.body.velocity; // solo cuenta la velocidad horizontal
      hurt(m, Math.min(v, Math.hypot(b.x, b.z)) * Math.min(1, o.mass / 2200) * (o.smash ? 2 : APLASTA[o.id] > 2 ? 1.4 : 1), b);
    } });
    // La base de hormigón es un cuerpo aparte: queda en su lugar aunque la torre se caiga
    addEntity({ kind: 'base', mass: 0, mesh: new THREE.Group(), pos: [hx, 0, hz], shapes: [boxShape(2, 0.5, 2, [0, 0.5, 0])], contacts: [], onHit: (v, o) => m.onHit(v, o) });
  }
  if (d.crane) {
    Object.assign(m, { hy: 9, tip: V(), hook: V().set(hx, 9, hz), hv: V(), cargo: null, auto: null });
    m.hookMesh = M.hook(); m.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 5), ropeMat);
    scene.add(m.hookMesh, m.rope);
  }
  if (d.id === 'excavadora') m.limbs = [limb(m, [0.3, 0.35, 2]), limb(m, [0.25, 0.3, 1.4])];
  if (d.id === 'grua') { // fold: 1 = pluma guardada. El contacto de la punta la frena contra el piso si vuelca
    m.limbs = [limb(m, [0.4, 0.45, 8])]; m.punta = { p: new C.Vec3(0, 20, 0), r: 0.4, s: 0.03 }; m.contacts.push(m.punta);
    Object.assign(m, { fold: 1, andando: 0, cae: 0, riesgo: 0, peso: 0, volc: false });
  }
  machines.push(m); if (d.id === 'asfaltadora') Object.assign(m, { plancha: false, baja: 0 });
});
export const byId = Object.fromEntries(machines.map((m) => [m.id, m]));
DEF.forEach((d, i) => { machines[i].tracked = d.tank === true; if (d.solo) { machines[i].tank = 0; removeEntity(machines[i]); } });
export const todas = [...machines]; machines.pop(); // la asfaltadora entra y sale con su misión (ver calle.js)
hooks.ponerCuerpo = (m) => { world.addBody(m.body); m.body.aabbNeedsUpdate = true; };

export function sendHome(m) {
  hooks.sana && hooks.sana(m);
  if (m.fixed) return raise(m);
  const b = m.body;
  machines.forEach((c) => { if (c.cargo === m) release(c, true); });
  if (m.cargo) release(m, true);
  if (m.id === 'grua') Object.assign(m, { fold: 1, ang: 0, angV: 0, cae: 0, volc: false, riesgo: 0 });
  b.position.set(m.home[0], terrain.height(m.home[0], m.home[1]) + m.ride + 0.3, m.home[1]);
  b.quaternion.setFromEuler(0, m.home[2], 0); b.velocity.setZero(); b.angularVelocity.setZero(); b.wakeUp();
}
export const heading = (b) => { const f = b.quaternion.vmult(C.Vec3.UNIT_Z); return Math.atan2(f.x, f.z); };
export function straighten(m) {
  if (m.fixed) return raise(m);
  const b = m.body, y = heading(b); m.volc = false;
  b.position.y += 1.8; b.quaternion.setFromEuler(0, y, 0); b.velocity.setZero(); b.angularVelocity.setZero(); b.wakeUp(); audio.jump();
}
export function jump(m) {
  if (m.fixed || m.rota || !(m.ground || m.bodyGround)) return;
  m.body.wakeUp(); m.body.velocity.y = 10.5; audio.jump();
  puff(m.body.position.x, m.body.position.y - 0.5, m.body.position.z, 14, '#e6cfa8', { speed: 4, size: 0.3, spread: 3 });
}

/* ---------- Caída de la grúa torre ---------- */
// Los golpes fuertes suman daño (que se repara solo, de a poco). Aguanta varios: ninguno la tira de una.
function hurt(m, p, v) {
  if (m.fallen) return;
  if (p > 1) m.sway = Math.max(m.sway, Math.min(0.035, p * 0.003));
  if (p < 6 || m.hitT > 0) return; // los roces no cuentan
  m.hitT = 1.2; m.damage += p < 12.5 ? 0.04 * (p - 5) / 7.5 : Math.min(p > 30 ? 0.5 : 0.34, 0.12 + (p - 12.5) / 45); m.golT = G.time;
  if (m.damage >= 1) m.topple = new C.Vec3(v.x, 0, v.z);
  else { audio.creak(); m.warn = true; }
}
const PIVOT = new THREE.Vector3(0, 1, 0), fQ = new THREE.Quaternion(), fP = new THREE.Vector3(), fA = new THREE.Vector3(), fB = new THREE.Vector3();
function topple(m, v) {
  if (m.cargo) release(m, true);
  const l = Math.hypot(v.x, v.z) || 1;
  Object.assign(m, { auto: null, fallen: true, falling: true, damage: 0, sway: 0, tilt: 0.02, tiltV: 0.12, axis: new THREE.Vector3(v.z / l, 0, -v.x / l) });
  m.mdl.root.rotation.set(0, 0, 0); m.hookMesh.visible = m.rope.visible = false;
  world.removeBody(m.body);
  audio.creak(); m.player && m.player.say('¡Se cae la grúa!');
}
// Cae rígida, girando desde el pie, hasta tocar algo; ahí se desarma
function fall(m, dt) {
  const u = m.mdl.upper;
  m.tiltV += 1.35 * Math.sin(m.tilt) * dt; m.tilt += m.tiltV * dt;
  u.quaternion.setFromAxisAngle(m.axis, m.tilt); u.position.copy(PIVOT).sub(fP.copy(PIVOT).applyQuaternion(u.quaternion));
  m.mesh.updateMatrixWorld(true);
  const lines = [[u, [0, 3, 0], [0, 23, 0]], [m.mdl.turret, [0, 0.3, -8.5], [0, 0.3, 31]]];
  let touch = m.tilt > 1.75;
  for (const [o, a, b] of lines) {
    o.localToWorld(fA.set(...a)); o.localToWorld(fB.set(...b));
    for (let i = 0; i <= 12 && !touch; i++) { const t = i / 12, x = fA.x + (fB.x - fA.x) * t, z = fA.z + (fB.z - fA.z) * t; if (fA.y + (fB.y - fA.y) * t < terrain.height(x, z) + 0.6) touch = true; }
    if (!touch && m.tilt > 0.12) { bA.copy(fA); bB.copy(fB); world.raycastAll(bA, bB, { collisionFilterMask: ~2 }, (r) => { if (r.body.ent && r.body.ent.kind !== 'base') touch = true; }); }
  }
  if (touch) shatter(m);
}
const rnd = (a) => (Math.random() - 0.5) * 2 * a;
function shatter(m) {
  m.falling = false;
  const W = m.axis.clone().multiplyScalar(m.tiltV), foot = new THREE.Vector3(m.home[0], 1, m.home[1]);
  for (const k in M.TOWER) {
    const t = M.TOWER[k], src = m.mdl.pieces[k], par = src.parent, g = new THREE.Group(), copy = src.clone(), cy = t.jib ? t.c[1] - 23 : t.c[1];
    copy.position.set(-t.c[0], -cy, -t.c[2]); copy.visible = true; g.add(copy);
    par.localToWorld(fP.set(t.c[0], cy, t.c[2])); par.getWorldQuaternion(fQ);
    const e = addEntity({ kind: 'tramo', key: k, mass: 1000, mu: 0.45, noBounce: true, linDamp: 0.12, angDamp: 0.6, mesh: g, pos: [fP.x, fP.y, fP.z], attachY: t.h[1], shapes: [boxShape(...t.h)], contacts: boxCorners(...t.h) });
    e.body.quaternion.set(fQ.x, fQ.y, fQ.z, fQ.w);
    const vel = W.clone().cross(fP.clone().sub(foot)).clampLength(0, 13);
    e.body.velocity.set(vel.x + rnd(7), Math.min(vel.y, 0), vel.z + rnd(7)); e.body.angularVelocity.set(W.x * 0.35, (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 2), W.z * 0.35); e.body.wakeUp(); // se desparraman un poco
    m.pieces.push(e);
  }
  m.mdl.upper.visible = false;
  audio.thud(14, 6000); audio.clank(); G.shakes.push({ x: m.home[0], z: m.home[1], a: 0.5 });
}
// Se vuelve a armar: cada tramo viaja a su lugar, de abajo hacia arriba
function raise(m) {
  if (!m.fallen || m.falling || m.raising) return;
  m.raising = true; audio.jump();
  const q = new C.Quaternion(), cs = Math.cos(m.ang), sn = Math.sin(m.ang);
  m.pieces.forEach((e, i) => {
    machines.forEach((c) => { if (c.cargo === e) release(c, true); if (c.auto && c.auto.ent === e) c.auto = null; });
    const t = M.TOWER[e.key], z = t.c[2]; setStatic(e); e.body.collisionResponse = false;
    q.setFromEuler(0, t.jib ? m.ang : 0, 0);
    e.tween = { t: -i * 0.35, dur: 1.1, p0: e.body.position.clone(), p1: new C.Vec3(m.home[0] + sn * z, t.c[1], m.home[1] + cs * z), q0: e.body.quaternion.clone(), q1: q.clone(), done: () => {
      audio.clank();
      if (i < m.pieces.length - 1) return;
      m.pieces.forEach(removeEntity); m.pieces = []; m.raising = m.fallen = false; m.hy = 9;
      const u = m.mdl.upper; u.visible = true; u.position.set(0, 0, 0); u.quaternion.identity();
      m.hookMesh.visible = m.rope.visible = true; world.addBody(m.body); m.body.aabbNeedsUpdate = true; audio.thud(8, 6000);
    } };
  });
}

/* ---------- Brazos: no atraviesan torres, edificios ni silos ---------- */
const bA = new C.Vec3(), bB = new C.Vec3();
function blocked(m, a, b) {
  let hit = null;
  bA.set(a.x, a.y, a.z); bB.set(b.x, b.y, b.z);
  world.raycastAll(bA, bB, { collisionFilterMask: ~(2 | m.body.collisionFilterGroup) }, (r) => {
    const B = r.body;
    if (!hit && B.type === C.Body.STATIC && B.ent && !B.ent.tween) hit = { ent: B.ent, d: r.distance };
  });
  return hit;
}
// Caja que sigue a un tramo del brazo y empuja lo que toca
function limb(m, half) {
  const b = new C.Body({ type: C.Body.KINEMATIC, mass: 0, collisionFilterGroup: 2, collisionFilterMask: ~SIN });
  b.addShape(new C.Box(new C.Vec3(...half))); b.position.set(0, 80, 0); b.allowSleep = false; b.armOf = m; world.addBody(b);
  return { b, to: new C.Vec3(0, 80, 0), q: new C.Quaternion() };
}
const zAx = new THREE.Vector3(0, 0, 1), dV = new THREE.Vector3(), dQ = new THREE.Quaternion();
function moveLimb(l, a, b, back) { // centrada en el tramo a-b, o a `back` metros de b
  dV.subVectors(b, a).normalize(); dQ.setFromUnitVectors(zAx, dV); l.q.set(dQ.x, dQ.y, dQ.z, dQ.w);
  if (back) l.to.set(b.x - dV.x * back, b.y - dV.y * back, b.z - dV.z * back); else l.to.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
// Prueba la pose nueva; si el brazo choca con algo fijo, vuelve a la anterior (y rebota el chasis si venía manejando)
const wa = new THREE.Vector3(), wb = new THREE.Vector3(), wc = new THREE.Vector3();
/* Brazo contra cosas pesadas (máquinas, bloques): fuerza limitada y reacción sobre la propia máquina.
   Puede correrlas de a poco; no las lanza. Lo liviano sí lo resuelve el motor de física. */
const EMPUJE = 0.8, FUERZA = 34000, pb = new C.Vec3(), pl = new C.Vec3(), nB = new C.Vec3(), iq = new C.Quaternion(), jv = new C.Vec3(), jr = new C.Vec3();
const muestras = (seg) => { const o = []; for (const [a, b, r, paso] of seg) { const n = Math.max(1, Math.ceil(a.distanceTo(b) / paso)); for (let k = 1; k <= n; k++) o.push([a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n, a.z + ((b.z - a.z) * k) / n, r]); } return o; };
// Contacto más hondo entre el brazo y un cuerpo: { pen, n (del brazo hacia el cuerpo), x, z }
function toque(pts, b) {
  let best = null;
  for (const [x, y, z, r] of pts) {
    if (Math.hypot(x - b.position.x, z - b.position.z) > b.boundingRadius + r) continue;
    b.pointToLocalFrame(pb.set(x, y, z), pl);
    for (let i = 0; i < b.shapes.length; i++) {
      const h = b.shapes[i].halfExtents; if (!h) continue;
      const q = b.shapeOrientations[i].inverse(iq).vmult(pl.vsub(b.shapeOffsets[i])), c = new C.Vec3(clamp(q.x, -h.x, h.x), clamp(q.y, -h.y, h.y), clamp(q.z, -h.z, h.z)), d = c.vsub(q), l = d.length();
      let pen, n;
      if (l > 1e-5) { pen = r - l; n = d.scale(1 / l); }
      else { // el punto está adentro: sale hacia el centro del cuerpo
        pen = r + 0.3; n = new C.Vec3(-q.x, 0, -q.z); n.normalize();
      }
      if (pen > 0 && (!best || pen > best.pen)) best = { pen, x, z, n: b.quaternion.vmult(b.shapeOrientations[i].vmult(n)) };
    }
  }
  return best;
}
// ¿La pala toca algo que no sea tierra ni escombros?
const PALA = [[0, 0.7], [-0.6, 0.6]]; // [altura desde el eje, radio]
function palaToca(m, p) {
  const pts = PALA.map(([y, r]) => [p.x, p.y + y, p.z, r]);
  return ents.some((e) => e !== m && e.kind !== 'escombro' && (toque(pts, e.body) || e.body.shapes.some((s) => s.radius && pts.some(([x, y, z, r]) => Math.hypot(x - e.body.position.x, y - e.body.position.y, z - e.body.position.z) < s.radius + r))));
}
const pesados = (m) => ents.filter((e) => e.pesado && e !== m && !e.carrier && e.body.type === C.Body.DYNAMIC && Math.hypot(e.body.position.x - m.body.position.x, e.body.position.z - m.body.position.z) < 24);
const hondo = (m, seg) => { const pts = muestras(seg); let p = 0; for (const e of pesados(m)) { const t = toque(pts, e.body); if (t) p = Math.max(p, t.pen); } return p; };
function brazoPesado(m, old, pose, lines, dt) {
  if (m.cargo) { m.seg = null; return; }
  const pen = hondo(m, lines()), sube = pen > (m.penA || 0) + 1e-3;
  if (pen > 0.02 && sube) { // el brazo avanza contra algo pesado: pierde velocidad, y se planta si ya está muy apretado
    const vel = Math.hypot(wrap(m.ang - old.ang) * m.rad, m.rad - old.rad, old.h === undefined ? 0 : m.h - old.h) / dt, k = pen > 0.4 ? 0 : Math.min(1, EMPUJE / Math.max(vel, 0.01));
    if (k < 1) {
      if ((m.golpeT || 0) <= 0 && vel > 2) { m.golpeT = 0.6; { const pts = muestras(lines()); for (const e of pesados(m)) if (e.vida > 0 && toque(pts, e.body)) { if (m.id === 'excavadora') palazo(m, e, vel); else G.golpes.push([e, vel * 0.9]); } } audio.thud(Math.max(4, Math.min(9, vel)), 2000); audio.clank(); G.shakes.push({ x: m.body.position.x, z: m.body.position.z, a: 0.12 }); }
      m.ang = wrap(old.ang + wrap(m.ang - old.ang) * k); m.rad = old.rad + (m.rad - old.rad) * k; if (old.h !== undefined) m.h = old.h + (m.h - old.h) * k;
      m.angV *= k; if (m.radV) m.radV *= k;
      pose(); m.mesh.updateMatrixWorld(true);
    }
  }
  m.golpeT = (m.golpeT || 0) - dt;
  const seg = lines(); m.penA = hondo(m, seg); m.segP = m.body.position.clone(); m.seg = seg.map(([a, b, r, p]) => [a.clone(), b.clone(), r, p]);
}
function empujar(m) { // en cada paso de física: impulso limitado, igual y contrario para las dos
  if (!m.seg || m.segP.distanceTo(m.body.position) > 1.5) return; // recién la movieron de lugar
  const A = m.body, pts = muestras(m.seg);
  for (const e of pesados(m)) {
    const b = e.body, t = toque(pts, b); if (!t) continue;
    if (e.isMachine) m.push = b.position; m.palaT = G.time; // lo que toca con la pala no la lastima
    const n = t.n; if (Math.abs(n.y) < 0.75) { n.y = 0; n.normalize(); }
    const w = clamp(m.angV * 0.5, -0.4, 0.4), cierre = (A.velocity.x + w * (t.z - A.position.z) - b.velocity.x) * n.x + (A.velocity.z - w * (t.x - A.position.x) - b.velocity.z) * n.z - b.velocity.y * n.y;
    const choque = (A.velocity.x - b.velocity.x) * n.x + (A.velocity.z - b.velocity.z) * n.z, mr = 1 / (1 / A.mass + 1 / b.mass);
    const J = clamp((cierre + Math.min(1, t.pen * 2)) * mr, 0, (FUERZA + 26000 * Math.max(0, choque - 1)) * DT);
    if (J <= 0) continue;
    b.wakeUp(); A.wakeUp();
    if (choque > 3 && (m.golpeT || 0) <= 0) { m.golpeT = 0.6; if (m.id === 'excavadora') palazo(m, e, choque); audio.thud(Math.min(12, choque), mr); audio.clank(); G.shakes.push({ x: t.x, z: t.z, a: Math.min(0.5, (choque * mr) / 30000) }); puff(t.x, b.position.y, t.z, 12, '#e6cfa8', { speed: 3, size: 0.3, spread: 2, g: 2 }); }
    n.scale(J, jv); jr.set(t.x - b.position.x, 0, t.z - b.position.z); b.applyImpulse(jv, jr);
    if (Math.abs(n.y) < 0.75) { jv.scale(-1, jv); A.applyImpulse(jv, jr.set(0, 0, 0)); }
  }
}
function guardArm(m, old, pose, segs) {
  const test = () => { m.mesh.position.copy(m.body.position); m.mesh.quaternion.copy(m.body.quaternion); m.mesh.updateMatrixWorld(true); return segs(); };
  pose();
  let hit = test();
  if (!hit) { m.stuck = false; m.freeP = m.body.position.clone(); m.freeQ = m.body.quaternion.clone(); return; }
  if (m.stuck) return;
  const v = Math.max(Math.abs(m.angV) * hit.d, m.body.velocity.length());
  bump(m, hit, v);
  if (m.volc) return; // se está cayendo: no se queda colgada en el aire
  if (m.fold !== old.fold) m.espera = 1.5; // la pluma no tiene lugar para desplegarse: prueba de nuevo en un rato
  Object.assign(m, old); m.angV *= -0.25; pose(); hit = test();
  if (!hit) return;
  if (m.freeP && !m.carrier && m.freeP.distanceTo(m.body.position) < 2) {
    m.body.position.copy(m.freeP); m.body.quaternion.copy(m.freeQ); m.body.velocity.scale(-0.25, m.body.velocity); m.body.angularVelocity.scale(-0.25, m.body.angularVelocity);
    hit = test();
  }
  if (hit) m.stuck = true; // quedó adentro (por ejemplo, apoyaron un bloque encima): se deja salir
}
// Sin conductor, el brazo cede y gira cuando otra máquina lo empuja
function yieldTo(m) {
  const q = m.push; m.push = null;
  if (!q || m.player || m.fixed) return 0;
  m.body.pointToLocalFrame(new C.Vec3(q.x, m.body.position.y, q.z), loc);
  return wrap(Math.atan2(loc.x, loc.z) - m.ang) > 0 ? -1.3 : 1.3;
}
const armVel = (m, v) => { const a = m.tip || m.tool, s = Math.sign(m.angV) || 1, x = (a.z - m.body.position.z) * s, z = -(a.x - m.body.position.x) * s, l = Math.hypot(x, z) || 1; return new C.Vec3((x / l) * v * 2, 0, (z / l) * v * 2); };
function bump(m, hit, speed) {
  if ((m.clankT || 0) <= 0) { audio.thud(Math.max(4, speed), 2000); audio.clank(); m.clankT = 0.5; }
  const t = hit.ent;
  if (t.root) hitRoot(t, speed * 2, { mass: 3000, body: { velocity: armVel(m, speed) } });
  if (t.id !== 'torre') return;
  const a = m.tip || m.tool, s = Math.sign(m.angV) || 1;
  hurt(t, speed * 1.25, new C.Vec3((a.z - m.body.position.z) * s, 0, -(a.x - m.body.position.x) * s));
}

/* ---------- Manejo ---------- */
const up = new C.Vec3(), f = new C.Vec3(), s = new C.Vec3(), nn = new C.Vec3(), ax = new C.Vec3();
const GIRO_TURBO = 1.8; // cuánto más rápido giran con turbo las que tienen orugas
function drive(m) {
  if (m.fixed || m.tween) return;
  const b = m.body, { t, s: st, turbo } = m.input;
  if (t || st) b.wakeUp();
  if (b.sleepState === C.Body.SLEEPING) { m.v = 0; return; }
  b.quaternion.vmult(C.Vec3.UNIT_Y, up); b.quaternion.vmult(C.Vec3.UNIT_Z, f); b.quaternion.vmult(C.Vec3.UNIT_X, s);
  const v = (m.v = b.velocity.dot(f));
  // La carga pesa: cambia la masa del camión y le cuesta más arrancar y frenar
  const peso = m.mass + (m.load || 0) * 260 + (m.tank || 0) * 260;
  if (Math.abs(peso - b.mass) > 60) { b.mass = peso; b.updateMassProperties(); }
  const carga = m.mass / b.mass;
  // Ayuda para no volcar por accidente: la endereza suavemente según la pendiente del piso
  if (up.y > 0.15 && !m.rota && !m.carrier && (m.ground || m.bodyGround)) {
    terrain.topNormal(b.position.x, b.position.z, b.position.y - 0.5, nn); up.cross(nn, ax);
    b.angularVelocity.addScaledVector(14 * DT * (m.volc ? 0 : 1 - clamp((m.riesgo || 0) * 1.6 - 0.6, 0, 1)), ax, b.angularVelocity);
    const sp = b.angularVelocity.dot(up); up.scale(sp, ax); b.angularVelocity.vsub(ax, nn);
    b.angularVelocity.addScaledVector(-2.5 * DT, nn, b.angularVelocity);
  }
  // Trabado con tierra: si acelera y no avanza, va aplastando el montón de alrededor hasta poder salir (la tierra no desaparece)
  m.trabado = t && !m.blade && !m.carrier && up.y > 0.35 && Math.abs(v) < 1.2 ? (m.trabado || 0) + DT : Math.max(0, (m.trabado || 0) - DT * 2);
  if (t && m.trabado > 0.35 && (m.pisa = (m.pisa || 0) + 1) % 5 === 0) {
    const q = Math.sign(t) * 1.5;
    terrain.relax(b.position.x + f.x * q, b.position.z + f.z * q, 5, 3, Math.max(0.08, 0.5 - m.trabado * 0.25));
  }
  if (up.y < 0.35 || !(m.ground >= 2 || m.bodyGround)) return;
  // Todo cambio de velocidad tiene un límite (motor, frenos y agarre), así se siente la masa
  const g = -G.gravity, k = m.ground >= 3 || m.bodyGround ? 1 : 0.4;
  const max = m.speed * (turbo ? 2 : 1) * (m.blade ? 0.75 : m.plancha ? 0.45 : 1) * (t < 0 ? 0.7 : 1), goal = t * max;
  const lim = !t ? (!m.player ? 0.6 * g : m.tracked ? 0.45 * g : Math.abs(v) > 1 ? 0.45 * g : 0.6 * g) // sin acelerar sigue rodando un poco
      : goal * v < 0 ? 0.6 * g : m.id === 'asfaltadora' ? m.acc * (turbo ? 1.7 : 1) + g * Math.max(0, f.y * Math.sign(t)) // va con fuerza de sobra: la tolva llena y la rampa no la frenan
      : m.acc * carga * (turbo ? 1.7 : 1);
  b.velocity.addScaledVector(clamp(goal - v, -lim * DT, lim * DT) * k, f, b.velocity);
  const grip = 0.95 * g * DT; m.slip = b.velocity.dot(s);
  b.velocity.addScaledVector(clamp(-m.slip, -grip, grip) * k, s, b.velocity);
  let turn = clamp(v / 3.5, -1, 1);
  if (t && Math.abs(turn) < 0.4) turn = 0.4 * t; // trabado contra algo: igual puede girar
  // Con orugas gira en el lugar; marcha atrás dobla como un auto: la cola va hacia el lado de la tecla
  const atras = t < 0 ? v < 0.5 : !t && v < -0.5;
  const want = st * m.turn * (m.tracked ? (atras ? -1 : 1) * (turbo ? GIRO_TURBO : 1) : turn), wy = b.angularVelocity.dot(up);
  b.angularVelocity.addScaledVector(clamp(want - wy, -7 * DT, 7 * DT) * k, up, b.angularVelocity);
  m.yawRate = wy;
}

/* ---------- Grúas ---------- */
const loc = new C.Vec3(), att = new C.Vec3(), rp = new C.Vec3(), fr = new C.Vec3();
export function attachPoint(e, out) { rp.set(0, e.attachY, 0); e.body.quaternion.vmult(rp, rp); e.body.position.vadd(rp, out); return out; }
export function release(m, silent) {
  const e = m.cargo; m.cargo = null; m.auto = null;
  if (m.viaje) { m.alto = m.viaje; m.viaje = 0; }
  if (!e) return;
  e.body.allowSleep = true; e.carrier = null;
  m.hv.set(0, 0, 0); m.hy = Math.min(m.hy + 1.5, m.tip.y - 2);
  if (!silent) { audio.clank(); hooks.released && hooks.released(e, m); }
}
function craneClick(m, aim, say) {
  if (m.fallen) { audio.bad(); return say('Primero hay que levantar la grúa'); }
  if (m.cargo) {
    const no = hooks.tapado && hooks.tapado(m.cargo); // el lugar está ocupado: no suelta
    if (no) { audio.bad(); return say(no); }
    return release(m);
  }
  if (m.auto) { m.auto = null; return; }
  const af = (hooks.apunta && hooks.apunta(aim)) || aim.ent, na = hooks.noAgarra(af); if (na) { audio.bad(); return say(na); }
  let best = null, bd = 4;
  const ok = (e) => e !== m && !e.fixed && !e.carrier && (e.root || e.listo || e.body.type === C.Body.DYNAMIC); // listo: arriba del semi estacionado
  if (af && ok(af)) best = af;
  else for (const e of ents) if (ok(e)) { const d = Math.hypot(e.body.position.x - aim.x, e.body.position.z - aim.z); if (d < bd) { bd = d; best = e; } }
  if (!best) { audio.bad(); return say(aim.ent && aim.ent.viaja ? 'Esperá a que el camión termine de estacionar' : aim.ent && aim.ent.slot ? 'Ese bloque ya está pegado al edificio' : 'Apuntá a algo para agarrarlo'); }
  const d = Math.hypot(best.body.position.x - m.body.position.x, best.body.position.z - m.body.position.z);
  if (d > m.maxR + 1.5) { audio.bad(); return say(m.fixed ? 'Está muy lejos: la grúa torre no llega' : 'Está muy lejos: acercate con la grúa'); }
  if (best.root) uproot(best); // la grúa arranca árboles y carteles
  m.auto = { ent: best, t: 0 };
}
// Velocidades del gancho (m/s): manual, y al bajar solo a buscar algo
const HOIST = 3.2, HOIST_AUTO = 4.5;
// Velocidad para recorrer `e` arrancando y frenando de a poco (máximo v, aceleración a)
const ease = (e, v, a) => Math.sign(e) * Math.min(v, Math.sqrt(1.4 * a * Math.abs(e)), Math.abs(e) * 2.6);
// Pluma de la grúa móvil. Al andar sin carga se acorta, mira al frente y baja; parada y con los soportes apoyados, hace lo inverso
const suave = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
function plegar(m, dt) {
  const mueve = m.input.t || Math.abs(m.v) > 1;
  m.andando = mueve ? m.andando + dt : 0; m.espera = (m.espera || 0) - dt;
  if (!m.cargo && !m.auto && m.player && m.andando > 0.35) m.guardar = true;
  if (m.legs >= 1 && !mueve || m.cargo) m.guardar = false;
  const f = m.fold;
  if (m.volc || m.espera > 0) return;
  if (m.guardar) { if (f < 0.5) m.fold = Math.min(0.5, f + 0.6 * dt); else if (Math.abs(m.ang) < 0.06) m.fold = Math.min(1, f + 0.45 * dt); if (m.fold === 1 && f < 1) audio.clank(); }
  else if (f > 0 && m.legs >= 1) m.fold = Math.max(0, f - 0.22 * dt);
}
function posarPluma(m) {
  const p = m.mdl, r = m.rad + 0.9, H = 13.5, L = Math.hypot(r, H), baja = suave(m.fold * 2 - 1);
  p.turret.rotation.y = m.ang; p.boom.rotation.x = -(Math.atan2(H, r) * (1 - baja) + 0.06 * baja);
  p.extend(L + (7.5 - L) * Math.max(suave(m.fold * 1.25), suave(m.cae)));
}
// Sin soportes la grúa se apoya solo en las ruedas. riesgo: lo que tira la carga dividido lo que sostiene su propio peso
function vuelco(m) {
  const e = m.cargo, b = m.body, suelto = 1 - (m.legs || 0);
  m.riesgo = 0;
  if (e) {
    const w = m.peso * suelto; b.pointToLocalFrame(fr.set(m.tip.x, m.tip.y, m.tip.z), loc);
    for (const [d, c] of [[Math.abs(loc.x), 1.35], [loc.z, 3], [-loc.z, 3.3]]) m.riesgo = Math.max(m.riesgo, (w * (d - c)) / (b.mass * -G.gravity * c));
    if (w > 0) { fr.set(0, -w, 0); rp.set(m.tip.x - b.position.x, m.tip.y - b.position.y, m.tip.z - b.position.z); b.applyForce(fr, rp); }
  }
  b.quaternion.vmult(C.Vec3.UNIT_Y, up);
  if (m.riesgo > 1 && up.y < 0.97 && !m.volc) { m.volc = true; audio.creak(); m.player && m.player.say('¡Se vuelca la grúa!'); }
  else if (m.riesgo > 0.6 && !m.volc && G.time > (m.avisoT || 0)) { m.avisoT = G.time + 5; audio.bad(); m.player && m.player.say('¡Cuidado! Sin los soportes, la carga puede volcar la grúa'); }
  b.quaternion.vmult(C.Vec3.UNIT_Z, f); // hacia adelante o atrás no da la vuelta: levanta la cola, suelta la carga y vuelve a caer sobre las ruedas
  if (m.volc && e && (up.y < 0.7 || Math.abs(f.y) > 0.3)) { release(m); if (Math.abs(f.y) > 0.3) b.angularVelocity.scale(0.2, b.angularVelocity); }
  // Volcar la rompe bastante, más cuanto más pesa la carga: a la segunda vuelta queda averiada
  if (e) m.pasado = e.mass / b.mass;
  const tumbada = up.y < 0.6, giro = b.angularVelocity.length();
  m.giroM = tumbada ? Math.max(m.giroM || 0, giro) : 0; // tocó el piso cuando el giro se frena de golpe
  if (!m.tumbo && !m.carrier && !m.rota && (tumbada ? giro < m.giroM * 0.6 || giro < 0.3 : m.volc && Math.abs(f.y) > 0.3)) {
    m.tumbo = true; const p = b.position;
    G.golpes.push([m, 0, false, 1, 1, (tumbada ? 0.5 : 0.3) + 0.35 * clamp(m.pasado || 0, 0, 1)]);
    audio.thud(12, 3000); G.shakes.push({ x: p.x, z: p.z, a: 0.4 }); puff(p.x, p.y, p.z, 26, '#e6cfa8', { speed: 5, size: 0.35, spread: 3, g: 2 });
  } else if (m.tumbo && up.y > 0.95 && Math.abs(f.y) < 0.2) { m.tumbo = false; m.pasado = 0; }
  if (m.volc && up.y > 0.985 && m.riesgo < 1 && b.angularVelocity.length() < 0.3) m.volc = false;
}
function crane(m, aim, inp, dt) {
  const p = m.mdl, off = m.fixed ? 0 : -0.8, old = { ang: m.ang, rad: m.rad };
  if (!m.fixed) { old.fold = m.fold; plegar(m, dt); m.cae = to(m.cae, m.volc && !m.cargo ? 1 : 0, (m.volc ? 1.2 : 0.4) * dt); }
  const plegada = !m.fixed && (m.guardar || m.fold >= 0.5), lista = m.fixed || m.fold < 0.05;
  if (m.fallen) { if (m.falling) fall(m, dt); return; }
  if (m.fixed) {
    m.hitT -= dt; m.damage = Math.max(0, m.damage - 0.003 * dt);
    if (m.warn) { m.warn = false; for (const q of new Set([m.player, m.pego])) q && q.say(m.damage > 0.6 ? '¡Cuidado! La grúa torre está por caerse' : 'La grúa torre recibió un golpe'); }
  }
  let tx = aim && aim.x, tz = aim && aim.z;
  if (m.auto) {
    const e = m.auto.ent; if (lista) m.auto.t += dt;
    if (e.gone || e.carrier || m.auto.t > 25 || (e.body.type !== C.Body.DYNAMIC && !e.listo)) m.auto = null;
    else { attachPoint(e, att); tx = att.x; tz = att.z; }
  }
  if (plegada) { m.angV = to(m.angV, ease(-m.ang, 1.5, 2), 2.5 * dt); m.radV = 0; }
  else if (m.volc) { m.angV = 0; m.radV = 0; }
  else if (tx !== undefined && tx !== null) {
    m.body.pointToLocalFrame(new C.Vec3(tx, m.body.position.y, tz), loc);
    const lz = loc.z - off, e = wrap(Math.atan2(loc.x, lz) - m.ang);
    m.angV = to(m.angV, ease(e, m.slew, m.slewA), m.slewA * dt);
    m.radV = to(m.radV || 0, ease(clamp(Math.hypot(loc.x, lz), m.minR, m.maxR) - m.rad, m.reachV, 3), 3 * dt);
    m.rad = clamp(m.rad + m.radV * dt, m.minR, m.maxR);
  } else { m.angV = to(m.angV, yieldTo(m), 2.4 * dt); m.radV = 0; }
  m.ang = wrap(m.ang + m.angV * dt);
  if (m.fixed) {
    p.turret.rotation.y = m.ang; p.trolley.position.z = m.rad;
    if (m.topple) { const v = m.topple; m.topple = null; topple(m, v); return; }
    m.sway *= Math.exp(-1.6 * dt); m.swT = (m.swT || 0) + dt * 7;
    p.root.rotation.set(Math.sin(m.swT) * m.sway, 0, Math.cos(m.swT * 0.9) * m.sway);
    if (m.jibA !== m.ang) { // la pluma física gira con la visible
      m.jibA = m.ang; const b = m.body, sn = Math.sin(m.ang), cs = Math.cos(m.ang);
      [[1, 11.5], [2, -7.6]].forEach(([i, z]) => { b.shapeOffsets[i].x = sn * z; b.shapeOffsets[i].z = cs * z; b.shapeOrientations[i].setFromEuler(0, m.ang, 0); });
      b.updateBoundingRadius(); b.aabbNeedsUpdate = true;
    }
    m.mesh.position.copy(m.body.position); m.mesh.quaternion.copy(m.body.quaternion); m.mesh.updateMatrixWorld(true);
    p.trolley.getWorldPosition(m.tip);
  } else {
    guardArm(m, old, () => posarPluma(m), () => { p.boom.getWorldPosition(wa); p.inner.getWorldPosition(m.tip); return blocked(m, wa, m.tip); });
    brazoPesado(m, old, () => posarPluma(m), () => { p.boom.getWorldPosition(wa); p.inner.getWorldPosition(m.tip); return [[wa, m.tip, 0.45, 1]]; }, dt);
    p.boom.getWorldPosition(wa); p.inner.getWorldPosition(m.tip); moveLimb(m.limbs[0], wa, m.tip, 8);
    m.body.pointToLocalFrame(new C.Vec3(m.tip.x, m.tip.y, m.tip.z), m.punta.p);
  }
  if (m.clankT > 0) m.clankT -= dt;

  if (m.auto) {
    const near = Math.hypot(m.hook.x - att.x, m.hook.z - att.z);
    // Dada vuelta o acostada, la punta de donde se agarra puede quedar bajo tierra o fuera de alcance: baja hasta el piso y, si tarda, alcanza con estar cerca
    const y = Math.max(att.y, terrain.height(att.x, att.z) + 0.3, terrain.height(m.hook.x, m.hook.z) + 0.3), tarda = m.auto.t > 8;
    if (near < (tarda ? 4 : 1.6) && lista) {
      m.hy = to(m.hy, y, HOIST_AUTO * dt);
      if (Math.abs(m.hy - y) < 0.35 && Math.abs(m.hook.y - y) < 1.5) {
        const e = m.auto.ent; m.hy = Math.min(m.hy, att.y); // la cuerda se tensa de a poco
        m.cargo = e; e.carrier = m; e.body.allowSleep = false; e.body.wakeUp(); m.auto = null; m.lift = Math.max(y + 4, Math.min(m.alto || 0, m.tip.y - 2)); audio.clank(); // vuelve a la altura del viaje anterior
        hooks.grabbed && hooks.grabbed(e, m);
      }
    }
  } else if (m.lift) { m.hy = to(m.hy, m.lift, HOIST * dt); if (m.hy >= m.lift - 0.01 || (inp && inp.lift)) m.lift = 0; }
  if (inp && inp.lift && lista) m.hy += inp.lift * HOIST * dt;
  // La altura la elige el jugador. Se recuerda hasta dónde la subió, o la última con la que cruzó llevando algo (bajar en el lugar, para soltar, no cuenta)
  if (m.cargo) { hooks.cuidar && hooks.cuidar(m.cargo); if (inp && inp.lift > 0) m.viaje = Math.max(m.viaje || 0, m.hy); else if (!m.lift && Math.abs(m.angV) * m.rad + Math.abs(m.radV || 0) > 0.8) m.viaje = m.hy; }
  // guardada, el gancho va recogido bajo la punta y después vuelve a la altura que tenía
  const g = m.fixed ? 0 : suave(m.fold * 2 - 0.6), hy = g > 0 ? m.hy + (m.tip.y - 1.1 - m.hy) * g : m.hy;
  if (lista) { const piso = terrain.height(m.hook.x, m.hook.z) + 0.3; m.hy = Math.max(m.cargo ? Math.min(piso, attachPoint(m.cargo, att).y) : piso, Math.min(m.hy, m.tip.y - 1.5)); }

  if (m.cargo) { attachPoint(m.cargo, att); m.hook.set(att.x, att.y, att.z); }
  else {
    const k = Math.min(1, dt * 5), tx2 = m.tip.x, tz2 = m.tip.z;
    m.hv.x += ((tx2 - m.hook.x) * 9 - m.hv.x * 3) * dt; m.hv.z += ((tz2 - m.hook.z) * 9 - m.hv.z * 3) * dt;
    m.hook.x += m.hv.x * dt; m.hook.z += m.hv.z * dt; m.hook.y += (Math.min(hy, m.tip.y - 1.1) - m.hook.y) * Math.min(1, k * 2);
    if (g > 0) { const q = g >= 1 ? 1 : 1 - Math.exp(-14 * g * dt); m.hook.x += (tx2 - m.hook.x) * q; m.hook.z += (tz2 - m.hook.z) * q; m.hv.multiplyScalar(1 - q); if (g >= 1) m.hook.y = hy; }
  }
  const hp = m.hookMesh.position.copy(m.hook); hp.y += 0.1;
  m.rope.position.addVectors(m.tip, hp).multiplyScalar(0.5);
  const d = V().subVectors(m.tip, hp), L = d.length() || 1;
  m.rope.scale.y = L; m.rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(L));
}
function ropeForce(m) {
  const e = m.cargo;
  if (!e) { m.peso = 0; return; }
  const b = e.body, ms = b.mass;
  attachPoint(e, att); att.vsub(b.position, rp);
  const dx = m.tip.x - att.x, dy = m.tip.y - att.y, dz = m.tip.z - att.z, d = Math.hypot(dx, dy, dz) || 1, L = m.tip.y - m.hy;
  if (d > L) {
    b.angularVelocity.cross(rp, fr); fr.vadd(b.velocity, fr);
    const vr = (fr.x * dx + fr.y * dy + fr.z * dz) / d;
    const T = clamp(ms * ((d - L) * 90 - vr * 9), 0, ms * 90);
    fr.set((dx / d) * T, (dy / d) * T, (dz / d) * T); b.applyForce(fr, rp);
    m.peso += ((dy / d) * T - m.peso) * 6 * DT;
  } else m.peso -= m.peso * 6 * DT;
  m.peso = Math.min(m.peso, ms * 30);
  const w = hooks.wind && hooks.wind(b.position.y);
  if (w) { fr.set(w.x * ms, 0, w.z * ms); b.applyForce(fr); }
  fr.set(-b.velocity.x * ms * 0.7, -b.velocity.y * ms * 0.2, -b.velocity.z * ms * 0.7); b.applyForce(fr);
  b.angularVelocity.scale(1 - 1.6 * DT, b.angularVelocity);
}

/* ---------- Tierra ---------- */
const tl = new C.Vec3();
function overBed(x, z) {
  const t = byId.volcador, b = t.body;
  if (b.quaternion.vmult(C.Vec3.UNIT_Y).y < 0.8 || t.bed > 0.25 || t.rota) return false;
  b.pointToLocalFrame(new C.Vec3(x, b.position.y + 1, z), tl);
  return Math.abs(tl.x) < 2.2 && tl.z > -4 && tl.z < 2;
}
const bedCenter = () => byId.volcador.body.pointToWorldFrame(new C.Vec3(0, 0.5, -1));
function excavate(m, aim, inp, dt, say) {
  const chocar = () => { m.phase = 'subir'; m.pt = 0; audio.bad(); say('¡La pala chocó con algo! Probá en otro lado'); };
  const p = m.mdl, old = { ang: m.ang, rad: m.rad, h: m.h };
  let ax = aim && aim.x, az = aim && aim.z, ay = aim ? aim.y : 0;
  if (aim && m.bucketLoad > 0.1 && overBed(ax, az)) { const c = bedCenter(); ax = c.x; az = c.z; ay = c.y + 0.9; }
  if (inp && inp.lift) m.hover = clamp(m.hover + inp.lift * 5 * dt, 0.3, 6);
  if (inp && inp.click && m.phase === 'libre' && m.bucketLoad > 0.1 && overBed(ax, az) && byId.volcador.asf && byId.volcador.load > 1) { audio.bad(); say('El camión tiene asfalto: primero descargalo'); }
  else if (inp && inp.click && m.phase === 'libre') { m.phase = m.bucketLoad > 0.1 ? 'soltar' : 'bajar'; m.pt = 0; }
  if (aim && m.phase === 'libre') {
    m.body.pointToLocalFrame(new C.Vec3(ax, ay, az), loc);
    const e = wrap(Math.atan2(loc.x, loc.z) - m.ang);
    m.angV = to(m.angV, clamp(e * 3, -1.4, 1.4), 4 * dt);
    m.rad += clamp((clamp(Math.hypot(loc.x, loc.z), 3.6, 9) - m.rad) * 5, -6, 6) * dt;
    m.err = Math.abs(e) + Math.abs(clamp(Math.hypot(loc.x, loc.z), 3.6, 9) - m.rad) * 0.2;
    m.h += clamp((clamp(loc.y + m.hover, -3.5, 6.5) - m.h) * 5, -6, 6) * dt;
  } else m.angV = to(m.angV, m.phase === 'libre' ? yieldTo(m) : 0, 9 * dt);
  m.ang = wrap(m.ang + m.angV * dt);
  const tp = p.bucket.getWorldPosition(m.tool), gy = terrain.height(tp.x, tp.z);
  if (m.phase === 'bajar' && !(inp && inp.hold)) { // soltó antes de llegar abajo: se cancela
    if (inp && m.pt < 0.3) say('Mantené apretado el clic para cavar');
    m.phase = 'libre';
  }
  if (m.phase === 'bajar' && palaToca(m, tp)) chocar();
  if (m.phase === 'bajar') {
    m.pt += dt; m.h -= 9 * dt; m.curl = to(m.curl, -1.6, 7 * dt);
    if (tp.y - 1.1 < gy - 0.25 || m.pt > 1.1) {
      const min = terrain.inSite(tp.x, tp.z, 0.4) ? 0 : -4.5, rub = (hooks.scoop && hooks.scoop(tp)) || 0;
      m.rub = rub;
      const got = rub || (tp.y - 1.5 < gy ? terrain.dig(tp.x, tp.z, 1.7, SCOOP, min) : 0);
      m.bucketLoad = got; m.phase = 'subir'; m.pt = 0;
      if (got > 0.1) { audio.dig(); puff(tp.x, gy + 0.3, tp.z, 14, rub ? CASCOTE : '#8f5f38', { speed: 3 }); }
      else say(terrain.inSite(tp.x, tp.z) ? '¡Acá ya está al nivel justo!' : 'Ahí no se puede cavar');
    }
  } else if (m.phase === 'subir') {
    m.pt += dt; m.h += 7 * dt; m.curl = to(m.curl, -2.9, 6 * dt);
    if (m.pt > 0.45) m.phase = 'libre';
  } else if (m.phase === 'soltar') {
    m.pt += dt; m.curl = to(m.curl, -0.7, 8 * dt);
    if (m.pt > 0.28 && m.bucketLoad > 0) {
      const x = tp.x, z = tp.z, T = byId.volcador; let v = m.bucketLoad; const polvo = m.rub > 0.05 ? CASCOTE : '#8f5f38';
      if (overBed(x, z)) { if (T.load <= 1) T.asf = false; const a = Math.min(v, TRUCK_CAP - T.load); if (m.rub) { T.rub = (T.rub || 0) + a; m.rub -= a; } T.load += a; v -= a; T.body.wakeUp(); if (v > 0.3) say('¡Camión lleno! Llevalo a descargar'); }
      if (m.rub > 0.05) { hooks.rubble(x, tp.y - 0.5, z, Math.round(m.rub)); v = 0; }
      m.rub = 0;
      if (v > 0.05) { terrain.deposit(x, z, 1.8, v); hooks.dirtAt && hooks.dirtAt(x, z, v); }
      m.bucketLoad = 0; audio.dig(); puff(x, tp.y - 0.6, z, 16, polvo, { speed: 1.5, vy: -2 });
    }
    if (m.pt > 0.55) m.phase = 'libre';
  } else m.curl = to(m.curl, m.bucketLoad > 0.1 ? -2.9 : -2.1, 4 * dt);
  // Cinemática inversa del brazo
  const pose = () => {
  p.turret.rotation.y = m.ang;
  const pz = m.rad - 0.9, py = m.h + m.ride + 1.1 - 2.0, L1 = p.L1, L2 = p.L2;
  const d = clamp(Math.hypot(pz, py), 1.4, L1 + L2 - 0.05), a0 = Math.atan2(py, pz);
  const b1 = a0 + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const ez = Math.cos(b1) * L1, ey = Math.sin(b1) * L1, b2 = Math.atan2(Math.sin(a0) * d - ey, Math.cos(a0) * d - ez);
  p.boom.rotation.x = -b1; p.stick.rotation.x = -(b2 - b1); p.bucket.rotation.x = -(m.curl - b2);
  };
  guardArm(m, old, pose, () => { p.boom.getWorldPosition(wa); p.stick.getWorldPosition(wb); p.bucket.getWorldPosition(wc); return blocked(m, wa, wb) || blocked(m, wb, wc); });
  brazoPesado(m, old, pose, () => { p.boom.getWorldPosition(wa); p.stick.getWorldPosition(wb); p.bucket.getWorldPosition(wc); return [[wa, wb, 0.4, 0.7], [wb, wc, 0.35, 0.6], [wc, wc, 0.7, 1]]; }, dt);
  if (m.phase === 'bajar' && m.h > old.h - 2 * dt) chocar(); // el brazo se trabó contra algo y no pudo bajar
  p.boom.getWorldPosition(wa); p.stick.getWorldPosition(wb); p.bucket.getWorldPosition(wc);
  moveLimb(m.limbs[0], wa, wb); moveLimb(m.limbs[1], wb, wc);
  if (m.clankT > 0) m.clankT -= dt;
  const rub = Math.min(m.rub || 0, m.bucketLoad); p.cas.ver(Math.round(rub)); p.dirt.visible = m.bucketLoad > 0.1 && rub < 0.5; p.dirt.scale.setScalar(0.5 + 0.25 * m.bucketLoad);
}
function doze(m, inp, say) {
  if (inp && inp.click) { m.blade = !m.blade; audio.clank(); if (!m.blade && m.carried > 0.05) { const q = ahead(m, 4.4); terrain.deposit(q.x, q.z, 2, m.carried); m.carried = 0; } }
  const b = m.body, base = b.position.y - m.ride, F = b.quaternion.vmult(C.Vec3.UNIT_Z), l = Math.hypot(F.x, F.z) || 1, fx = F.x / l, fz = F.z / l;
  const q = ahead(m, 3), site = terrain.inSite(q.x, q.z, 1.5);
  const level = site ? clamp(0, base - 0.45, base + 0.6) : base - 0.02;
  m.bladeY = to(m.bladeY, m.blade ? clamp(level - base, -0.5, 0.6) : 0.9, 0.05);
  if (m.blade && Math.abs(m.v) > 0.3 && (m.ground || m.bodyGround) && F.y > -0.7) {
    const cell = S * S;
    let cut = 0;
    terrain.each(q.x, q.z, 2.9, (k, x, z) => {
      const dx = x - q.x, dz = z - q.z, w = dx * fx + dz * fz, u = dx * fz - dz * fx;
      if (Math.abs(u) > 2.4 || w < -1 || w > 0.8) return;
      const h = terrain.h[k];
      if (h > level && m.v > 0) { const c = Math.min(h - level, 0.16); terrain.h[k] -= c; m.carried += c * cell; cut += c; terrain.dug[k] = 1; terrain.cem[k] = 0; }
      else if (h < level - 0.01 && m.carried > 0) { const c = Math.min(level - h, m.carried / cell, 0.16); terrain.h[k] += c; m.carried -= c * cell; terrain.dug[k] = 1; }
    });
    m.carried *= 0.9985;
    if (m.carried > 9) { const a = ahead(m, 5); terrain.deposit(a.x, a.z, 2.2, m.carried - 8); m.carried = 8; }
    if (cut && hooks.pushed) hooks.pushed(cut * cell);
    if (cut > 0.05) { terrain.relax(q.x, q.z, 3.5, 1); if (Math.random() < 0.2) { puff(q.x, base + 0.4, q.z, 2, '#8f5f38', { spread: 4 }); audio.hiss(0.15, 500, 0.12); } }
  }
}
const ahead = (m, d) => { const w = m.body.pointToWorldFrame(new C.Vec3(0, 0, d)); return w; };
function rollFlat(m) {
  if (Math.abs(m.v) < 0.3 || !m.ground) return;
  const q = ahead(m, 1.8), F = heading(m.body), fx = Math.sin(F), fz = Math.cos(F), pts = [];
  let sum = 0;
  terrain.each(q.x, q.z, 2, (k, x, z) => { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx * fx + dz * fz) < 1 && Math.abs(dx * fz - dz * fx) < 1.7) { pts.push([k, x, z]); sum += terrain.h[k]; } });
  const avg = sum / (pts.length || 1);
  for (const [k, x, z] of pts) {
    const t = terrain.inSite(x, z, 0.4) ? 0 : avg, d = t - terrain.h[k];
    terrain.h[k] += clamp(d * 0.12, -0.02, 0.02); terrain.dug[k] *= 0.97;
  }
}
const bq = new C.Quaternion();
const boca = new C.Vec3(), cola = new C.Vec3();
// La cola del camión contra la tolva de la asfaltadora
function enTolva(m) {
  const a = byId.asfaltadora; if (a.gone || a.rota) return null;
  a.body.pointToWorldFrame(boca.set(0, 0.3, 2.4), boca); m.body.pointToWorldFrame(cola.set(0, 0.3, -3.6), cola);
  const d = boca.distanceTo(cola); m.lejos = d >= 2.4 && m.asf; return d < (m.asf ? 9 : 2.4) ? a : null; // cerca pero sin llegar: no tira el asfalto
}
function dumpBed(m, inp, dt, say) {
  const was = m.bed, b = m.body.position;
  if (!m.load) m.asf = false;
  if (!byId.asfaltadora.gone && Math.hypot(b.x - PLANTA.x, b.z - PLANTA.z) < PLANTA.r && m.bed < 0.1 && m.load < TRUCK_CAP) { // debajo de la planta
    if (m.load > 0.3 && !m.asf) { if (G.time > (m.avisoP || 0)) { m.avisoP = G.time + 4; audio.bad(); say('Hay tierra en la caja: primero descargala'); } }
    else { m.asf = true; m.load = Math.min(TRUCK_CAP, m.load + 2.4 * dt); m.body.wakeUp(); const q = ahead(m, -1); puff(q.x, q.y + 2.6, q.z, 1, ASFALTO, { size: 0.3, spread: 0.7, vy: -3 }); if (Math.random() < 0.08) audio.dig(); if (m.load >= TRUCK_CAP) { audio.good(); say('¡Camión lleno de asfalto!'); } }
  }
  m.bed = to(m.bed, inp && inp.hold ? 0.95 : 0, (inp && inp.hold ? 0.8 : 1.1) * dt);
  if (m.bed !== was) {
    m.body.wakeUp(); bq.setFromAxisAngle(C.Vec3.UNIT_X, -m.bed);
    const piv = new C.Vec3(0, 1.5 - m.ride, -3);
    [[0, 0, 1.95], [1.4, 0.68, 1.95], [-1.4, 0.68, 1.95], [0, 0.85, 3.85]].forEach((o, i) => { const v = bq.vmult(new C.Vec3(...o)); v.vadd(piv, m.body.shapeOffsets[i + 2]); m.body.shapeOrientations[i + 2].copy(bq); });
    m.body.updateBoundingRadius(); m.body.aabbNeedsUpdate = true;
  }
  const tol = m.bed > 0.4 && m.load > 0 && enTolva(m);
  if (tol) {
    const v = m.asf && !m.lejos ? Math.min(m.load, TOLVA - tol.tank, 2.6 * dt) : 0;
    if (v > 0) { tol.tank += v; tol.body.wakeUp(); m.load = m.load - v < 0.02 ? 0 : m.load - v; puff(boca.x, boca.y + 0.6, boca.z, 1, ASFALTO, { size: 0.32, spread: 1.6 }); if (Math.random() < 0.1) audio.dig(); if (tol.tank > TOLVA - 0.01) { tol.tank = TOLVA; audio.good(); say('¡Tolva llena!'); } }
    else if (G.time > (m.avisoP || 0) && (!m.asf || m.lejos)) { m.avisoP = G.time + 3; audio.bad(); say(m.asf ? 'Falta poco: acercá más la cola a la tolva' : 'La asfaltadora necesita asfalto, no tierra'); }
  } else if (m.bed > 0.4 && m.load > 0) {
    const v = Math.min(m.load, 4.5 * dt), q = ahead(m, -5), r0 = (m.rub || 0) * (v / m.load); m.rub = (m.rub || 0) - r0; m.spillR = (m.spillR || 0) + r0; m.load = m.load - v < 0.02 ? 0 : m.load - v;
    m.spill = (m.spill || 0) + v;
    if (m.spill > 0.25 || !m.load) { const tierra = m.spill - (m.spillR || 0); if (tierra > 0.01) terrain.deposit(q.x, q.z, 2.4, tierra, m.asf ? 1 : 0); !m.asf && hooks.dirtAt && hooks.dirtAt(q.x, q.z, m.spill, m.spillR); m.spill = m.spillR = 0; audio.hiss(0.2, 600, 0.25); }
    const r = ahead(m, -3.6); puff(r.x, r.y + 0.5, r.z, 1, m.asf ? ASFALTO : Math.random() * m.load < (m.rub || 0) ? CASCOTE : '#8f5f38', { size: 0.35, spread: 2 });
  }
}
function mixCement(m, aim, inp, dt, say) {
  const b = m.body, p = m.mdl, piv = new C.Vec3(0, 2.75 - m.ride, -3.35);
  let land = null, target = null;
  if (aim) {
    let ax = aim.x, az = aim.z;
    for (const e of ents) if ((e.kind === 'bloque' && !e.filled && !e.viaja) || hooks.cargable(e)) {
      const bp = e.body.position;
      if (Math.hypot(bp.x - ax, bp.z - az) < 2.6 && e.body.quaternion.vmult(C.Vec3.UNIT_Y).y > 0.8) { target = e; ax = bp.x; az = bp.z; }
    }
    b.pointToLocalFrame(new C.Vec3(ax, b.position.y, az), loc);
    const x = loc.x, z = loc.z - piv.z, raw = Math.hypot(x, z), a = clamp(wrap(Math.atan2(x, z) - Math.PI), -2.5, 2.5);
    m.ang += clamp(wrap(a - m.ang), -2.2 * dt, 2.2 * dt);
    const d = clamp(raw, 1.5, 9), aa = m.ang + Math.PI;
    if (raw > 10 || Math.abs(wrap(a - m.ang)) > 0.35) target = null;
    land = b.pointToWorldFrame(new C.Vec3(Math.sin(aa) * d, piv.y, piv.z + Math.cos(aa) * d));
  }
  p.chute.rotation.set(0.05, m.ang + Math.PI, 0, 'YXZ'); p.chute.scale.z = 2.6;
  const near = Math.hypot(b.position.x - MIX.x, b.position.z - MIX.z) < MIX.r;
  if (near && m.tank < TANK) { m.tank = Math.min(TANK, m.tank + dt); if (Math.random() < 0.5) puff(b.position.x, b.position.y + 4, b.position.z, 1, '#c9ced3', { spread: 0.6, vy: -3 }); if (Math.random() < 0.1) audio.pour(); if (m.tank >= TANK) { audio.good(); say('¡Tanque lleno!'); } }
  p.drum.rotation.z += dt * (inp && inp.hold ? 3 : m.tank > 0 ? 0.8 : 0.1);
  m.pouring = false; m.target = target;
  if (inp && inp.hold && land) {
    if (m.tank <= 0) { if (inp.click) { audio.bad(); say('Sin cemento: acercate al silo'); } return; }
    if (target && target.kind === 'tolva' && target.fill >= 1) { if (inp.click) { audio.bad(); say('La tolva ya está llena: llevala con la grúa'); } return; }
    m.pouring = true;
    const e = p.chute.localToWorld(new THREE.Vector3(0, 0, 1)), T = 0.45;
    puff(e.x, e.y, e.z, 2, '#c4cbd1', { size: 0.24, spread: 0.3, speed: 0.4, life: 0.5, vx: (land.x - e.x) / T, vz: (land.z - e.z) / T, vy: 0.5 });
    if (Math.random() < 0.15) audio.pour();
    if (target) { const a = Math.min(m.tank, dt * 0.32); if (target.kind === 'tolva') { const [v, t] = hooks.cargar(target, a); m.tank -= v; if (t) say(t); } else { m.tank -= a; hooks.fill(target, a); } }
    else { m.tank = Math.max(0, m.tank - dt * 0.2); if (Math.random() < 0.15) terrain.splat(land.x, land.z, 1.1); }
  }
}

/* ---------- Actualización ---------- */
export function preStep() {
  for (const m of machines) { drive(m); if (m.crane) { ropeForce(m); if (!m.fixed) vuelco(m); } if (m.limbs) empujar(m); }
  for (const m of machines) if (m.limbs) for (const l of m.limbs) {
    const p = l.b.position, k = Math.hypot(l.to.x - p.x, l.to.y - p.y, l.to.z - p.z) > 5;
    if (k) { p.copy(l.to); l.b.velocity.setZero(); } else l.to.vsub(p, l.b.velocity), l.b.velocity.scale(1 / DT, l.b.velocity);
    const v = l.b.velocity.length(); if (v > 14) l.b.velocity.scale(14 / v, l.b.velocity);
    l.b.quaternion.copy(l.q); l.b.aabbNeedsUpdate = true;
    l.b.collisionFilterMask = m.cargo || m.rota || m.fold > 0.05 || m.volc ? 0 : ~SIN; // con carga, que no se enganche con lo que cuelga
  }
  hooks.guiar && hooks.guiar();
  const e = byId.excavadora, a = e.arm, t = e.tool; a.collisionFilterMask = e.rota ? 0 : ~SIN;
  a.velocity.set(clamp((t.x - a.position.x) / DT, -14, 14), clamp((t.y - 0.4 - a.position.y) / DT, -14, 14), clamp((t.z - a.position.z) / DT, -14, 14));
}
export function updateMachine(m, player, dt) {
  const inp = player && player.inp, aim = player && !(player.quieto && (m.crane || m.limbs)) ? player.aim : null, say = (t) => player && player.say(t);
  if (m.rota) { m.input.t = m.input.s = 0; m.seg = null; if (m.punta) m.punta.p.set(0, 20, 0); m.angV = 0; if (inp && inp.click) { audio.bad(); say('Está rota: primero hay que repararla'); } return; }
  m.input.t = inp ? inp.t : 0; m.input.s = inp ? inp.s : 0; m.input.turbo = inp && inp.turbo;
  m.spin += m.v * dt;
  const p = m.mdl;
  if (!m.fixed && !m.limbs && dt > 0) { // cabecea al acelerar y frenar, y se inclina en las curvas
    const a = clamp((m.v - (m.v0 ?? m.v)) / dt, -14, 14), on = m.ground >= 3 ? 1 : 0; m.v0 = m.v;
    m.cab = (m.cab || 0) + (-a * 0.0022 * on - (m.cab || 0)) * Math.min(1, 6 * dt);
    m.rol = (m.rol || 0) + (clamp(m.v * (m.yawRate || 0) * 0.0025, -0.035, 0.035) * on - (m.rol || 0)) * Math.min(1, 6 * dt);
    p.root.rotation.x = m.cab; p.root.rotation.z = m.rol;
  }
  m.steer = to(m.steer || 0, m.input.s * 0.5, 2.5 * dt);
  if (p.wheels) p.wheels.forEach((w, i) => { w.rotation.x = m.spin / p.wheelR; if (i < p.steerN) w.rotation.y = m.steer; });
  if (p.tracks) { const y = (m.yawRate || 0) * p.tracks.x; m.tl = (m.tl || 0) + (m.v + y) * dt; m.tr = (m.tr || 0) + (m.v - y) * dt; Q.moveTracks(p, m.tl, m.tr); }
  if (!m.fixed && (m.ground || m.bodyGround) && (Math.abs(m.slip) > 2.5 || Math.abs(m.v) > 9) && Math.random() < 0.4) puff(m.body.position.x, m.body.position.y - 0.7, m.body.position.z, 1, '#e6cfa8', { size: 0.35, spread: 2.6, speed: 1, g: 1 });
  if (m.id === 'excavadora') excavate(m, aim, inp, dt, say);
  else if (m.id === 'topadora') { p.lift(m.bladeY); p.heap.visible = m.carried > 0.3; const h = Math.min(1, m.carried / 8); p.heap.scale.set(2.1, 0.25 + h * 0.8, 0.4 + h * 0.7); }
  else if (m.id === 'volcador') { dumpBed(m, inp, dt, say); p.heap.material = m.asf ? asfMat : p.heap.material === asfMat ? M.mat : p.heap.material; p.bed.rotation.x = -m.bed; const rub = Math.min(m.rub || 0, m.load), h = (m.load - rub) / TRUCK_CAP; p.heap.visible = m.load - rub > 0.05; p.cas.ver(Math.ceil(rub - 0.05)); p.cas.position.y = 0.06 + (p.heap.visible ? 0.1 + h * 0.9 : 0); /* los escombros van arriba de la tierra */ p.heap.scale.set(1.28, 0.2 + h * 1.3, 1.75); }
  else if (m.id === 'asfaltadora') {
    if (inp && inp.click) { m.plancha = !m.plancha; audio.clank(); if (m.plancha && m.tank <= 0) say('La tolva está vacía: traé asfalto con el camión volcador'); }
    m.baja = to(m.baja, m.plancha ? 1 : 0, 1.4 * dt); p.bajar(m.baja);
    const h = m.tank / TOLVA; p.heap.visible = m.tank > 0.05; p.heap.scale.set(1.25, 0.15 + h * 0.75, 0.95);
  } else if (m.id === 'cemento') mixCement(m, aim, inp, dt, say);
  else if (m.id === 'aplanadora') { p.drum.rotation.x = m.spin / p.drumR; p.front.rotation.y = m.steer * 0.6; }
  else if (m.id === 'grua') { // los estabilizadores bajan al quedarse quieta con alguien manejando o con carga
    const quiet = (player || m.cargo || m.fold < 0.5) && !m.volc && !m.input.t && !m.input.s && Math.abs(m.v) < 0.5 && !m.carrier && (m.ground >= 2 || m.bodyGround) && m.body.quaternion.vmult(C.Vec3.UNIT_Y).y > 0.8; // alcanza con dos ruedas: en terreno desparejo alguna queda en el aire
    m.legs = to(m.legs || 0, quiet ? 1 : 0, (quiet ? 0.9 : 1.8) * dt); if (m.legs !== m.legs0) p.outrig((m.legs0 = m.legs));
  }
  if (m.crane) { const c = inp && m.cargo && (inp.click || (inp.hold && m.abriendo)), ab = c && hooks.compuerta(m.cargo, inp.click, say); m.abriendo = !!ab; /* la tolva se abre manteniendo el clic */ if (inp && inp.click && !ab) craneClick(m, aim, say); crane(m, aim, inp, dt); }
  if (p.hyd && !m.fixed) M.updateHyd(p);
  if (m.id === 'topadora') m.pend = m.pend || (inp && inp.click);
  if (m.v < -1 && !m.fixed && inp) { m.beepT = (m.beepT || 0) - dt; if (m.beepT <= 0) { m.beepT = 0.7; audio.beep(); } }
}
export function stepTools() { // por paso fijo: así la pala trabaja igual a cualquier velocidad de cuadro
  const d = byId.topadora; if (!d.rota) doze(d, { click: d.pend }); d.pend = false;
  const a = byId.aplanadora, s = byId.asfaltadora;
  if (!a.rota) { rollFlat(a); if (Math.abs(a.v) > 0.2 && a.ground) hooks.rodillo(a); }
  if (!s.gone && !s.rota) hooks.asfaltar(s);
}
