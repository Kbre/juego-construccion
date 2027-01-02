// El rascacielos se hace sin bloques: un molde que trepa. La grúa lo arma con dos mitades, la tolva le echa el cemento,
// se seca, la grúa levanta el molde y queda el piso hecho. El mismo molde sirve para todos los pisos.
import * as THREE from 'three';
import * as M from './models.js';
import { C, scene, terrain, ents, addEntity, removeEntity, boxShape, boxCorners, setStatic, setDynamic, puff } from './world.js';
import { hooks, release } from './machines.js';
import { correr } from './semi.js';
import { audio } from './audio.js';

const { box, b0, cyl, ball, part, bar, paint, mat, DARK, METAL, HAZ, GLASS, STEEL, BH } = M;
const L = 7, R = L / 2 + 0.1, H = 2.7, AZ = '#2f7fd6', AZ2 = '#1f5fa8', NAR = '#ff8a1f', HUM = '#8b949b', SECO = '#c9ced3', CX = 1.9; // CX: del medio del molde al medio de cada mitad
const Y0 = 0.08, SECA = 5, VUELCO = 2.4, TOLVAS = 2; // segundos para secarse, para vaciar la tolva, y tolvas por piso
const CASA = { x: 15, z: 2 }; // dónde empieza la tolva: llegan el camión de cemento y las grúas
export const REPOSO = { x: -15, z: 0 }; // dónde se baja el molde al final
const PISO_G = 1 << 22; // grupo de los pisos: el molde se desliza pegado a ellos, sin chocarlos

