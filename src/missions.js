// La obra: tierra, nivelado, cemento, apilado y techo. También la ciudad y los objetos para jugar.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as M from './models.js';
import { C, terrain, ents, scene, G, addEntity, plant, removeEntity, boxShape, boxCorners, setStatic, setDynamic, uproot, puff, CONFETI } from './world.js';
import { machines, byId, hooks, release, attachPoint, sendHome, DUMP, MIX, PLANTA, TRUCK_CAP, TABLERO } from './machines.js';
import { lecciones, quitarAro } from './aprender.js';
import { nombre } from './danio.js';
import { calle, abrirCalle, verCalle, ayuda } from './calle.js';
import { proxima, usa, TOTAL } from './turnos.js';
import { piezas, modeloTecho, almena } from './techos.js';
import { SITE } from './terrain.js';
import { audio } from './audio.js';
import { semi, moverSemi, reiniciarSemi, armarCarril, volverAlSemi, correr } from './semi.js';
import { mol, molde, conMolde, iniciarMolde, moverMolde, makePiso, pisoSlots, lugares, lugaresMolde, pedidoMolde, apoyado, levantado, soltado, puesto, pasosMolde, ayudaMolde } from './molde.js';

const { B, BH } = M;
export const OBRAS = [
  { name: 'Aprendizaje', escuela: true, nx: 1, nz: 1, ny: 1, tierra: 4, cols: ['#ffd97a'], txt: 'Practicá con cada máquina, una por una.' },
  { name: 'Casita', nx: 2, nz: 1, ny: 1, roof: 'casa', tierra: 6, cols: ['#ffd97a', '#ffb38a'], txt: 'Tu primera obra, de principio a fin.' },
  { name: 'Escuela', despejar: true, nx: 2, nz: 2, ny: 2, roof: 'escuela', tierra: 8, cols: ['#7cc7f2', '#f28fb0'], txt: 'Sacá los árboles y el auto viejo con la grúa.' },
  { name: 'Castillo', demoler: true, almenas: true, nx: 3, nz: 2, ny: 2, roof: 'castillo', tierra: 8, cols: ['#c3cbd6', '#a9b4c4'], txt: 'Demolé el edificio viejo y llevate los escombros.' },
  { name: 'Rascacielos', molde: true, viento: true, antena: true, nx: 2, nz: 2, ny: 4, roof: 'rascacielos', tierra: 12, cols: ['#6ad0b3', '#8aa7f5', '#f2b56b', '#c79af0'], txt: 'Subí el edificio con un molde, una tolva de cemento y mucho viento.' },
  { name: 'Puente', puente: true, nx: 2, nz: 2, ny: 1, tierra: 6, cols: ['#c4cbd1'], txt: 'Armá un puente, asfaltá la calle y cruzá con el camión cargado.' },
];
export const ULTIMA = OBRAS.length - 1;
/* Progreso guardado: max = última misión desbloqueada; hechas = las terminadas */
export const progreso = { max: 0, hechas: [], ult: 0 };
try {
  const g = JSON.parse(localStorage.getItem('progreso') || 'null'), v = localStorage.getItem('obra');
  if (g) Object.assign(progreso, g);
  else if (v !== null) { const n = Math.max(0, parseInt(v, 10) || 0); progreso.max = progreso.ult = n && Math.min(ULTIMA, n + 1); for (let i = 1; i <= Math.min(4, n); i++) progreso.hechas.push(i); } // partidas de antes del menú
} catch { /* sin guardado */ }
const guardar = () => { try { localStorage.setItem('progreso', JSON.stringify(progreso)); } catch { /* sin guardado */ } };
const VIAJE = 4; // bloques que trae el semi en cada viaje
const Y0 = 0.08, NOROT = new C.Quaternion();
export const obra = { n: 0, def: null, slots: [], techos: [], extra: [], items: [], lec: 0, dirt: 0, level: 0, siteReady: false, done: false, onDone: null };
let toastAll = () => {}; // toastAll(texto, i): sin i, a los dos. Solo para lo que cambia la obra de los dos
const avisarA = (m, t) => m.player && m.player.say(t); // lo que hizo una máquina le importa solo a quien la maneja
export const setToast = (f) => { toastAll = f; };
hooks.avisar = (t) => toastAll(t);

const slab = new THREE.Mesh(new THREE.BoxGeometry(SITE * 2, 0.2, SITE * 2), new THREE.MeshLambertMaterial({ color: '#cdd3d8' }));
slab.position.y = Y0 - 0.1; slab.receiveShadow = true; scene.add(slab);
const ghostMat = new THREE.MeshBasicMaterial({ color: '#1fe85c', transparent: true, opacity: 0.5, depthWrite: false });
const rojoMat = ghostMat.clone(); rojoMat.color.set('#ff3b30');
// Marco macizo en los bordes, para que el lugar se distinga sobre bloques de cualquier color
const marcoMat = new THREE.MeshBasicMaterial({ color: '#00c23a' }), marcoRojo = new THREE.MeshBasicMaterial({ color: '#d81f14' });
const marcoGeo = mergeGeometries([-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [[B + 0.2, 0.2, 0.2, 0, a * BH / 2, b * B / 2], [0.2, 0.2, B + 0.2, a * B / 2, b * BH / 2, 0], [0.2, BH, 0.2, a * B / 2, 0, b * B / 2]])).map(([w, h, d, x, y, z]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)));
const ghosts = Array.from({ length: 6 }, () => { const g = new THREE.Mesh(new THREE.BoxGeometry(B, BH, B), ghostMat); g.add(new THREE.Mesh(marcoGeo, marcoMat)); g.visible = false; scene.add(g); return g; });

/* ---------- Bloques ---------- */
let colorI = 0;
export function makeBlock(x, y, z) {
  const { g, fill } = M.mold(), holder = new THREE.Group(); holder.add(g);
  return addEntity({ kind: 'bloque', mass: 1700, mu: 0.6, mesh: holder, mold: g, fillMesh: fill, fill: 0, filled: false, pos: [x, y, z], attachY: BH / 2,
    shapes: [boxShape(B / 2 - 0.02, BH / 2, B / 2 - 0.02)], contacts: boxCorners(B / 2, BH / 2, B / 2) });
}
function finishBlock(e, color, door) {
  e.filled = true; e.fill = 1;
  e.mesh.clear(); e.mesh.add(color === 'pilar' ? M.pilar() : M.wallBlock(color, door));
}
hooks.fill = (e, a) => {
  if (e.filled) return;
  e.fill += a; e.fillMesh.visible = true; e.fillMesh.position.y = -BH / 2 + 0.2 + Math.min(1, e.fill) * (BH - 0.3);
  if (e.fill >= 0.99) {
    const c = obra.def.cols; finishBlock(e, obra.def.puente ? 'pilar' : c[colorI % c.length], colorI % 4 === 0); colorI++;
    const p = e.body.position; puff(p.x, p.y + 1.5, p.z, 24, CONFETI, { speed: 4, up: 2 }); audio.good(); avisarA(byId.cemento, '¡Bloque listo para la grúa!');
  }
};
function makeTecho(p, x, y, z) {
  const { g, correas, bandera } = modeloTecho(p), L = p.cajas || [[p.w / 2 - 0.03, p.d / 2 - 0.03, 0, 1.2]], sobre = ([hx, hz, , y1, cx = 0, cz = 0]) => [-hx, hx].flatMap((dx) => [-hz, hz].map((dz) => ({ p: new C.Vec3(cx + dx, y1 - 0.6, cz + dz), r: 0 })));
  return addEntity({ kind: 'techo', k: p.k, nom: p.nom, correas, bandera, mass: 900, mesh: g, pos: [x, y, z], attachY: p.alto - 0.6, shapes: L.map(([hx, hz, y0, y1, cx = 0, cz = 0]) => boxShape(hx, (y1 - y0) / 2, hz, [cx, (y0 + y1) / 2 - 0.6, cz])),
    contacts: [...sobre([L[0][0], L[0][1], 0, 0]), ...L.flatMap(sobre)] });
}
function makeAntena(x, y, z) {
  return addEntity({ kind: 'antena', fino: [-1.3, 4.1], mass: 300, mesh: M.antena(), pos: [x, y, z], attachY: 4.1, angDamp: 0.5, shapes: [boxShape(0.75, 0.13, 0.75, [0, -1.27, 0]), boxShape(0.12, 2.6, 0.12, [0, 1.3, 0])], contacts: [...boxCorners(0.85, 0.05, 0.85, -1.35), { p: new C.Vec3(0, 4, 0), r: 0.2 }] });
}
function makeTramo(x, y, z) {
  const piso = boxShape(M.TR.l / 2, 0.25, M.TR.w / 2); piso.shape.collisionFilterGroup = TABLERO;
  return addEntity({ kind: 'puente', mass: 1200, aguante: 12, mesh: M.tramo(), pos: [x, y, z], attachY: 0.3, shapes: [piso, boxShape(M.TR.l / 2, 0.45, 0.08, [0, 0.7, 3.08]), boxShape(M.TR.l / 2, 0.45, 0.08, [0, 0.7, -3.08])], contacts: boxCorners(M.TR.l / 2, 0.25, M.TR.w / 2) });
}
function makeEscombro(x, y, z, v) {
  const e = addEntity({ kind: 'escombro', tipo: 'tubo', pesado: false, sinBrazo: true, mass: 350, mesh: M.escombro(), pos: [x, y, z], attachY: 0.45, angDamp: 0.4, shapes: [boxShape(0.5, 0.42, 0.5)], contacts: boxCorners(0.5, 0.42, 0.5) });
  e.body.wakeUp(); if (v) { e.body.velocity.set(...v); e.body.angularVelocity.set(Math.random() * 4 - 2, Math.random() * 4 - 2, Math.random() * 4 - 2); }
  return e;
}

