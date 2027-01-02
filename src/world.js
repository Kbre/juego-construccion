// Física: cuerpos con cannon-es y contacto propio contra el terreno deformable.
import * as THREE from 'three';
import * as C from 'cannon-es';
import { Terrain } from './terrain.js';
import { audio } from './audio.js';

export const DT = 1 / 60;
export const scene = new THREE.Scene();
export const terrain = new Terrain();
export const ents = [];
export const G = { time: 0, gravity: -20, breakQueue: [], uproot: [], kicks: [], shakes: [], golpes: [] };
scene.add(terrain.mesh);

export const world = new C.World({ gravity: new C.Vec3(0, G.gravity, 0) });
world.broadphase = new C.SAPBroadphase(world);
world.allowSleep = true;
world.solver.iterations = 10;
world.defaultContactMaterial.friction = 0.45;
world.defaultContactMaterial.restitution = 0.02;
world.defaultContactMaterial.contactEquationStiffness = 5e7;
world.defaultContactMaterial.contactEquationRelaxation = 4;

const near = (x, z, r) => ents.filter((e) => e.body.type === C.Body.DYNAMIC && Math.hypot(e.body.position.x - x, e.body.position.z - z) < r + 3);
terrain.onChange = (x, z, r) => near(x, z, r).forEach((e) => e.body.wakeUp());