/* ---------- Modelos ---------- */
function mTolva() {
  const g = new THREE.Group(), p = [cyl(1.15, 1.15, 0.62, NAR, [0, 1.62, 0], undefined, 24), cyl(1.15, 0.42, 0.85, NAR, [0, 0.885, 0], undefined, 24), cyl(1.24, 1.24, 0.14, HAZ, [0, 1.9, 0], undefined, 24), cyl(1.2, 1.2, 0.1, '#d96f10', [0, 1.34, 0], undefined, 24), cyl(1.06, 1.06, 0.04, '#5b3a1c', [0, 1.965, 0], undefined, 24)];
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.push(bar([x * 0.84, 1.5, z * 0.84], [x, 0.05, z], 0.15, DARK), b0(0.4, 0.08, 0.4, DARK, [x, 0.04, z]), bar([x * 0.8, 1.95, z * 0.8], [0, 3.35, 0], 0.07, DARK));
  for (const s of [-1, 1]) p.push(b0(2.0, 0.1, 0.1, DARK, [0, 0.35, s * 0.97]), b0(0.1, 0.1, 2.0, DARK, [s * 0.97, 0.35, 0]));
  p.push(cyl(0.2, 0.2, 0.2, METAL, [0, 3.38, 0], undefined, 12), cyl(0.44, 0.4, 0.14, STEEL, [0, 0.42, 0], undefined, 16), bar([0.45, 0.45, 0], [1.25, 0.75, 0], 0.07, '#e8453c'), ball(0.11, '#e8453c', [1.25, 0.75, 0], 8));
  const cuerpo = part(p, g), tapa = (ab) => part([-1, 1].map((s) => b0(0.34, 0.1, 0.7, STEEL, ab ? [s * 0.52, 0.28, 0] : [s * 0.18, 0.32, 0], [0, 0, ab ? s * 1.1 : 0])), g);
  const cerrada = tapa(false), abierta = tapa(true), cem = part([ball(1, HUM, [0, 0, 0], 20)], g); abierta.visible = cem.visible = false; cem.position.y = 1.96;
  for (const o of [cuerpo, cerrada, abierta, cem]) o.position.y -= 1;
  return { g, cerrada, abierta, cem };
}
// Mitad del molde: tres paredes de chapa con refuerzos, pasarela y baranda. El origen es el centro del molde armado
function piezasMedio(s) {
  const p = [], W = L / 2, pared = (cx, cz, largo, eje) => {
    const o = eje === 'x'; p.push(b0(o ? largo : 0.14, H, o ? 0.14 : largo, AZ, [cx, 0, cz]));
    const n = Math.round(largo / 0.85), sx = o ? 0 : Math.sign(cx), sz = o ? Math.sign(cz) : 0;
    for (let i = 0; i <= n; i++) { const t = (i / n - 0.5) * (largo - 0.14); p.push(b0(0.14, H, 0.14, AZ2, [cx + (o ? t : sx * 0.13), 0, cz + (o ? sz * 0.13 : t)])); }
    for (const y of [-0.95, 0, 0.95]) p.push(b0(o ? largo : 0.16, 0.16, o ? 0.16 : largo, HAZ, [cx + sx * 0.25, y, cz + sz * 0.25]));
    p.push(b0(o ? largo : 0.3, 0.1, o ? 0.3 : largo, HAZ, [cx + sx * 0.08, H / 2, cz + sz * 0.08]));
  };
  pared(s * R, 0, L + 0.34, 'z'); pared(s * W / 2, R, W, 'x'); pared(s * W / 2, -R, W, 'x');
  p.push(b0(0.85, 0.1, L, '#b98552', [s * (R + 0.72), -0.35, 0]));
  for (const z of [-3.3, -1.1, 1.1, 3.3]) p.push(bar([s * (R + 0.2), -1.1, z], [s * (R + 1.05), -0.4, z], 0.1, DARK), b0(0.08, 1.0, 0.08, NAR, [s * (R + 1.1), 0.15, z]));
  for (const y of [0.2, 0.62]) p.push(b0(0.07, 0.07, L, NAR, [s * (R + 1.1), y, 0]));
  for (const z of [-R, R]) p.push(box(0.34, 0.5, 0.4, '#e8453c', [s * 0.17, 0.75, z * 1.045], undefined, 0.05)); // ganchos que las unen
  return p;
}
const hierros = () => { const p = [], c = '#a5542e'; for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 1.2; for (let j = 0; j < 6; j++) p.push(cyl(0.055, 0.055, 2.2, c, [a, 1.1, (j - 2.5) * 1.2], undefined, 6)); for (const y of [0.5, 1.2, 1.9]) p.push(b0(6.4, 0.05, 0.05, c, [0, y, a]), b0(0.05, 0.05, 6.4, c, [a, y, 0])); } return part(p); };
function mPiso(color, puerta) { // centrado en el medio del piso
  const l = [box(L, BH, L, color, [0, 0, 0], undefined, 0.08), box(L + 0.12, 0.2, L + 0.12, '#ffffff', [0, BH / 2 - 0.12, 0], undefined, 0.05)];
  for (let s = 0; s < 4; s++) { const a = s * Math.PI / 2, r = L / 2, at = (x, y) => [Math.cos(a) * x + Math.sin(a) * r, y, -Math.sin(a) * x + Math.cos(a) * r];
    for (const x of [-2.55, -0.85, 0.85, 2.55]) if (puerta && s % 2 === 0 && Math.abs(x) < 1) { if (x > 0) l.push(box(2.3, 1.95, 0.14, '#ffffff', at(0, -0.2), [0, a, 0]), box(0.95, 1.75, 0.2, GLASS, at(0.52, -0.25), [0, a, 0]), box(0.95, 1.75, 0.2, GLASS, at(-0.52, -0.25), [0, a, 0])); } else l.push(box(1.25, 1.2, 0.12, '#ffffff', at(x, 0.05), [0, a, 0]), box(1.0, 0.96, 0.2, GLASS, at(x, 0.05), [0, a, 0])); }
  return part(l);
}
const correa = (l) => part(l.map(([a, b]) => bar(a, b, 0.08, '#ff7a1a')));
// Barra que flota arriba de la tolva y del molde: cuánto cemento tiene
function barra(corre = 0) { // corre: cuánto va a la izquierda en la pantalla, para no tapar lo que cuelga
  const s = (c, w, h, o) => { const k = new THREE.Sprite(new THREE.SpriteMaterial({ color: c, depthTest: false, transparent: true })); k.scale.set(w, h, 1); k.renderOrder = o; k.visible = false; scene.add(k); return k; };
  const A = 3.2, fondo = s('#20262d', A + 0.2, 0.68, 20), lleno = s('#ffffff', A, 0.48, 21);
  fondo.center.x = 0.5 + corre / (A + 0.2);
  return (p, v, color) => { fondo.visible = !!p; lleno.visible = !!p && v > 0.01; if (!p) return; fondo.position.set(p.x, p.y, p.z); lleno.position.copy(fondo.position); v = Math.min(1, v); lleno.scale.x = A * v; lleno.center.x = v > 0.01 ? (0.5 + corre / A) / v : 0.5; lleno.material.color.set(color); };
}