/* ---------- Lugares del edificio ---------- */
const TOPE = 1.3; // altura del piso del puente
function makeSlots(def) {
  const a = [];
  if (def.molde) return pisoSlots(def.ny);
  if (def.puente) { for (const x of [-1.78, 1.78]) for (const z of [-1.76, 1.76]) a.push({ x, y: TOPE - 0.5 - BH / 2, z, lv: 0, id: `${x},${z}`, ent: null }); return a; }
  for (let y = 0; y < def.ny; y++) for (let z = 0; z < def.nz; z++) for (let x = 0; x < def.nx; x++)
    a.push({ x: (x - (def.nx - 1) / 2) * B, y: Y0 + BH / 2 + y * BH, z: (z - (def.nz - 1) / 2) * B, lv: y, id: `${x},${z}`, almena: !!def.almenas && y === def.ny - 1 && x === 1, ent: null });
  return a;
}
const makeTechos = (def) => piezas(def.roof).map((p) => ({ x: p.x, z: p.z, y: Y0 + def.ny * BH + 0.6, k: p.k, w: p.w, d: p.d, p, ent: null }));
const techado = () => obra.techos.every((s) => s.ent);
function makeExtra(def) { // lo que va después de las paredes, además del techo
  if (def.puente) return [-1, 0, 1].map((i) => ({ x: i * M.TR.l, y: TOPE - 0.25, z: 0, ent: null }));
  if (def.antena) return [{ x: B / 2, y: Y0 + def.ny * BH + 0.51 + 1.4, z: 1.7, ent: null }];
  return [];
}
// Lo que queda fuera del alcance de la grúa torre no cuenta: aparece un reemplazo
const inReach = (e) => Math.hypot(e.body.position.x, e.body.position.z + 17) < 31;
const free = () => obra.slots.filter((s) => !s.ent && (s.lv === 0 || obra.slots.some((o) => o.id === s.id && o.lv === s.lv - 1 && o.ent)));
export const placed = () => obra.slots.filter((s) => s.ent).length;
const wallsUp = () => placed() === obra.slots.length;
function targets(e) {
  if (!obra.siteReady || obra.done) return [];
  if (e.kind === 'medio' || e.kind === 'molde') return e.slot ? [] : lugares(e);
  if (obra.def.molde && puesto()) return []; // el techo va recién cuando se bajó el molde
  if (e.kind === 'bloque' && e.filled) return free();
  if (e.slot || !wallsUp()) return [];
  if (e.kind === 'techo') return obra.techos.filter((s) => !s.ent && s.k === e.k);
  if (e.kind === 'puente' || (e.kind === 'antena' && techado())) return obra.extra.filter((s) => !s.ent);
  return [];
}
function put(e, s, quick) {
  const b = e.body; s.ent = e; e.slot = s;
  setStatic(e);
  const p1 = new C.Vec3(s.x, s.y, s.z);
  // Se endereza al cuarto de vuelta más cercano
  const f = b.quaternion.vmult(C.Vec3.UNIT_Z), q = e.kind === 'bloque' || e.kind === 'molde' ? Math.PI / 2 : e.kind === 'techo' || e.kind === 'medio' ? Math.PI * 2 : Math.PI, yaw = Math.round(Math.atan2(f.x, f.z) / q) * q;
  const q1 = new C.Quaternion().setFromEuler(0, yaw, 0);
  if (s.almena && e.kind === 'bloque') { const a = (e.almena = almena()); a.position.y = BH / 2; a.rotation.y = (s.z > 0 ? 0 : Math.PI) - (quick ? 0 : yaw); e.mesh.add(a); }
  if (quick) { b.position.copy(p1); b.quaternion.copy(NOROT); b.aabbNeedsUpdate = true; return; }
  e.tween = { t: 0, p0: b.position.clone(), p1, q0: b.quaternion.clone(), q1, done: () => { audio.thud(9); puff(s.x, s.y - 1, s.z, 18, '#e6cfa8', { speed: 4, spread: 4, size: 0.3 }); placedOne(e); } };
}
const armado = () => obra.extra.length > 0 && obra.extra.every((s) => s.ent);
function placedOne(e) {
  const d = obra.def;
  if (d.escuela) return;
  if (e.kind === 'medio' || e.kind === 'molde') return apoyado(e);
  if (e.kind === 'techo' && techado() && !d.antena) return finish();
  if (e.kind === 'antena') return finish();
  audio.good();
  if (e.kind === 'techo') techado() && toastAll('¡Techo listo! Falta la antena');
  else if (e.kind === 'puente') armado() && toastAll('¡Puente armado! Ahora hay que asfaltar la calle');
  else if (wallsUp()) toastAll(d.puente ? '¡Pilares listos! Ahora los tramos' : d.almenas ? '¡Paredes listas! Ahora faltan las torres' : '¡Paredes listas! Ahora falta el techo');
}
/* Lugar ocupado: algo (que no sea parte del edificio) se mete en el espacio de la pieza */
const O0 = new C.Vec3(), dif = new C.Vec3(), pw = new C.Vec3(), qw = new C.Quaternion(), eje = new C.Vec3();
function medida(q, s) { // mitad de cada lado, con un margen para lo que apenas roza
  const h = q === 'molde' ? [3.7, 1.35, 3.7] : q === 'medio' ? [1.8, 1.35, 3.7] : q === 'techo' ? [s.w / 2, 0.6, s.d / 2] : q === 'puente' ? [M.TR.l / 2, 0.8, M.TR.w / 2] : q === 'antena' ? [0.8, 1.3, 0.8] : [B / 2, BH / 2, B / 2];
  return [h[0] - 0.2, h[1] - 0.1, h[2] - 0.2];
}
const cajas = {};
function toca(b, s, h, sube) {
  dif.set(b.position.x - s.x, b.position.y - s.y - sube, b.position.z - s.z);
  if (dif.length() > b.boundingRadius + Math.hypot(...h)) return false;
  const caja = (cajas[h] ||= new C.Box(new C.Vec3(...h))).convexPolyhedronRepresentation;
  return b.shapes.some((f, i) => {
    b.quaternion.vmult(b.shapeOffsets[i], pw); pw.vadd(dif, pw); b.quaternion.mult(b.shapeOrientations[i], qw);
    const c = f.convexPolyhedronRepresentation || (f.faces && f);
    if (c) return caja.findSeparatingAxis(c, O0, NOROT, pw, qw, eje);
    const r = f.radius || 0.3; return Math.hypot(Math.max(0, Math.abs(pw.x) - h[0]), Math.max(0, Math.abs(pw.y) - h[1]), Math.max(0, Math.abs(pw.z) - h[2])) < r;
  });
}
function estorbo(s, e, q = e.kind) {
  const h = medida(q, s), ex = byId.excavadora, sube = q === 'puente' ? 0.55 : 0; // el tramo es fino: también cuenta lo que esté parado encima
  for (const o of ents) if (o !== e && !o.slot && !o.tween && !o.fixed && o.kind !== 'base' && o.body.shapes.length && toca(o.body, s, h, sube)) return o;
  return ex !== e && [ex.arm, ...ex.limbs.map((l) => l.b)].some((b) => toca(b, s, h, sube)) ? ex : null; // el brazo de la excavadora también molesta
}
function lugarPara(e) {
  const p = e.body.position; let best = null, bd = e.kind === 'bloque' || e.kind === 'techo' || e.kind === 'medio' ? 2.7 : 3.2;
  for (const s of targets(e)) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; best = s; } }
  return best;
}
hooks.tapado = (e) => { const s = lugarPara(e), o = s && estorbo(s, e); return o ? `¡Lugar ocupado! Primero sacá ${nombre(o)}` : ''; };
// Si todos los lugares que siguen están ocupados, lo primero que hay que sacar
function estorboHint() {
  if (!obra.siteReady || obra.done) return null;
  const w = wallsUp(), t = obra.def.molde && (!w || puesto()) ? (molde() ? (puesto() ? [] : lugares({ kind: 'molde' })) : mol.mit.filter((s) => !s.ent)) : !w ? free() : obra.def.puente || techado() ? obra.extra.filter((s) => !s.ent) : obra.techos.filter((s) => !s.ent);
  const q = obra.def.molde && !w ? (molde() ? 'molde' : 'medio') : !w ? 'bloque' : obra.def.puente ? 'puente' : techado() ? 'antena' : 'techo', c = machines.map((m) => m.crane && m.cargo).find((e) => e && targets(e).length);
  let o = null; for (const s of t) { const x = estorbo(s, c || null, q); if (!x) return null; o ||= x; }
  return o;
}
hooks.released = (e, m) => {
  const p = e.body.position, near = Math.max(Math.abs(p.x), Math.abs(p.z)) < SITE, best = lugarPara(e);
  e.gentle = false;
  if (soltado(e) || volverAlSemi(e)) return;
  if (best) return estorbo(best, e) ? undefined : put(e, best); // si la grúa la perdió sobre algo, cae como cualquier cosa
  if (!near || obra.done) return;
  const pm = e.kind === 'medio' || e.kind === 'molde';
  if (rafaga > 0.2 && (e.filled || (pm && targets(e).some((s) => !s.suelo))) && obra.siteReady) { e.gentle = true; return avisarA(m, '¡El viento lo corrió! Probá cuando se calme'); }
  if (e.kind === 'bloque' && !e.filled) avisarA(m, '¡Ese bloque está vacío! Llenalo con cemento');
  else if ((e.kind === 'bloque' || pm) && !obra.siteReady) avisarA(m, 'Primero hay que nivelar el terreno');
};
hooks.cuidar = (e) => { e.gentle = targets(e).length > 0; }; // lo que se está por apilar no rompe el edificio si lo choca
// Los pedazos que quedan sobre el montón del cartel marrón: de adorno, no chocan
const monton = new THREE.InstancedMesh(M.escombro().geometry, M.mat, 16), enMonton = [], mo = new THREE.Object3D();
monton.castShadow = monton.receiveShadow = true; monton.frustumCulled = false; scene.add(monton);
const posarMonton = () => { enMonton.forEach(([x, z, g], i) => { mo.position.set(x, terrain.height(x, z) + 0.2, z); mo.rotation.set(g * 0.3, g, g * 0.2); mo.updateMatrix(); monton.setMatrixAt(i, mo.matrix); }); monton.count = enMonton.length; monton.instanceMatrix.needsUpdate = true; };
const amontonar = (x, z, r = 1.7) => { if (enMonton.length >= 16) enMonton.shift(); const a = Math.random() * 6.28, d = r * Math.sqrt(Math.random()); enMonton.push([x + Math.cos(a) * d, z + Math.sin(a) * d, Math.random() * 6.28]); posarMonton(); };
{ const antes = terrain.onChange; terrain.onChange = (x, z, r) => { antes(x, z, r); if (enMonton.some(([a, b]) => Math.hypot(a - x, b - z) < r + 2)) posarMonton(); }; }
posarMonton();
hooks.dirtAt = (x, z, v, rub = 0) => {
  if (Math.hypot(x - DUMP.x, z - DUMP.z) < DUMP.r + 1.5) { obra.dirt += v - rub; obra.esc += rub; if (rub > 0.01) terrain.deposit(x, z, 2.4, rub, 0, 1); for (obra.monton += rub; obra.monton >= 0.95; obra.monton--) amontonar(x, z); }
  else for (obra.perdido = (obra.perdido || 0) + rub; obra.perdido >= 0.95; obra.perdido--) hooks.rubble(x, terrain.height(x, z) + 1.5, z, 1);
};
hooks.pushed = (v) => { obra.empuje = (obra.empuje || 0) + v; };