/* ---------- Partículas ---------- */
const PN = 420, dummy = new THREE.Object3D(), pc = new THREE.Color();
const pMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), PN);
pMesh.frustumCulled = false;
const parts = Array.from({ length: PN }, () => ({ t: 0, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, s: 0, g: 1 }));
for (let i = 0; i < PN; i++) pMesh.setColorAt(i, pc.set('#fff'));
scene.add(pMesh);
let pi = 0;
export function puff(x, y, z, n, color, o = {}) {
  const sp = o.speed ?? 2, R = () => Math.random() - 0.5;
  for (let i = 0; i < n; i++) {
    const p = parts[pi];
    p.x = x + R() * (o.spread ?? 0.6); p.y = y + R() * 0.3; p.z = z + R() * (o.spread ?? 0.6);
    p.vx = R() * sp * 2 + (o.vx || 0); p.vy = Math.random() * sp * (o.up ?? 1) + (o.vy || 0); p.vz = R() * sp * 2 + (o.vz || 0);
    p.t = p.life = (o.life ?? 0.7) * (0.7 + Math.random() * 0.6); p.s = (o.size ?? 0.18) * (0.6 + Math.random() * 0.8); p.g = o.g ?? 9;
    pMesh.setColorAt(pi, pc.set(Array.isArray(color) ? color[(Math.random() * color.length) | 0] : color));
    pi = (pi + 1) % PN;
  }
  pMesh.instanceColor.needsUpdate = true;
}
export function updateParticles(dt) {
  let hay = 0;
  parts.forEach((p, i) => {
    if (p.t > 0) { p.t -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
    dummy.position.set(p.x, p.y, p.z);
    dummy.scale.setScalar(p.t > 0 ? p.s * Math.min(1, (p.t / p.life) * 2) : 0);
    dummy.updateMatrix();
    pMesh.setMatrixAt(i, dummy.matrix); if (p.t > 0) hay = i + 1;
  });
  pMesh.count = hay; // las apagadas no se dibujan
  pMesh.instanceMatrix.needsUpdate = true;
}
export const CONFETI = ['#ff5b8a', '#ffd21f', '#35b56a', '#2f9be8', '#b46cf0'];

/* ---------- Entidades ---------- */
export const PESADO = 1 << 19; // grupo de lo que pesa 300 kg o más
// Intensidad del golpe que siente e. Se mide contra la velocidad máxima sin turbo de la máquina que embiste (= 12), así las
// lentas también pueden romper cosas; con el turbo apretado vale 1,5 veces más. Ver los umbrales en danio.js
const embiste = (m) => (m.isMachine && !m.fixed ? (12 / m.speed) * (m.input && m.input.turbo && m.input.t ? 1.5 : 1) : m.smash ? 2 : 1);
// Las máquinas súper pesadas, embistiendo con turbo, rompen los objetos de un solo golpe
export const APLASTA = { aplanadora: 3, topadora: 3, grua: 3, excavadora: 1.4 };
// Cuánto sufre cada máquina según dónde recibe el golpe: [frente, costado, cola]. El rodillo y la pala rompen pero no se rompen
const CORAZA = { aplanadora: [0, 1.1, 1.2], topadora: [0, 0.9, 1.1], excavadora: [0.9, 1, 0.5], volcador: [1.2, 1, 0.5], cemento: [1.2, 1, 0.8], grua: [0.8, 1.2, 0.6], asfaltadora: [0.4, 1, 0.6] };
const lq = new C.Vec3(), lp = new C.Vec3();
function lado(m, x, z) { // 0 frente, 1 costado, 2 cola
  m.body.pointToLocalFrame(lq.set(x, m.body.position.y, z), lp); const h = m.w[0];
  if (lp.z > h[1] + 0.4) return 0; // también las puntas de la pala y del rodillo
  return Math.abs(lp.z) / (h[1] + 0.8) >= Math.abs(lp.x) / (h[0] + 0.3) ? (lp.z > 0 ? 0 : 2) : 1;
}
// Palazo de la excavadora: lastima un poco a lo que toca (según la velocidad de la pala) y nada a la propia excavadora
export function palazo(m, e, vel) {
  if (!(e.vida > 0) || e === m || vel < 3) return;
  m.palaT = G.time; const p = m.body.position, c = e.isMachine ? 0.5 * CORAZA[e.id][lado(e, p.x, p.z)] : 1;
  if (c > 0) G.golpes.push([e, 0, false, 1, c, Math.min(0.26, 0.05 + (vel - 3) * 0.035)]);
}
// Aplasta de un golpe solo con el rodillo, la pala o el frente de la grúa
const fuerza = (m, p) => { const k = APLASTA[m.id] || 1; return k > 2 && lado(m, p.x, p.z) !== 0 ? 1.4 : k; };
function golpe(e, o, v) {
  if (!o.body.mass) return v * (e.isMachine ? 12 / e.speed : 1) * (APLASTA[e.id] > 2 ? 0.3 : 0.45); // contra algo fijo
  const p = o.body.position, q = e.body.position, A = o.body.velocity, B = e.body.velocity, dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1;
  const a = Math.max(0, (A.x * dx + A.z * dz) / l) * embiste(o), b = Math.max(0, -(B.x * dx + B.z * dz) / l) * embiste(e), cae = p.y > q.y + 0.8 ? Math.max(0, B.y - A.y) : 0, M = o.body.mass * (o.smash || 1);
  return ((Math.max(v, a + b, cae > 5 ? cae * 1.6 : 0) * M) / (M + e.mass)) * (e.isMachine && !o.isMachine && !o.smash ? 0.7 : 1); // un objeto lastima menos que otra máquina
}
// cannon calcula la inercia con la caja en ejes del mundo: un cuerpo de costado quedaba con los ejes cambiados y vibraba hasta saltar.
// Se calcula siempre como si estuviera derecho
const masa0 = C.Body.prototype.updateMassProperties, qm = new C.Quaternion();
C.Body.prototype.updateMassProperties = function () {
  qm.copy(this.quaternion); this.quaternion.set(0, 0, 0, 1); this.aabbNeedsUpdate = true;
  masa0.call(this); this.quaternion.copy(qm); this.aabbNeedsUpdate = true; this.updateInertiaWorld(true);
};
export function addEntity(o) {
  const e = { impactT: 0, ground: 0, pesado: o.mass >= 300, ...o };
  const b = (e.body = new C.Body({ mass: e.mass, linearDamping: e.linDamp ?? 0.02, angularDamping: e.angDamp ?? 0.2, sleepSpeedLimit: 0.25, sleepTimeLimit: 0.6 }));
  for (const s of e.shapes) b.addShape(s.shape, new C.Vec3(...(s.at || [0, 0, 0])));
  b.position.set(...e.pos);
  if (e.yaw) b.quaternion.setFromEuler(0, e.yaw, 0);
  b.ent = e; if (e.pesado || e.sinBrazo) b.collisionFilterGroup = PESADO; // sinBrazo: el brazo lo atraviesa
  world.addBody(b);
  b.updateMassProperties();
  scene.add(e.mesh);
  ents.push(e);
  b.addEventListener('collide', (ev) => {
    const v = Math.abs(ev.contact.getImpactVelocityAlongNormal());
    const o = ev.body.ent;
    if (!o) { if (v > 3) impact(e, v, b.position, e.mass); }
    else if (e.body.id < o.body.id && v > 2) { // una sola vez por choque: se siente según lo que pesa lo más liviano
      const me = b.mass, mo = o.body.mass, l = !me ? e : !mo ? o : me < mo ? e : o, h = l === e ? o : e;
      impact(l, v, l.body.position, me && mo ? (me * mo) / (me + mo) : me + mo);
      if (l.body.mass && l.mass < 200 && h.mass > 5 * l.mass && !h.gentle && v > 4 && !l.carrier && !l.kick) { l.kick = true; G.kicks.push([l, h.body.velocity.clone()]); }
    }
    if (e.vida > 0 && !(o && o.gentle)) {
      const am = !o && ev.body.armOf; if (am && am.id === 'excavadora') palazo(am, e, v);
      const g = !o ? (am && am.id !== 'excavadora' && ev.body.armOf !== e ? v * 1.3 : 0) : golpe(e, o, v), B = e.body, p = B.position;
      if (g > 0) {
        const k = !o || e.isMachine ? 1 : o.smash ? 3 : o.isMachine && o.input.turbo && o.input.t ? fuerza(o, p) : 1;
        const c = !e.isMachine || e.fixed ? 1 : e.palaT > G.time - 0.8 && lado(e, ev.body.position.x, ev.body.position.z) === 0 ? 0 : CORAZA[e.id][o && !o.body.mass ? lado(e, p.x + B.velocity.x, p.z + B.velocity.z) : lado(e, ev.body.position.x, ev.body.position.z)];
        G.golpes.push([e, g, false, k, c]);
      }
    }
    if (o && (e.onHit || e.root)) {
      // El motor avisa un solo punto de contacto por choque: vale también la velocidad con que se acercaba
      const p = o.body.position, w = o.body.velocity, dx = b.position.x - p.x, dz = b.position.z - p.z, c = Math.max(v, (w.x * dx + w.z * dz) / (Math.hypot(dx, dz) || 1));
      if (e.root) hitRoot(e, c, o); else e.onHit(c, o);
    }
    if (e.slot && !e.tween && v * ((o && o.smash) || 1) > (e.aguante || 6) && o && !o.gentle && o.mass >= 150 && o.body.type === C.Body.DYNAMIC) G.breakQueue.push([e, o.body.velocity.clone()]);
  });
  if (e.mass) b.sleep();
  return e;
}
export function removeEntity(e) {
  world.removeBody(e.body); scene.remove(e.mesh);
  ents.splice(ents.indexOf(e), 1); e.gone = true;
}
function impact(e, v, p, m = e.mass) { // m: masa que participa del golpe
  if (e.impactT > 0) return;
  e.impactT = 0.3;
  audio.hit(e.tipo, v, m);
  G.shakes.push({ x: p.x, z: p.z, a: Math.min(0.55, (v * m) / 55000) });
  if (v > 5 && m > 150) puff(p.x, p.y - 0.5, p.z, Math.min(18, v * 1.3), '#e6cfa8', { speed: v * 0.35, size: 0.3, spread: 2.5, g: 2 });
}
/* Objetos plantados (árboles, cartel): fijos hasta que un golpe tremendo, o varios fuertes, los arranca */
export function plant(e, need, leaf) { e.root = { need, hp: 1, t: -9, d: 0, leaf }; setStatic(e); return e; }
export function hitRoot(e, v, o) {
  const r = e.root, b = o.body.velocity, p = Math.min(v, Math.hypot(b.x, b.z)) * Math.min(1.4, o.mass / 2200);
  if (p < r.need * 0.3) return;
  const d = (p / r.need) ** 2, fresh = G.time - r.t > 0.5; // los contactos de un mismo choque cuentan una vez: el más fuerte
  if (fresh) { r.t = G.time; r.d = 0; }
  r.hp -= Math.max(0, d - r.d); r.d = Math.max(r.d, d);
  if (r.leaf && fresh) puff(e.body.position.x, e.body.position.y + 1, e.body.position.z, 14, ['#3fa34d', '#4fbb5d'], { speed: 2.5, size: 0.22, spread: 2.4, g: 4, life: 1.2 });
  if (r.hp <= 0 && !r.out) { r.out = true; G.uproot.push([e, b.clone(), o]); }
}
export function uproot(e, v) {
  if (!e.root) return;
  const b = e.body, l = v ? Math.hypot(v.x, v.z) || 1 : 1; e.root = null; setDynamic(e);
  puff(b.position.x, terrain.height(b.position.x, b.position.z) + 0.3, b.position.z, 16, '#8f5f38', { speed: 3.5, size: 0.28, spread: 1.6 });
  if (v) { const k = Math.min(4, l * 0.25) / l; b.velocity.set(v.x * k, 1, v.z * k); b.angularVelocity.set((v.z / l) * 1.6, 0, (-v.x / l) * 1.6); }
}
// Inercia según una caja dada (la que calcula cannon se infla con brazos y salientes)
function fixInertia(e) {
  if (!e.inertiaHalf) return;
  const b = e.body; C.Box.calculateInertia(new C.Vec3(...e.inertiaHalf), b.mass, b.inertia);
  b.invInertia.set(1 / b.inertia.x, 1 / b.inertia.y, 1 / b.inertia.z); b.updateInertiaWorld(true);
}
export const boxCorners = (hx, hy, hz, cy = 0) => {
  const a = [];
  for (const x of [-hx, hx]) for (const y of [-hy, hy]) for (const z of [-hz, hz]) a.push({ p: new C.Vec3(x, y + cy, z), r: 0 });
  return a;
};
export const boxShape = (hx, hy, hz, at) => ({ shape: new C.Box(new C.Vec3(hx, hy, hz)), at });
export function setStatic(e) { const b = e.body; b.type = C.Body.STATIC; b.mass = 0; b.velocity.setZero(); b.angularVelocity.setZero(); b.updateMassProperties(); b.aabbNeedsUpdate = true; }
export function setDynamic(e) { const b = e.body; b.type = C.Body.DYNAMIC; b.mass = e.mass; b.updateMassProperties(); fixInertia(e); b.aabbNeedsUpdate = true; b.wakeUp(); }

const rel = new C.Vec3(), vel = new C.Vec3(), F = new C.Vec3(), n = new C.Vec3(), tmp = new C.Vec3();
const K = 150, D = 9;
function terrainForces(e) {
  const b = e.body, m = b.mass, pts = e.contacts;
  e.ground = 0;
  const bx = b.position.x, bz = b.position.z;
  for (const c of pts) {
    b.quaternion.vmult(c.p, rel);
    const x = bx + rel.x, y = b.position.y + rel.y, z = bz + rel.z;
    const pen = terrain.top(x, z, y - c.r) + c.r - y;
    if (pen <= 0) continue;
    terrain.topNormal(x, z, y, n);
    b.angularVelocity.cross(rel, vel); vel.vadd(b.velocity, vel);
    const vn = vel.dot(n);
    if (vn < -4.5) { impact(e, -vn, { x, y: y + 0.5, z }); if (e.vida > 0 && vn < -9) G.golpes.push([e, Math.min(-vn, -b.velocity.dot(n)), true]); } // cuenta cómo cae el cuerpo entero, no una punta que gira
    if (e.noBounce && vn > 0.8) continue; // ya está saliendo: no lo empuja más, así no rebota
    const one = pts.length === 1 ? 3 : 1;
    const N = Math.max(0, Math.min(m * 220, m * one * (c.s ?? 1) * (K * Math.min(pen, 0.7) - D * vn)));
    F.copy(n).scale(N, F);
    if (c.wheel) e.ground++;
    if (!c.wheel || !e.driving) {
      n.scale(vn, tmp); vel.vsub(tmp, tmp);
      const vt = tmp.length();
      if (vt > 1e-4) F.addScaledVector(-Math.min((e.mu ?? 0.7) * N, m * D * vt) / vt, tmp, F);
    }
    if (c.r) rel.addScaledVector(-c.r, n, rel);
    b.applyForce(F, rel);
  }
}
const LIM = 57.5;
export function stepWorld(pre) {
  world.gravity.y = G.gravity; G.time += DT;
  for (const e of ents) {
    const b = e.body;
    e.impactT -= DT;
    if (b.type !== C.Body.DYNAMIC || b.sleepState === C.Body.SLEEPING) continue;
    e.driving = e.isMachine && b.quaternion.vmult(C.Vec3.UNIT_Y, tmp).y > 0.35;
    terrainForces(e);
    for (const a of ['x', 'z']) if (Math.abs(b.position[a]) > LIM) { b.position[a] = Math.sign(b.position[a]) * LIM; b.velocity[a] *= -0.4; }
    if (e.noBounce && !e.carrier && b.velocity.y > 0.4) b.velocity.y = 0.4; // los tramos de la torre no saltan
    const sp = b.velocity.length(), w = b.angularVelocity.length();
    if (sp > 45) b.velocity.scale(45 / sp, b.velocity);
    if (w > 9) b.angularVelocity.scale(9 / w, b.angularVelocity);
    if (!Number.isFinite(b.position.y + b.quaternion.w) || b.position.y < -25) {
      b.position.set(e.pos[0], e.pos[1] + 3, e.pos[2]); b.quaternion.set(0, 0, 0, 1); b.velocity.setZero(); b.angularVelocity.setZero();
    }
  }
  pre(DT);
  world.step(DT);
  for (const [e, v, o] of G.uproot.splice(0)) {
    uproot(e, v);
    if (o.isMachine) { const k = o.mass / (o.mass + 2 * e.mass); o.body.velocity.set(v.x * k, Math.min(0, v.y), v.z * k); } // al ceder, la máquina sigue de largo más lenta
  }
  for (const [e, v] of G.kicks.splice(0)) { // lo liviano sale volando
    e.kick = false; if (e.gone || e.carrier) continue;
    const s = Math.hypot(v.x, v.z); if (s < 2) continue; // chocó contra algo quieto: rebota solo
    const b = e.body, R = () => Math.random() - 0.5;
    b.wakeUp(); b.velocity.set(v.x * 1.35 + R() * s * 0.3, s * 0.35 + 1, v.z * 1.35 + R() * s * 0.3); b.angularVelocity.set(R() * 12, R() * 8, R() * 12);
  }
  for (const e of ents) if (e.noBounce && !e.carrier && e.body.velocity.y > 0.4) e.body.velocity.y = 0.4;
  for (const e of ents) e.bodyGround = false;
  for (const c of world.contacts) {
    if (c.bi.armOf && c.bj.ent && c.bj.ent.isMachine) c.bi.armOf.push = c.bj.position;
    if (c.bj.armOf && c.bi.ent && c.bi.ent.isMachine) c.bj.armOf.push = c.bi.position;
    if (c.ni.y < -0.6 && c.bi.ent) c.bi.ent.bodyGround = true;
    if (c.ni.y > 0.6 && c.bj.ent) c.bj.ent.bodyGround = true;
  }
}
export function syncMeshes(dt) {
  for (const e of ents) {
    const b = e.body;
    if (e.tween) {
      const w = e.tween; w.t = Math.min(1, w.t + dt / (w.dur || 0.7));
      const k = Math.max(0, w.t), s = k * k * (3 - 2 * k);
      w.p0.lerp(w.p1, s, b.position); w.q0.slerp(w.q1, s, b.quaternion); b.aabbNeedsUpdate = true;
      if (w.t >= 1) { e.tween = null; w.done && w.done(); }
    }
    e.mesh.position.copy(b.position); e.mesh.quaternion.copy(b.quaternion);
  }
}
const ray = new C.RaycastResult(), A = new C.Vec3(), Bv = new C.Vec3();
// Punto donde apunta el mouse: el primer objeto o el terreno. `skip` son cuerpos a ignorar.
export function castAim(o, d, skip, out) {
  let t = 0, hit = 130;
  for (let s = 0; t < 130; s++) {
    const st = 0.3 + t * 0.012, nt = t + st;
    if (o.y + d.y * nt < terrain.height(o.x + d.x * nt, o.z + d.z * nt)) {
      let a = t, b = nt;
      for (let i = 0; i < 8; i++) { const m = (a + b) / 2; if (o.y + d.y * m < terrain.height(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
      hit = b; break;
    }
    t = nt;
  }
  const old = skip.map((b) => b.collisionFilterGroup);
  skip.forEach((b) => { b.collisionFilterGroup = 1 << 20; });
  A.set(o.x, o.y, o.z); Bv.set(o.x + d.x * hit, o.y + d.y * hit, o.z + d.z * hit);
  ray.reset();
  world.raycastClosest(A, Bv, { collisionFilterMask: ~((1 << 20) | 2), skipBackfaces: true }, ray);
  skip.forEach((b, i) => { b.collisionFilterGroup = old[i]; });
  out.ent = null;
  if (ray.hasHit) { hit = ray.distance; out.ent = ray.body.ent || null; }
  out.x = o.x + d.x * hit; out.y = o.y + d.y * hit; out.z = o.z + d.z * hit;
  return out;
}
export { C };