/* ---------- Objetos ---------- */
const pared = (x, z, hx, hz) => boxShape(hx, H / 2, hz, [x, 0, z]);
export const makeMedio = (s, x, y, z) => {
  const mesh = part(piezasMedio(s)), holder = new THREE.Group(); mesh.position.x = -s * CX; holder.add(mesh);
  const correas = correa([-1, 1].flatMap((q) => [s * R, s * 0.3].map((a) => [[a - s * CX, H / 2, q * R], [0, H / 2 + 2, 0]]))); holder.add(correas);
  return addEntity({ kind: 'medio', k: s, correas, aguante: 99, dz: s * 0.37, mass: 800, mesh: holder, pos: [x, y, z], attachY: H / 2 + 2,
    shapes: [pared(s * (R - CX), 0, 0.12, L / 2 + 0.15), pared(-s * 0.15, R, L / 4, 0.12), pared(-s * 0.15, -R, L / 4, 0.12)], contacts: boxCorners(1.9, H / 2, R) });
};
const makeMolde = () => {
  const holder = new THREE.Group(); part([...piezasMedio(1), ...piezasMedio(-1)], holder);
  const correas = correa([-1, 1].flatMap((x) => [-1, 1].map((z) => [[x * 3.5, 1.35, z * 3.5], [0, 4.6, 0]]))); holder.add(correas);
  return addEntity({ kind: 'molde', correas, aguante: 99, mass: 1600, mesh: holder, pos: [0, 50, 0], attachY: 4.6,
    shapes: [pared(R, 0, 0.12, R), pared(-R, 0, 0.12, R), pared(0, R, R, 0.12), pared(0, -R, R, 0.12)], contacts: boxCorners(R, H / 2, R) });
};
export function makePiso(lv, color, tapado) {
  const mesh = new THREE.Group(); mesh.add(tapado ? part([b0(L, BH - 0.02, L, SECO, [0, 0, 0])]) : mPiso(color, lv === 0));
  const e = addEntity({ kind: 'piso', mass: 5000, aguante: tapado ? 99 : 6, tapado: !!tapado, mesh, pos: [0, 50, 0], attachY: BH / 2, shapes: [boxShape(L / 2, BH / 2, L / 2)], contacts: boxCorners(L / 2, BH / 2, L / 2) });
  e.body.collisionFilterGroup = PISO_G; e.destapar = () => { e.tapado = false; mesh.clear(); mesh.add(mPiso(color, lv === 0)); };
  return e;
}
function makeTolva() {
  const m = mTolva(), { x, z } = CASA;
  return addEntity({ kind: 'tolva', m, fill: 0, mass: 900, mesh: m.g, pos: [x, terrain.height(x, z) + 1.02, z], attachY: 2.38, shapes: [boxShape(1.08, 0.97, 1.08)], contacts: boxCorners(1.15, 1, 1.15) });
}

/* ---------- Estado ---------- */
// lug: dónde va el molde en cada piso; mit: dónde va cada mitad. El piso ya seco está en obra.slots
export const mol = { on: false, lug: [], mit: [], suelo: null, tolva: null, fill: 0, seca: 0, lleno: () => mol.fill >= 0.985 };
let cx = null; // lo que presta missions.js
export const conMolde = (o) => { cx = o; };
export const pisoSlots = (ny) => Array.from({ length: ny }, (_, lv) => ({ x: 0, y: Y0 + BH / 2 + lv * BH, z: 0, lv, id: 'piso', ent: null }));
export const molde = () => ents.find((e) => e.kind === 'molde');
const enLugar = () => mol.lug.find((s) => s.ent && !s.ent.tween), base = (lv) => Y0 + lv * BH;
const seco = (s) => !!cx.obra.slots[s.lv].ent;
export const puesto = () => !!mol.lug.find((s) => s.ent); // el molde está en el edificio
const destapados = () => cx.obra.slots.filter((s) => s.ent && !s.ent.tapado).length;