/* ---------- Demolición ---------- */
hooks.rubble = (x, y, z, n) => { for (let i = 0; i < n; i++) makeEscombro(x + Math.random() - 0.5, y + i * 0.9, z + Math.random() - 0.5); };
hooks.scoop = (p) => { // la excavadora junta hasta dos escombros por balde
  const c = ents.filter((e) => e.kind === 'escombro' && !e.carrier && Math.hypot(e.body.position.x - p.x, e.body.position.z - p.z) < 2.9).slice(0, 2);
  c.forEach(removeEntity); if (c.length) audio.thud(6, 900); return c.length;
};
function demoler(e, v) {
  const s = e.slot; if (!s) return;
  for (const o of ents.filter((q) => q.kind === 'viejo' && q.slot.id === s.id && q.slot.lv >= s.lv)) {
    const p = o.body.position; o.slot = null; removeEntity(o);
    for (const k of [-0.8, 0.8]) makeEscombro(p.x + k, p.y, p.z + k * (Math.random() - 0.5), [v.x * 0.5 + k * 2, 2 + Math.random() * 2, v.z * 0.5 + (Math.random() - 0.5) * 3]);
    puff(p.x, p.y, p.z, 45, ['#a89f92', '#d6cfc4', '#8f877b'], { speed: 6, size: 0.45, spread: 3.5, g: 3, life: 1.3 });
  }
  audio.thud(14, 6000); G.shakes.push({ x: s.x, z: s.z, a: 0.35 });
  if (!ents.some((q) => q.kind === 'viejo')) { audio.good(); toastAll('¡Demolido! Ahora cargá los escombros con la excavadora'); }
}

/* ---------- Viento ---------- */
let rafaga = 0, dirV = 0;
hooks.wind = (y) => { if (rafaga <= 0) return null; const a = 6.5 * rafaga * Math.max(0, Math.min(1, (y - 2) / 8)); return { x: Math.sin(dirV) * a, z: Math.cos(dirV) * a }; };
let manga = null;
function viento(dt) {
  const on = obra.def.viento && !obra.done;
  if (on && !manga) { manga = M.manga(); manga.root.position.set(10.5, 0, -9.5); scene.add(manga.root); }
  if (!on) { if (manga) { scene.remove(manga.root); manga = null; } rafaga = 0; return; }
  const t = G.time; rafaga = Math.max(0, Math.sin(t * 0.5) * 0.65 + Math.sin(t * 0.23 + 1) * 0.45); dirV = 0.7 + Math.sin(t * 0.06) * 0.9;
  manga.sock.rotation.set(1.25 * (1 - Math.min(1, rafaga * 1.3)) + Math.sin(t * 9) * 0.05, dirV, 0, 'YXZ');
  if (rafaga > 0.35 && Math.random() < rafaga * 12 * dt) puff((Math.random() - 0.5) * 26, 5 + Math.random() * 9, (Math.random() - 0.5) * 26, 1, '#ffffff', { size: 0.13, speed: 0.4, g: 0, life: 1.4, vx: Math.sin(dirV) * 14, vz: Math.cos(dirV) * 14 });
  if (rafaga > 0.5 && Math.random() < dt * 1.5) audio.hiss(1.1, 500, 0.12);
}

/* ---------- Puente ---------- */
const agua = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 15.6), new THREE.MeshPhongMaterial({ color: '#3fa9e0', transparent: true, opacity: 0.78, shininess: 90 }));
agua.rotation.x = -Math.PI / 2; agua.position.y = -0.45; agua.visible = false; scene.add(agua);
const agua2 = agua.clone(); scene.add(agua2); // la del puente ya terminado, en la ciudad
function puente(dt) {
  const L = [...obra.extra, ...city.flatMap((c) => c.extra)].filter((s) => s.ent && s.ent.kind === 'puente' && !s.ent.tween);
  if (L.length !== terrain.decks.length) { terrain.decks = L.map((s) => ({ x0: s.x - M.TR.l / 2 - 0.1, x1: s.x + M.TR.l / 2 + 0.1, z0: s.z - 3.2, z1: s.z + 3.2, y: s.y + 0.25 })); for (const e of ents) if (e.mass) e.body.wakeUp(); }
  if (!obra.def.puente || !obra.siteReady) return;
  if (obra.extra.length) verCalle(obra.extra.filter((s) => s.ent && !s.ent.tween).length);
  for (const m of machines) if (!m.fixed && Math.abs(m.v) > 0.5) { const p = m.body.position; if (Math.abs(p.x) < 4.6 && Math.abs(p.z) < 7 && p.y < 0.4 && Math.random() < dt * 25) puff(p.x, -0.3, p.z, 3, ['#bfe6fa', '#ffffff'], { speed: 3, size: 0.22, spread: 2.5 }); }
  if (obra.done || !armado() || !calle.lista) return;
  const vo = byId.volcador, p = vo.body.position, en = Math.abs(p.z) < 3.4 && p.y > 1.6, arriba = en && Math.abs(p.x) < 5.3, c = obra.cruce;
  if (arriba && !c) { obra.cruce = { s: Math.sign(p.x) }; audio.creak(); if (vo.load < 3.9) avisarA(vo, '¡El camión tiene que ir cargado!'); }
  else if (!arriba && c) { obra.cruce = null; if (en && Math.sign(p.x) === -c.s) { if (vo.load >= 3.9) { toastAll('¡El puente aguanta!'); finish(); } else avisarA(vo, 'Cargá el camión hasta la mitad y cruzá otra vez'); } }
}
function breakOff(e, v) {
  if (e.kind === 'viejo') return demoler(e, v);
  const s = e.slot;
  if (!s) return;
  const up = s.id && [...obra.slots, ...city.flatMap((c) => c.slots)].filter((o) => o.ent && o.lv >= s.lv && Math.hypot(o.x - s.x, o.z - s.z) < 11); // ese piso y todo lo de arriba
  const roofs = [...obra.techos, ...obra.extra, ...city.flatMap((c) => [...c.techos, ...c.extra])].filter((r) => r !== s && r.ent && r.y >= s.y + (s.p ? 0.3 : -0.1) && Math.abs(r.x - s.x) < 7.5 && Math.abs(r.z - s.z) < 6);
  for (const k of [s, ...(up || []), ...roofs]) if (k.ent) { const x = k.ent; k.ent = null; x.slot = null; x.tween = null; if (x.almena) { x.mesh.remove(x.almena); x.almena = null; } setDynamic(x);
    const f = k === s ? 0.8 : 0.3 + Math.random() * 0.3, c = roofs.length ? roofs[0] : s, ox = x.body.position.x - c.x, oz = x.body.position.z - c.z;
    x.body.velocity.set(v.x * f + ox * 3.4, 1 + Math.random() * 2, v.z * f + oz * 3.4); x.body.angularVelocity.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5); }
  puff(s.x, s.y, s.z, 40, ['#e6cfa8', '#ffffff', '#c4cbd1'], { speed: 6, size: 0.4, spread: 4, g: 4, life: 1 });
  audio.thud(14);
}

/* ---------- Obra ---------- */
{ const antes = hooks.grabbed; hooks.grabbed = (e, m) => { antes(e, m); levantado(e); }; }
const LOOSE = ['medio', 'molde', 'tolva', 'piso', 'techo', 'antena', 'puente', 'viejo', 'escombro', 'bloque'];
const sacar = (e) => { machines.forEach((m) => { if (m.cargo === e) release(m, true); if (m.auto && m.auto.ent === e) m.auto = null; }); if (!e.gone) { e.slot = null; removeEntity(e); } };
/* Aprendizaje: un alumno por jugador. act = lección en curso (-1: ninguna), hechas = las cumplidas */
let AL = [], cuantos = 1;
const listo = (a) => a.hechas.size === TOTAL;
const alumno = (i) => {
  const a = { i, act: -1, hechas: new Set(), pausa: 0, espera: false };
  a.L = lecciones({ obra, toast: (t) => toastAll(t, i), item, abrirPiso, bloqueLleno, casa, sinPiso, tierra: (soloPiso) => tierra(a, soloPiso),
    limpiar: (tipo) => obra.items.filter((e) => e.tipo === tipo).forEach((e) => { sacar(e); obra.items.splice(obra.items.indexOf(e), 1); }),
    sinBloques: () => ents.filter((e) => e.kind === 'bloque' && e.filled && !e.slot && inReach(e)).forEach(sacar) });
  return a;
};
// Vuelve a su lugar, salvo que ahí esté parado el otro jugador
function casa(m) { const o = machines.find((q) => q !== m && q.player && !q.fixed && Math.hypot(q.body.position.x - m.home[0], q.body.position.z - m.home[1]) < 5.5); if (o) hooks.sana && hooks.sana(m); else sendHome(m); }
function sinPiso() { const s = obra.slots[0]; if (s && s.ent) { const e = s.ent; s.ent = null; sacar(e); } }
// Terreno para cavar y empujar: se rehace si ya hay piso o si el otro jugador ya lo emparejó
function tierra(a, soloPiso) {
  const otro = AL.find((o) => o !== a), usada = otro && !soloPiso && [1, 3].some((k) => otro.hechas.has(k) || a.hechas.has(k));
  if (!obra.siteReady && !usada) return;
  const cerca = ents.filter((e) => e.mass && !e.slot && terrain.inSite(e.body.position.x, e.body.position.z, 2)).map((e) => [e, terrain.height(e.body.position.x, e.body.position.z)]);
  sinPiso(); obra.siteReady = false; slab.visible = false; terrain.roughSite(obra.n, false);
  for (const [e, h] of cerca) { e.body.position.y += Math.max(0, terrain.height(e.body.position.x, e.body.position.z) - h) + 0.2; e.body.wakeUp(); }
}
export function startObra(n) {
  hooks.repararTodo && hooks.repararTodo();
  // Limpia lo que quedó de la misión anterior
  [...obra.slots, ...obra.techos, ...obra.extra, ...lugaresMolde()].forEach((s) => { if (s.ent) { sacar(s.ent); s.ent = null; } });
  obra.items.forEach(sacar); ents.filter((e) => LOOSE.includes(e.kind) && !e.slot).forEach(sacar); ents.filter((e) => e.kind === 'viejo').forEach(sacar);
  enMonton.length = 0; posarMonton(); terrain.limpiarEscombros();
  G.breakQueue.length = 0; quitarAro(); agua.visible = false;
  const { volcador: vo, excavadora: ex, topadora: to, cemento: ce } = byId;
  Object.assign(vo, { load: 0, rub: 0, asf: false }); Object.assign(ex, { bucketLoad: 0, rub: 0 }); Object.assign(to, { carried: 0, blade: false }); ce.tank = 1.5;
  const d = (obra.def = OBRAS[n]);
  Object.assign(obra, { n, slots: makeSlots(d), extra: makeExtra(d), items: [], techos: makeTechos(d), dirt: 0, level: 0, nivel0: null, siteReady: false, done: false, party: 0, cruce: null, apilando: false,
    despejado: !d.despejar, demolido: !d.demoler, esc: 0, escTot: 0, perdido: 0, monton: 0, empuje: 0, lec: 0, pausa: 0 });
  slab.visible = false; colorI = 0;
  terrain.roughSite(n, d.demoler); abrirCalle(!!d.puente);
  machines.forEach((m) => { sendHome(m); m.alto = m.viaje = 0; });
  for (const e of ents) if (e.mass && terrain.inSite(e.body.position.x, e.body.position.z, 2)) { e.body.position.y += 2.8; e.body.wakeUp(); }
  if (d.despejar) { [[3.6, 4.6], [6, 0.4], [0.4, -6.2]].forEach(([x, z]) => plant(item('arbol', x, z), 17, true)); item('autoViejo', 1, 0.2, 0.7); }
  if (d.demoler) {
    for (const lv of [0, 1]) for (const z of [-1.75, 1.75]) { const e = addEntity({ kind: 'viejo', mass: 900, mesh: M.viejo(), pos: [3.8, 0.02 + BH / 2 + lv * BH, z], attachY: BH / 2, shapes: [boxShape(B / 2 - 0.02, BH / 2, B / 2 - 0.02)], contacts: [] }); setStatic(e); e.slot = { x: 3.8, y: e.pos[1], z, lv, id: 'v' + z }; }
    obra.escTot = 8;
  }
  reiniciarSemi(); iniciarMolde(!!d.molde, d.ny);
  AL = []; if (d.escuela) alumnos(cuantos);
  progreso.ult = n; guardar();
  hooks.paisaje && hooks.paisaje();
  hooks.leccion && hooks.leccion();
}
function item(k, x, z, yaw = 0) { const e = hooks.prop(k, x, z, yaw); e.vida = 1; e.deMision = true; obra.items.push(e); return e; }
function abrirPiso() { obra.siteReady = true; terrain.finishSite(); slab.visible = true; for (const e of ents) if (e.mass) e.body.wakeUp(); }
function bloqueLleno() {
  if (ents.some((e) => e.kind === 'bloque' && e.filled && !e.slot && inReach(e))) return;
  const c = semi.fase === 'listo' && semi.carga.find((q) => q.e.kind === 'bloque');
  if (c) return finishBlock(c.e, obra.def.cols[0], true); // el que está en el camión
  const b = makeBlock(21, terrain.height(21, -5) + BH / 2 + 0.6, -5); finishBlock(b, obra.def.cols[0], true); b.body.wakeUp();
}
// Qué lección le toca al jugador i. m = null: está esperando o ya terminó, y puede practicar con cualquiera que esté libre
export const leccion = (i = 0) => { const a = !obra.done && AL[i]; return a ? { k: a.act, m: a.act < 0 ? null : a.L[a.act].m, listo: listo(a) } : null; };
// La máquina hace falta para la lección del otro
export const ocupada = (m, i) => AL.some((a) => a.i !== i && a.act >= 0 && !obra.done && usa(a.act, m.id));
export function alumnos(n) { // cuántos juegan: el que se suma empieza de cero, el que se va deja su lugar
  cuantos = n; if (!obra.def || !obra.def.escuela || obra.done) return;
  while (AL.length > n) { const a = AL.pop(); if (a.act >= 0 && a.L[a.act].fin) a.L[a.act].fin(); else if (a.act === 0) quitarAro(); }
  const nuevos = []; while (AL.length < n) { const a = alumno(AL.length); AL.push(a); nuevos.push(a); }
  for (const a of nuevos) empezar(a, true);
}
function empezar(a, callado) {
  const otro = AL.find((o) => o !== a), k = proxima(a.hechas, otro, a.hechas.size ? undefined : a.i ? 3 : 0);
  if (k < 0) { // nada libre: practica hasta que el otro termine la suya
    if (!a.espera) { a.espera = true; hooks.leccion && hooks.leccion(a.i); if (!callado) toastAll(listo(a) ? '¡Ya aprendiste todas! Practicá con la que quieras' : 'Practicá un ratito: la que te falta la usa el otro', a.i); }
    return;
  }
  a.act = k; a.espera = false; a.pausa = 0;
  for (const m of machines) if (!m.fixed && (!otro || (!m.player && !ocupada(m, a.i)))) otro ? casa(m) : sendHome(m);
  a.L[k].ini(); hooks.leccion && hooks.leccion(a.i);
  if (!callado) { audio.good(); toastAll(`Ahora: ${a.L[k].m.name}`, a.i); }
}
function aprender(dt) {
  if (obra.done) return;
  if (AL.every(listo)) return finish(); // por ejemplo, se fue el que faltaba
  for (const a of AL) {
    if (a.act < 0) { if (!listo(a)) empezar(a); continue; }
    const l = a.L[a.act];
    if (a.pausa > 0) { if ((a.pausa -= dt) > 0) continue; } // unos segundos para ver lo que se logró antes de cambiar de máquina
    else {
      l.tick && l.tick(dt);
      if (l.p() < 1) continue;
      if (a.hechas.size < TOTAL - 1 || AL.some((o) => o !== a && !listo(o))) { a.pausa = 3; audio.good(); const p = l.m.fixed ? l.m.hook : l.m.body.position; puff(p.x, p.y + 2, p.z, 30, CONFETI, { speed: 5, up: 2 }); toastAll('¡Muy bien! Objetivo cumplido', a.i); continue; }
    }
    l.fin && l.fin(); a.hechas.add(a.act); a.act = -1; a.pausa = 0;
    if (AL.every(listo)) { toastAll(AL.length > 1 ? '¡Ya saben usar todas las máquinas!' : '¡Ya sabés usar todas las máquinas!'); return finish(); }
    empezar(a);
  }
  obra.lec = AL[0].hechas.size; obra.pausa = AL[0].pausa;
}