const hie = hierros(), cem = new THREE.Mesh(new THREE.BoxGeometry(L, 1, L), new THREE.MeshLambertMaterial()), cH = new THREE.Color(HUM), cS = new THREE.Color(SECO);
const chorro = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1, 12), new THREE.MeshLambertMaterial({ color: HUM })), bM = barra(7), bT = barra();
cem.receiveShadow = true; for (const o of [hie, cem, chorro]) { o.visible = false; scene.add(o); }

export const lugaresMolde = () => [...mol.lug, ...mol.mit];
export function iniciarMolde(on, ny) { // los objetos de antes los saca startObra
  Object.assign(mol, { on, fill: 0, seca: 0, tolva: null, derrame: 0, lug: [], mit: [], suelo: null, verT: 0 });
  hie.visible = cem.visible = chorro.visible = false; bM(null); bT(null);
  if (!on) return;
  mol.lug = pisoSlots(ny).map((s) => ({ x: 0, y: base(s.lv) + H / 2, z: 0, lv: s.lv, ent: null }));
  mol.mit = [-1, 1].map((k) => ({ x: k * CX, y: Y0 + H / 2, z: 0, k, ent: null }));
  mol.suelo = { ...REPOSO, y: terrain.height(REPOSO.x, REPOSO.z) + H / 2, suelo: true, ent: null };
  mol.tolva = makeTolva();
}
export function lugares(e) { // dónde se puede apoyar cada pieza
  if (e.kind === 'medio') return mol.mit.filter((s) => !s.ent && s.k === e.k);
  if (e.kind !== 'molde' || e.guia) return [];
  const n = cx.placed(); return n < mol.lug.length ? [mol.lug[n]] : [mol.suelo];
}
export function pedidoMolde(libre) { // las mitades que faltan
  if (molde()) return null;
  const hay = ents.filter((e) => e.kind === 'medio' && !e.slot && libre(e)).map((e) => e.k), F = mol.mit.filter((s) => !s.ent && !hay.includes(s.k));
  return F.length ? { kind: 'medio', n: F.length, crear: (x, y, z, i) => makeMedio(F[i].k, x, y, z) } : null;
}
// Se apoyó una mitad o el molde
export function apoyado(e) {
  if (e.kind === 'medio') {
    audio.clank();
    if (!mol.mit.every((s) => s.ent && !s.ent.tween)) return;
    for (const s of mol.mit) { removeEntity(s.ent); s.ent = null; }
    const m = makeMolde(); cx.put(m, mol.lug[0], true); m.mesh.position.copy(m.body.position); mol.fill = mol.seca = 0;
    for (const z of [-R, R]) puff(0, 2, z, 16, HAZ, { speed: 4, size: 0.2 }); audio.good(); cx.toastAll('¡Molde armado! Ahora traé cemento con la tolva');
  } else if (e.slot.suelo) { e.slot.ent = null; e.slot = null; setDynamic(e); audio.good(); cx.toastAll('¡Edificio listo! Ahora falta el techo'); }
  else if (seco(e.slot)) e.listo = true; // volvió a bajar sobre el piso ya hecho
  else { mol.fill = mol.seca = 0; audio.good(); }
}
// Por qué la grúa no puede agarrarlo todavía
hooks.noAgarra = (e) => {
  if (!e || !e.slot) return '';
  if (e.kind === 'molde') return e.listo ? '' : mol.lleno() ? '¡El cemento todavía está fresco! Esperá a que se seque' : 'Primero hay que llenar el molde con cemento';
  return e.kind === 'medio' ? 'Esa mitad ya está en su lugar: falta la otra' : e.kind === 'piso' ? 'Ese piso ya está pegado al edificio' : '';
};
// Apuntando adentro del molde vale como apuntarle al molde
hooks.apunta = (a) => { const s = mol.on && enLugar(); return s && (!a.ent || a.ent.kind === 'piso') && Math.max(Math.abs(a.x), Math.abs(a.z)) < R + 0.3 && a.y > s.y - 1.6 && s.ent.listo ? s.ent : null; };
export function levantado(e) { // la grúa agarró el molde
  if (e.kind !== 'molde' || !e.slot) return;
  const s = e.slot; s.ent = null; e.slot = null; e.listo = false; e.guia = s; setDynamic(e); e.body.collisionFilterMask = ~PISO_G;
  const p = cx.obra.slots[s.lv].ent; mol.fill = mol.seca = 0;
  if (p && p.tapado) { p.destapar(); audio.good(); puff(0, s.y, 0, 50, ['#ffffff', '#ffd21f', cx.obra.def.cols[s.lv]], { speed: 6, spread: 8, size: 0.25 }); }
}
// Mientras rodea el piso recién hecho, el molde solo sube o baja, como por rieles: así no se traba ni arrastra el edificio
hooks.guiar = () => {
  const e = mol.on && molde(), s = e && e.guia; if (!s) return;
  const b = e.body, p = b.position;
  if (p.y - s.y > BH + 0.08 || Math.hypot(p.x, p.z) > 2) { e.guia = null; b.collisionFilterMask = -1; return; }
  p.x = p.z = 0; b.velocity.x = b.velocity.z = 0; b.angularVelocity.setZero(); b.quaternion.set(0, 0, 0, 1); if (p.y < s.y) { p.y = s.y; b.velocity.y = Math.max(0, b.velocity.y); }
};
export function soltado(e) { // lo soltó antes de sacarlo del piso: vuelve a bajar
  if (e.kind !== 'molde' || !e.guia) return false;
  const s = e.guia; e.guia = null; e.body.collisionFilterMask = -1; cx.put(e, s); return true;
}

/* ---------- Tolva ---------- */
const derecha = (e) => e.body.quaternion.vmult(C.Vec3.UNIT_Y).y > 0.8, alto = (e) => e.body.position.y - 1 - terrain.top(e.body.position.x, e.body.position.z, e.body.position.y);
hooks.cargable = (e) => e.kind === 'tolva' && derecha(e) && alto(e) < 1.3;
hooks.cargar = (e, a) => { // el camión le echa cemento. Devuelve cuánto entró
  const v = Math.min(a, 1 - e.fill); e.fill += v; mol.verT = 1.5;
  if (v > 0 && e.fill > 0.995) { e.fill = 1; audio.good(); return [v, '¡Tolva llena! Llevala con la grúa']; }
  return [v];
};
const adentro = (e, m = 0) => { const s = enLugar(), p = e.body.position; return s && Math.max(Math.abs(p.x), Math.abs(p.z)) < R - 0.35 + m && p.y > s.y ? s : null; };
// Clic de la grúa llevando la tolva. Devuelve true si el clic era para la compuerta y no para soltarla
hooks.compuerta = (e, clic, say) => {
  if (e.kind !== 'tolva' || !mol.on) return false;
  const s = adentro(e, 0.5), p = e.body.position, aire = alto(e) > 1.3;
  if (e.fill < 0.01) { if (clic && s) { audio.bad(); say('La tolva está vacía: llevala a cargar cemento'); } return !!s; }
  if (!s && !aire) return false; // cerca del piso: se apoya
  if (s && (seco(s) || mol.lleno())) { if (clic) { audio.bad(); say(seco(s) ? 'Ese piso ya está listo: levantá el molde' : 'El molde ya está lleno: guardá ese cemento para el próximo piso'); } return true; }
  e.abre = 0.12; const d = Math.min(e.fill, cx.dt / VUELCO); e.fill = e.fill - d < 0.012 ? 0 : e.fill - d; mol.verT = 1.5;
  const q = adentro(e), y = q ? base(q.lv) + mol.fill * BH : Math.max(Math.abs(p.x), Math.abs(p.z)) < L / 2 ? base(cx.placed()) : terrain.top(p.x, p.z, p.y); e.cae = y;
  if (q) {
    mol.fill = Math.min(1, mol.fill + d / TOLVAS); mol.seca = 0;
    puff(p.x, y + 0.2, p.z, 2, HUM, { size: 0.3, spread: 1.4, speed: 2 });
    if (mol.lleno()) { mol.fill = 1; audio.good(); say('¡Molde lleno! Ahora se seca'); } else if (!e.fill) say('¡Va la mitad! Falta otra tolva');
  } else {
    if (clic) { audio.bad(); say('¡Cuidado! Todavía no está arriba del molde'); }
    puff(p.x, y + 0.2, p.z, 3, HUM, { size: 0.3, spread: 1.4, speed: 3 }); if (Math.random() < 0.3) terrain.splat(p.x + Math.random() - 0.5, p.z + Math.random() - 0.5, 1.5);
    if (!e.fill) { audio.bad(); say('¡El cemento cayó afuera! Hay que cargar la tolva otra vez'); }
  }
  if (Math.random() < 0.2) audio.pour();
  return true;
};