const city = [];
const plot = (k) => ({ x: [0, -40, -24, -6, 9, 39][k], z: -43 }); // un lugar fijo para cada misión; el puente, con espacio para subir y bajar
function toCity(slots, techos, extra, k) {
  const o = plot(k), old = city.findIndex((c) => c.i === k);
  if (old >= 0) { const c = city.splice(old, 1)[0]; [...c.slots, ...c.techos, ...c.extra].forEach((s) => s.ent && removeEntity(s.ent)); }
  for (const s of [...slots, ...techos, ...extra]) { s.x += o.x; s.z += o.z; const e = s.ent; if (e) { e.tween = null; e.body.position.set(s.x, s.y, s.z); e.body.aabbNeedsUpdate = true; } }
  if (OBRAS[k].puente) { for (const s of extra) if (s.ent) s.ent.mesh.geometry = M.tramo(true).geometry; terrain.arroyo(o.x, o.z, TOPE); agua2.position.set(o.x, -0.45, o.z); agua2.visible = true; }
  city.push({ i: k, slots, techos, extra });
}
export function jugarObra(k) { // guarda el edificio terminado en la ciudad y empieza la misión k
  if (obra.done && obra.n > 0) { toCity(obra.slots, obra.techos, obra.extra, obra.n); Object.assign(obra, { slots: [], techos: [], extra: [] }); }
  startObra(k);
}
export function loadCity() {
  for (const k of progreso.hechas) {
    if (!k) continue; // el aprendizaje no deja edificio
    const def = OBRAS[k], sl = makeSlots(def), ex = makeExtra(def), te = makeTechos(def);
    sl.forEach((s, j) => { if (def.molde) return put(makePiso(s.lv, def.cols[s.lv]), s, true); const e = makeBlock(0, 50, 0); finishBlock(e, def.puente ? 'pilar' : def.cols[j % def.cols.length], j % 4 === 0 && s.lv === 0); put(e, s, true); });
    te.forEach((s) => put(makeTecho(s.p, 0, 50, 0), s, true));
    ex.forEach((s) => put(def.puente ? makeTramo(0, 50, 0) : makeAntena(0, 50, 0), s, true));
    toCity(sl, te, ex, k);
  }
}
function finish() {
  if (obra.done) return;
  obra.done = true; obra.party = 6; for (const s of obra.slots) if (s.ent && s.ent.kind === 'piso') s.ent.aguante = 6; // terminado, ya se puede romper como cualquiera audio.party();
  if (!progreso.hechas.includes(obra.n)) progreso.hechas.push(obra.n);
  progreso.max = Math.max(progreso.max, Math.min(ULTIMA, obra.n + 1)); guardar();
  obra.onDone && setTimeout(obra.onDone, 2500);
}
// Un bloque vacío volcado o de cabeza no se puede llenar, y mientras esté ahí el semi no trae otro: se avisa, y al levantarlo
// con una grúa se endereza. En el aprendizaje no se puede cambiar de máquina: ahí se endereza solo
function volcados(dt) {
  for (const e of ents) if (e.kind === 'bloque' && !e.filled && !e.slot && !e.montado) {
    const b = e.body; if (e.carrier || e.tween || b.quaternion.vmult(C.Vec3.UNIT_Y).y > 0.8 || b.velocity.length() > 0.8) { e.volcado = 0; continue; }
    const antes = e.volcado || 0; if ((e.volcado = antes + dt) < 2) continue;
    if (!obra.def.escuela) { if (antes < 2) { audio.bad(); toastAll('¡Un bloque quedó dado vuelta! Hay que enderezarlo con una grúa'); } continue; }
    e.volcado = 0; e.vueltas = (e.vueltas || 0) + 1;
    if (e.vueltas > 2) { e.vueltas = 0; correr(e); continue; } // ahí no hay caso: a un lugar libre
    const p = b.position, f = b.quaternion.vmult(C.Vec3.UNIT_X), p1 = new C.Vec3(p.x, p.y + 0.9, p.z);
    setStatic(e); e.tween = { t: 0, dur: 0.6, p0: p.clone(), p1, q0: b.quaternion.clone(), q1: new C.Quaternion().setFromEuler(0, Math.atan2(-f.z, f.x), 0), done: () => { setDynamic(e); audio.thud(6); puff(p1.x, p1.y - BH / 2, p1.z, 14, '#e6cfa8', { speed: 3, spread: 3 }); } };
  }
}
let slow = 0;
export function updateMissions(dt, carrying) {
  while (G.breakQueue.length) breakOff(...G.breakQueue.pop());
  viento(dt); puente(dt); volcados(dt);
  for (const e of ents) { if (e.correas && e.kind !== 'molde') e.correas.visible = !e.slot; if (e.bandera) e.bandera.visible = !e.carrier; }
  if (obra.def.escuela) aprender(dt);
  // Fantasmas verdes: dónde se puede apoyar lo que lleva la grúa
  const c = carrying.find((e) => targets(e).length), t = c ? targets(c) : [];
  ghosts.forEach((g, i) => { const s = t[i]; g.visible = !!s; if (s) { const no = estorbo(s, c); g.material = no ? rojoMat : ghostMat; g.children[0].material = no ? marcoRojo : marcoMat; const q = c.kind, z = q === 'techo' ? [s.w / B, 0.5, s.d / B] : q === 'molde' ? [7.5 / B, 2.7 / BH, 7.5 / B] : q === 'medio' ? [3.7 / B, 2.7 / BH, 7.5 / B] : q === 'puente' ? [M.TR.l / B, 0.22, M.TR.w / B] : q === 'antena' ? [0.4, 2.3, 0.4] : [1, 1, 1]; g.position.set(s.x, s.y + (q === 'antena' ? 1.4 : 0), s.z); g.scale.set(...z); } });
  rojoMat.opacity = ghostMat.opacity = 0.5 + 0.18 * Math.sin(performance.now() / 180);
  moverSemi(dt); moverMolde(dt);
  if (obra.party > 0) { obra.party -= dt; if (Math.random() < 0.25) { const h = obra.def.ny * BH; puff((Math.random() - 0.5) * 14, h + 5 + Math.random() * 6, (Math.random() - 0.5) * 14, 26, CONFETI, { speed: 7, up: 1, life: 1.6, g: 5, size: 0.28 }); audio.tone(300 + Math.random() * 500, 0.2, 'triangle', 0.1, 0, 90); } }
  if ((slow -= dt) > 0) return;
  slow = 0.5;
  if (!obra.despejado) {
    for (const e of obra.items) if (e.root && Math.abs(terrain.height(e.body.position.x, e.body.position.z) + 2.55 - e.body.position.y) > 0.6) uproot(e); // le sacaron la tierra de abajo
    if (!quedan().length) { obra.despejado = true; audio.good(); toastAll('¡Terreno despejado!'); }
  }
  if (!obra.demolido) {
    for (const e of ents.filter((q) => q.kind === 'escombro' && !q.carrier && Math.hypot(q.body.position.x - DUMP.x, q.body.position.z - DUMP.z) < DUMP.r)) { const p = e.body.position; puff(p.x, p.y, p.z, 14, '#a89f92', { speed: 3, size: 0.3 }); removeEntity(e); obra.esc++; amontonar(p.x, p.z, 0); }
    const sueltos = ents.filter((q) => q.kind === 'escombro').length, rub = (byId.excavadora.rub || 0) + (byId.volcador.rub || 0) + (byId.volcador.spillR || 0) + obra.perdido;
    if (!ents.some((q) => q.kind === 'viejo') && (obra.esc > obra.escTot - 0.1 || (!sueltos && rub < 0.1))) { obra.demolido = true; audio.good(); toastAll('¡Terreno limpio!'); }
  }
  if (!obra.siteReady && !obra.def.escuela) {
    obra.level = terrain.levelProgress(); obra.nivel0 ??= Math.min(0.8, obra.level); // cómo estaba al empezar: la barra arranca vacía
    if (obra.level > 0.87 && obra.despejado && obra.demolido) {
      const pu = obra.def.puente;
      obra.siteReady = true; terrain.finishSite(); if (pu) { terrain.makeBridge(TOPE); agua.visible = true; } else slab.visible = true; audio.party(); toastAll(pu ? '¡Llegó el agua! Ahora hay que hacer el puente' : '¡Terreno nivelado! Ya hay piso para construir');
      puff(0, 1, 0, 60, CONFETI, { speed: 7, up: 2, spread: 14, life: 1.3 });
      for (const e of ents) if (e.mass) e.body.wakeUp();
    }
  }
  const loose = sueltos(), need = faltan();
  // Cuando no queda ninguno vacío a mano se pasa a apilar; los que faltan los trae el semi
  const llenos = loose.filter((e) => e.filled).length;
  if (!llenos) obra.apilando = false; else if (llenos === loose.length && loose.length >= Math.min(VIAJE, need)) obra.apilando = true;
}
/* Lo que trae el semi */
const sueltos = () => ents.filter((e) => e.kind === 'bloque' && !e.slot && inReach(e));
// En el aprendizaje siempre tiene que haber uno a mano: el que ya se apiló no sirve para practicar con el cemento
conMolde({ obra, placed, put, toastAll: (t) => toastAll(t), dt: 0 });
const faltan = () => (obra.done || obra.def.molde ? 0 : obra.def.escuela ? 1 : obra.slots.length - placed());
const falta = () => { const d = obra.def; return d.escuela || obra.done || !wallsUp() ? null : d.puente ? (armado() ? null : 'puente') : !techado() ? 'techo' : d.antena && !armado() ? 'antena' : null; };
semi.pedido = () => {
  const n = Math.min(VIAJE, faltan() - sueltos().length); if (n > 0) return { kind: 'bloque', n, crear: makeBlock };
  if (obra.def.molde && !obra.done && !wallsUp()) return pedidoMolde(inReach);
  const k = falta(); if (!k) return null;
  if (k === 'techo') { // las piezas que no están ni puestas ni sueltas a mano
    const hay = ents.filter((e) => e.kind === 'techo' && !e.slot && inReach(e)).map((e) => e.k), L = obra.techos.filter((s) => { if (s.ent) return false; const i = hay.indexOf(s.k); if (i >= 0) hay.splice(i, 1); return i < 0; });
    return L.length ? { kind: L[0].d > B ? 'mitad' : 'techo', n: L.length, crear: (x, y, z, i) => makeTecho(L[i].p, x, y, z) } : null;
  }
  const m = obra.extra.filter((s) => !s.ent).length - ents.filter((e) => e.kind === k && !e.slot && inReach(e)).length;
  return m > 0 ? { kind: k, n: m, crear: k === 'puente' ? makeTramo : makeAntena } : null;
};
// ¿Queda algo por traer, ahora o más adelante? Lo muestra el semáforo del túnel
semi.abre = () => calle.visible && !semi.pedido();
semi.vuelve = () => !obra.done && !!(obra.def.escuela || semi.pedido() || (!wallsUp() && obra.techos.length + obra.extra.length) || (!techado() && obra.extra.length));
semi.avisar = (e) => (e.isMachine && e.player ? e.player.say('¡Dejá pasar al camión!') : toastAll(`¡Hay algo en el camino del camión! Sacá ${nombre(e)}`));
hooks.obraLista = () => obra.done; hooks.aCasa = casa;
// Lo que todavía estorba dentro de la obra
const quedan = () => obra.items.filter((e) => !e.gone && (e.carrier || terrain.inSite(e.body.position.x, e.body.position.z, 1.5)));
const pct = (v) => Math.max(0, Math.min(1, v));
// p: cuánto va, de 0 a 1. u: en cuántas partes se divide la barra, para lo que se cuenta por piezas
export function steps(i = 0) {
  const need = obra.slots.length, pl = placed(), full = pl + ents.filter((e) => e.kind === 'bloque' && e.filled && !e.slot && !e.lost && Math.abs(e.body.position.z + 43) > 9).length;
  const d = obra.def, T = d.tierra, r = obra.siteReady, k = obra.items.length, st = [];
  if (d.escuela) { const a = AL[i] || AL[0]; return a.L.map((l, k) => { const es = k === a.act && !obra.done; return { id: 'l' + k, t: l.t, ahora: es, p: obra.done || a.hechas.has(k) || (es && a.pausa > 0) ? 1 : es ? Math.min(0.99, l.p()) : 0, u: l.u }; }); }
  if (d.despejar) st.push({ id: 'despejar', t: 'Despejar el terreno', p: obra.despejado ? 1 : pct((k - quedan().length) / k) * 0.99, u: k });
  if (d.demoler) {
    const v = ents.filter((e) => e.kind === 'viejo').length;
    st.push({ id: 'demoler', t: 'Demoler el edificio viejo', p: 1 - v / 4, u: 4 }, { id: 'escombros', t: 'Llevar los escombros', p: obra.demolido ? 1 : Math.min(0.99, pct(obra.esc / obra.escTot)) });
  }
  st.push(
    { id: 'tierra', t: 'Sacar tierra en camión', p: r ? 1 : pct((obra.dirt + 0.05) / T) },
    { id: 'nivelar', t: 'Nivelar el terreno', p: r ? 1 : Math.min(0.99, pct((obra.level - (obra.nivel0 ?? 1)) / (0.87 - (obra.nivel0 ?? 0)))) },
    ...(d.molde ? pasosMolde() : [{ id: 'llenar', t: 'Llenar bloques con cemento', p: obra.done ? 1 : pct(full / need), u: need },
    { id: 'apilar', t: d.puente ? 'Colocar los pilares' : 'Apilar con la grúa', p: obra.done ? 1 : pct(pl / need), u: need, ...(obra.apilando && !obra.done && r ? { ahora: true } : {}) }]));
  const x = obra.extra.filter((s) => s.ent).length;
  if (d.roof) st.push({ id: 'techo', t: d.almenas ? 'Poner las torres' : 'Poner el techo', p: obra.done ? 1 : obra.techos.filter((s) => s.ent).length / obra.techos.length, u: obra.techos.length });
  if (d.antena) st.push({ id: 'antena', t: 'Colocar la antena', p: obra.done ? 1 : 0 });
  if (d.puente) st.push({ id: 'tramos', t: 'Apoyar los tramos', p: obra.done ? 1 : x / 3, u: 3 }, { id: 'asfalto', t: 'Asfaltar la calle', p: obra.done ? 1 : calle.asf }, { id: 'alisar', t: 'Alisar el asfalto', p: obra.done || calle.lista ? 1 : Math.min(0.99, calle.lis / 0.8) }, { id: 'cruce', t: 'Cruzar con el camión cargado', p: obra.done ? 1 : 0 });
  return st;
}
// Próxima ayuda: texto + lugar que señala la flecha
export function hint(cur) {
  // De a dos, cuando la máquina que hace falta la tiene el otro
  const delOtro = (m) => (obra.def.molde && cur[0] === byId.cemento && byId.cemento.tank < 3.5 ? { text: 'Mientras tanto, cargá cemento junto al silo', at: { ...MIX, y: 4 } } : { text: `Ahora le toca al otro, con ${nombre(m)}`, at: null });
  const at = (e, up = 4) => ({ x: e.body.position.x, y: e.body.position.y + up, z: e.body.position.z }), alGancho = (e) => { const p = attachPoint(e, new C.Vec3()); return { x: p.x, y: Math.max(p.y, e.body.position.y) + 1, z: p.z }; }, alSemi = () => ({ x: Math.min(53, semi.x), y: 6, z: -13 });
  const on = (m) => cur.includes(m), go = (m, then) => (on(m) ? then : m.player ? delOtro(m) : { text: `Subite a: ${m.name} (tecla ${m.num})`, at: m.fixed ? { x: m.body.position.x, y: 5, z: m.body.position.z } : at(m) });
  const { excavadora: ex, volcador: vo, topadora: to, cemento: ce, torre } = byId;
  if (obra.done) return { text: '¡Misión cumplida! Jugá libre o elegí otra', at: null };
  if (semi.traba) { const t = semi.traba; return t.player && cur.includes(t) ? { text: '¡Dejá pasar al camión!', at: alSemi() } : { text: `Sacá ${nombre(t)}: tapa el camino del camión`, at: at(t) }; }
  const tapa = on(torre) || (cur.some((m) => m.crane && m.cargo)) || !obra.def.escuela && obra.siteReady && (obra.apilando || steps().find((s) => s.id === 'llenar').p >= 1) ? estorboHint() : null;
  if (tapa) return { text: `Sacá ${nombre(tapa)}: está donde va la próxima pieza`, at: at(tapa) };
  if (obra.def.escuela) {
    const a = AL[(cur[0] && cur[0].player ? cur[0].player.i : 0)] || AL[0], ult = a.hechas.size === TOTAL - 1;
    if (a.act < 0) return { text: listo(a) ? '¡Ya aprendiste todas! Practicá con la que quieras hasta que termine el otro' : 'Practicá con esta. Enseguida seguís con otra', at: null };
    if (a.pausa > 0) { const q = AL.length === 1 && a.L[proxima(new Set([...a.hechas, a.act]))]; return { text: q ? `¡Objetivo cumplido! Ahora viene: ${q.m.name}` : ult ? '¡Objetivo cumplido! Era la última' : '¡Objetivo cumplido! Ahora viene otra máquina', at: null }; }
    return a.L[a.act].h();
  }
  const S = Object.fromEntries(steps().map((s) => [s.id, s.p])), { grua } = byId, crane = cur.find((m) => m.crane), g = crane || grua;
  if (!obra.despejado) { const q = quedan(), e = q.find((o) => !o.carrier) || q[0]; return go(g, g.cargo && obra.items.includes(g.cargo) ? { text: 'Llevalo afuera de la obra y hacé clic para soltar', at: { ...DUMP, y: 4 } } : { text: e && e.tipo === 'arbol' ? 'Hacé clic en el árbol para arrancarlo' : 'Hacé clic en el auto viejo para agarrarlo', at: e ? at(e) : null }); }
  if (S.demoler < 1) { const b = ents.find((e) => e.smash), t = crane || torre; return go(t, t.cargo && t.cargo.smash ? { text: 'Balanceá la bola contra el edificio viejo', at: { x: 3.8, y: 8, z: 0 } } : { text: 'Hacé clic en la bola negra para agarrarla', at: b ? at(b, 3) : null }); }
  if (!obra.demolido) {
    const e = ents.find((q) => q.kind === 'escombro' && !q.carrier);
    if (vo.rub > 0.05 && (!e || vo.load >= TRUCK_CAP - 0.6)) return go(vo, Math.hypot(vo.body.position.x - DUMP.x, vo.body.position.z - DUMP.z) < 9 ? { text: 'Mantené el clic para volcar los escombros', at: at(vo, 5) } : { text: 'Llevá los escombros al cartel marrón', at: { ...DUMP, y: 4 } });
    if (e && ex.bucketLoad < 0.1 && Math.hypot(ex.body.position.x - e.body.position.x, ex.body.position.z - e.body.position.z) > 9.5) return go(ex, { text: 'Acercate a los escombros', at: at(e, 3) });
    if (ex.bucketLoad > 0.1 && Math.hypot(vo.body.position.x - ex.body.position.x, vo.body.position.z - ex.body.position.z) > 11) return go(vo, { text: 'Acercá el camión a la excavadora', at: at(ex) });
    return go(ex, ex.bucketLoad > 0.1 ? { text: 'Hacé clic sobre el camión para soltarlos', at: at(vo) } : { text: 'Mantené el clic en un escombro para levantarlo', at: e ? at(e, 3) : null });
  }
  if (S.tierra < 1) {
    const mp = { x: -3.6, y: 5.5, z: 3.4 };
    if (vo.load >= Math.min(TRUCK_CAP - 0.1, obra.def.tierra - obra.dirt)) return go(vo, Math.hypot(vo.body.position.x - DUMP.x, vo.body.position.z - DUMP.z) < 9 ? { text: 'Mantené el clic para volcar la tierra', at: at(vo, 5) } : { text: 'Llevá la tierra al cartel marrón', at: { ...DUMP, y: 4 } });
    if (vo.load > 0 && vo.bed > 0.3) return go(vo, { text: 'Seguí volcando la tierra', at: at(vo, 5) });
    if (Math.hypot(vo.body.position.x - ex.body.position.x, vo.body.position.z - ex.body.position.z) > 11) return go(vo, { text: 'Acercá el camión a la excavadora', at: at(ex) });
    return go(ex, ex.bucketLoad > 0.1 ? { text: 'Hacé clic sobre el camión para soltar la tierra', at: at(vo) } : { text: 'Mantené el clic en la montaña para cavar', at: mp });
  }
  if (!obra.siteReady) return go(to, to.blade ? { text: 'Empujá la tierra naranja hasta las partes azules', at: { x: 0, y: 5, z: 0 } } : { text: 'Hacé clic para bajar la pala', at: at(to) });
  if (rafaga > 0.55 && torre.cargo && on(torre)) return { text: '¡Ráfaga de viento! Esperá a que se calme para soltar', at: null };
  if (obra.def.molde && (S.apilar < 1 || puesto() || molde().carrier)) { const a = ayudaMolde({ on, go, at, alGancho, alSemi, crane, torre, ce, MIX }); if (a) return a; }
  if (S.apilar >= 1) {
    if (S.tramos >= 1 && S.alisar < 1) return ayuda(go, on, at);
    if (S.tramos >= 1) return go(vo, vo.load >= 3.9 ? { text: 'Cruzá el puente con el camión cargado', at: { x: vo.body.position.x < 0 ? 9 : -9, y: 5, z: 0 } } : { text: 'Cargá el camión en la planta de asfalto', at: { ...PLANTA, y: 10 } });
    const k = S.tramos < 1 ? 'puente' : S.techo < 1 ? 'techo' : 'antena', c = torre.cargo && torre.cargo.kind === k ? torre.cargo : null, r = c || ents.find((e) => e.kind === k && !e.slot && !e.viaja && (e.listo || !e.montado));
    const nm = (r && r.nom) || { puente: 'el tramo', techo: 'el techo', antena: 'la antena' }[k], todo = k === 'techo' ? (obra.def.almenas ? 'las torres' : 'el techo') : k === 'puente' ? 'los tramos' : nm, s = c && targets(c)[0];
    if (!r) return { text: `Ya viene el camión con ${todo}`, at: alSemi() };
    return go(torre, c ? { text: `Soltá ${nm} en el lugar verde`, at: { x: s ? s.x : 0, y: obra.def.ny * BH + 6, z: s ? s.z : 0 } } : { text: `Hacé clic en ${nm} para agarrar${nm.startsWith('la ') ? 'la' : 'lo'}`, at: alGancho(r) });
  }
  const vacios = ents.filter((e) => e.kind === 'bloque' && !e.filled && !e.slot && !e.viaja), dv = vacios.find((e) => e.volcado >= 2), em = vacios.find((e) => !(e.volcado >= 2));
  if (crane && crane.cargo && vacios.includes(crane.cargo)) return { text: 'Cuando esté derecho, apoyalo despacio en el piso', at: null };
  if (dv && crane && !crane.cargo) return { text: 'Este bloque está dado vuelta: agarralo y levantalo para enderezarlo', at: at(dv, 3) };
  const ready = ents.find((e) => e.kind === 'bloque' && e.filled && !e.slot && !e.carrier && Math.hypot(e.body.position.x, e.body.position.z + 17) < 31);
  if (torre.cargo && torre.cargo.filled) return { text: 'Llevalo al lugar verde y hacé clic para soltar', at: { x: 0, y: 12, z: 0 } };
  if (ready && (on(torre) || S.llenar >= 1 || obra.apilando)) return go(torre, { text: 'Hacé clic en un bloque lleno', at: at(ready, 3) });
  if (dv && !em && !crane) return { text: `Hay un bloque dado vuelta: enderezalo con una grúa (tecla ${(grua.player ? torre : grua).num})`, at: at(dv, 3) };
  if (ce.tank < 0.3) return go(ce, { text: 'Cargá cemento junto al silo', at: { ...MIX, y: 4 } });
  if (!em) return { text: 'Esperá: ya viene el camión con más bloques', at: alSemi() };
  return go(ce, { text: 'Estacioná cerca y mantené clic en un bloque vacío', at: at(em, 3) });
}