/* ---------- Cada cuadro ---------- */
const lejos = (e, dt) => { // rodó hasta donde la grúa no llega, y nadie lo mueve: vuelve cerca de la obra
  const p = e.body.position; e.perdido = !e.slot && !e.carrier && !e.tween && Math.hypot(p.x, p.z + 17) > 30 && e.body.velocity.length() < 0.5 ? (e.perdido || 0) + dt : 0;
  if (e.perdido > 6) { e.perdido = 0; correr(e); }
};
export function moverMolde(dt) {
  if (!mol.on) return;
  cx.dt = dt; const t = mol.tolva, e = molde(), s = enLugar(), o = cx.obra;
  // Molde: se llena, se seca y queda el piso hecho (tapado hasta que se levanta)
  if (s && !seco(s) && mol.lleno() && (mol.seca += dt) >= SECA) {
    for (const q of ents.filter((q) => q !== s.ent && !q.slot && !q.fixed && !q.carrier && q.body.type === C.Body.DYNAMIC && Math.max(Math.abs(q.body.position.x), Math.abs(q.body.position.z)) < L / 2 && Math.abs(q.body.position.y - s.y) < 1.4)) correr(q); // lo que había caído adentro
    const p = makePiso(s.lv, o.def.cols[s.lv], true); cx.put(p, o.slots[s.lv], true); s.ent.listo = true;
    audio.good(); cx.toastAll(s.lv < mol.lug.length - 1 ? '¡Se secó! Levantá el molde con la grúa' : '¡Se secó el último piso! Bajá el molde al piso');
  }
  const mojado = s && !seco(s), lv = s ? s.lv : 0;
  hie.visible = o.siteReady && !o.done && (s ? !seco(s) : !cx.placed()); hie.position.y = base(lv);
  cem.visible = !!mojado && mol.fill > 0.01; cem.scale.y = Math.max(0.01, mol.fill * BH - 0.02); cem.position.y = base(lv) + cem.scale.y / 2; cem.material.color.copy(cH).lerp(cS, Math.min(1, mol.seca / SECA));
  const nec = mojado && mol.fill > 0.01; bM(nec ? { x: 0, y: s.y + 1, z: 0 } : null, mol.lleno() ? mol.seca / SECA : mol.fill, mol.lleno() ? '#3dff7c' : '#b9c2ca');
  if (e) { e.correas.visible = !e.slot || !!e.listo; lejos(e, dt); }
  if (!t || t.gone) return;
  // Tolva
  lejos(t, dt); mol.verT -= dt; t.abre = (t.abre || 0) - dt;
  const ab = t.abre > 0, p = t.body.position; t.m.abierta.visible = ab; t.m.cerrada.visible = !ab;
  t.m.cem.visible = t.fill > 0.01; t.m.cem.scale.set(0.5 + 0.55 * Math.sqrt(t.fill), 0.06 + 0.24 * t.fill, 0.5 + 0.55 * Math.sqrt(t.fill));
  chorro.visible = ab; if (ab) { const h = Math.max(0.1, p.y - 0.75 - t.cae); chorro.position.set(p.x, t.cae + h / 2, p.z); chorro.scale.y = h; }
  bT(mol.verT > 0 && !ab && alto(t) < 1.5 ? { x: p.x, y: p.y + 3.1, z: p.z } : null, t.fill, '#b9c2ca');
  if (t.fill > 0.01 && !t.carrier && t.body.quaternion.vmult(C.Vec3.UNIT_Y).y < 0.4) { t.fill = 0; for (let i = 0; i < 4; i++) terrain.splat(p.x + Math.random() * 2 - 1, p.z + Math.random() * 2 - 1, 1.5); audio.bad(); cx.toastAll('¡La tolva se volcó y perdió el cemento!'); }
}

/* ---------- Guía ---------- */
export function pasosMolde() {
  const o = cx.obra, n = cx.placed(), N = o.slots.length, m = molde(), s = enLugar(), alz = destapados(), f = o.done ? N : n + (s && !seco(s) ? mol.fill : 0);
  const P = [{ id: 'molde', t: 'Armar el molde', p: m || o.done ? 1 : mol.mit.filter((s) => s.ent).length / 2, u: 2 }, { id: 'llenar', t: 'Llenar el molde con cemento', p: f / N, u: N }, { id: 'apilar', t: 'Levantar el molde', p: o.done ? 1 : alz / N, u: N }];
  if (!o.done && m && o.siteReady && alz < N && (n > alz || !s)) P[2].ahora = true; // primero terminar con este piso
  return P;
}
export function ayudaMolde({ on, go, at, alGancho, alSemi, crane, torre, ce, MIX }) {
  const e = molde(), t = mol.tolva, s = enLugar(), n = cx.placed(), N = mol.lug.length, g = crane || torre, c = g.cargo, arriba = (y) => ({ x: 0, y, z: 0 }), reposo = { ...REPOSO, y: 5 };
  if (!e) {
    if (c && c.kind === 'medio') return go(g, { text: 'Llevala al lugar verde y hacé clic para soltar', at: { x: c.k * CX, y: 7, z: 0 } });
    const r = ents.find((q) => q.kind === 'medio' && !q.slot && !q.viaja && (q.listo || !q.montado));
    return r ? go(g, { text: 'Hacé clic en una mitad del molde para agarrarla', at: alGancho(r) }) : { text: 'Ya viene el camión con el molde', at: alSemi() };
  }
  if (e.carrier) return go(e.carrier, n < N ? { text: e.guia ? 'Subí el molde hasta que pase el piso' : 'Apoyá el molde en el lugar verde, arriba del último piso', at: arriba(base(n) + 5) } : { text: e.guia ? 'Subí el molde hasta que pase el piso' : 'Bajá el molde al piso, en el lugar verde', at: reposo });
  if (!s && n < N) return go(g, { text: 'Agarrá el molde con la grúa', at: alGancho(e) });
  if (s && seco(s)) {
    if (c && c.kind === 'tolva') return go(g, { text: 'El piso ya está: apoyá la tolva abajo y vení a buscar el molde', at: { ...CASA, y: 5 } });
    return go(g, { text: n < N ? 'Hacé clic en el molde para levantarlo' : 'Levantá el molde y bajalo al piso', at: alGancho(e) });
  }
  if (!s) return null;
  if (mol.lleno()) return c && c.kind === 'tolva' ? go(g, { text: 'Mientras se seca, apoyá la tolva en el piso', at: { ...CASA, y: 5 } }) : { text: 'El cemento se está secando: esperá un poquito', at: arriba(s.y + 5) };
  if (t.carrier) {
    if (t.fill > 0.01 && !on(ce) || t.fill >= 0.99) return go(t.carrier, adentro(t) ? { text: 'Mantené el clic para echar el cemento', at: null } : { text: 'Subí la tolva y llevala arriba del molde', at: arriba(s.y + 5) });
    if (alto(t) > 1.3) return go(t.carrier, { text: 'Bajá la tolva al piso para llenarla', at: { ...CASA, y: 5 } });
  } else {
    if (!derecha(t)) return go(g, { text: 'La tolva está caída: agarrala con la grúa para enderezarla', at: at(t, 4) });
    if (t.fill >= 0.99 || (t.fill > 0.3 && crane)) return go(g, { text: 'Agarrá la tolva con la grúa', at: alGancho(t) });
  }
  if (ce.tank < 0.3) return go(ce, { text: 'Cargá cemento junto al silo', at: { ...MIX, y: 4 } });
  return go(ce, { text: 'Estacioná cerca y mantené clic en la tolva', at: at(t, 5.2) });
}