/* ---------- Escenario ---------- */
export function buildScenery() {
  armarCarril();
  const silo = M.silo(); silo.position.set(28, 0, 12); scene.add(silo);
  addEntity({ kind: 'silo', mass: 0, mesh: silo, pos: [28, 0, 12], shapes: [boxShape(2, 5.5, 2, [0, 5.5, 0])], contacts: [] });
  terrain.lockArea(28, 12, 3, 3); terrain.lockArea(0, -17, 2.6, 2.6);
  const f = M.fence(SITE + 0.7); scene.add(f);
  const ring = (x, z, r, c) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.18, 6, 40), new THREE.MeshBasicMaterial({ color: c })); m.rotation.x = Math.PI / 2; m.position.set(x, 0.08, z); scene.add(m); };
  ring(MIX.x, MIX.z, MIX.r, '#ffffff'); ring(DUMP.x, DUMP.z, DUMP.r, '#8f5f38');
  hooks.prop = (k, x, z, yaw) => (k === 'arbol' ? arbol(x, z) : add(k, x, z, { ...cube(0.95, 0.75, 1.8), mass: 1100, yaw }));
  const add = (k, x, z, o) => addEntity({ kind: 'cosa', tipo: k, mesh: M.props[k](), pos: [x, terrain.height(x, z) + o.y, z], attachY: o.top ?? o.y, ...o });
  { const g = new THREE.Group(), s = M.sign('#8f5f38'), x = DUMP.x - 7.5; s.position.y = -2.4; g.add(s);
    plant(addEntity({ kind: 'cosa', tipo: 'cartel', mesh: g, mass: 120, y: 2.4, pos: [x, terrain.height(x, DUMP.z) + 2.4, DUMP.z], yaw: Math.PI / 2, attachY: 1.9, shapes: [boxShape(0.12, 1.2, 0.12, [0, -1.2, 0]), boxShape(1.3, 0.75, 0.12, [0, 1.2, 0])], contacts: [...boxCorners(0.12, 2.4, 0.12), ...boxCorners(1.3, 0.75, 0.12, 1.2)] }), 4); }
  const cube = (hx, hy, hz) => ({ y: hy, shapes: [boxShape(hx, hy, hz)], contacts: boxCorners(hx, hy, hz) });
  const sph = (r) => ({ y: r, shapes: [{ shape: new C.Sphere(r) }], contacts: [{ p: new C.Vec3(), r }] });
  add('bola', -13, -12, { ...sph(1.25), mass: 2500, smash: 4, top: 1.5, angDamp: 0.4 });
  add('playa', -22, -14, { ...sph(2), mass: 20, angDamp: 0.3, linDamp: 0.25 });
  add('auto', -46, 6, { ...cube(0.95, 0.75, 1.8), mass: 1100, yaw: 0.6 }); add('auto', 37, 26, { ...cube(0.95, 0.75, 1.8), mass: 1100, yaw: 2 });
  [[-9, 31], [-6.5, 32], [36, -4]].forEach(([x, z]) => add('bano', x, z, { ...cube(0.8, 1.38, 0.8), mass: 190, yaw: Math.PI }));
  for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) add('pino', -20 + r * 1.5, -24 + (i - r / 2) * 1.6, { ...cube(0.42, 1.35, 0.42), mass: 25 });
  for (let i = 0; i < 6; i++) add('barril', 39 + (i % 3) * 1.4, 33 + (i > 2 ? 1.4 : 0), { ...cube(0.48, 0.7, 0.48), mass: 45 });
  for (let i = 0; i < 3; i++) add('tubo', 4 + i * 2, 27, { ...cube(0.52, 0.55, 2), mass: 900 });
  [[-9.5, 14], [-7, 17], [9.5, 11], [24, 1], [32, 1], [-22, 4], [-22, 16]].forEach(([x, z]) => add('cono', x, z, { ...cube(0.38, 0.5, 0.38), mass: 8 }));
  const T = [[-48, 0], [-47, 14], [-45, 28], [-38, 38], [-20, 42], [-6, 40], [10, 43], [22, 45], [40, 44], [48, 30], [47, 14], [46, 0], [47, -22], [44, -30], [-49, -14], [-49, -36], [0, 34], [-30, 30], [50, -49]];
  T.forEach(([x, z]) => { terrain.lockArea(x, z, 1, 1); plant(arbol(x, z), 17, true); });
  function arbol(x, z) { return add('arbol', x, z, { y: 2.55, shapes: [boxShape(0.35, 1.2, 0.35, [0, -1.35, 0]), { shape: new C.Sphere(1.3), at: [0, 0.4, 0] }], contacts: [...boxCorners(0.6, 0.1, 0.6, -2.45), { p: new C.Vec3(0, 0.6, 0), r: 1.4 }], mass: 800, top: 1.5 }); }
}
