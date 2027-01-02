// El camión semi que trae los bloques: sale marcha atrás del túnel por su carril hundido, espera a que lo vacíen y se va a buscar más.
// No lo maneja nadie. Si algo tapa el camino, frena, toca bocina y avisa.
import * as THREE from 'three';
import * as M from './models.js';
import * as Q from './maquinas.js';
import { C, scene, world, terrain, ents, puff, setStatic, setDynamic, removeEntity } from './world.js';
import { machines, hooks } from './machines.js';
import { nombre } from './danio.js';
import { audio } from './audio.js';

const { box, b0, cyl, ball, part, paint, B, BH, DARK, HAZ, stripes, wheels } = M;
const PISO = 0.55, C1 = '#8a5bd6', C2 = '#6b42b0', luces = [];
const HON = 0.6, TZ = -13, TX = 54.5, FIN = 34.4, LEJOS = 80; // hondo del carril, z del carril, x de la boca del túnel, x del camión estacionado y escondido
const COLA = -23.4, TROMPA = 3.8, X0 = 9.6, BORDE = 4.3; // largo del camión; dónde empieza el guardarraíl y a cuánto del medio está
const LUG = [-6.2, -10.1, -14.0, -17.9]; // centro de cada bloque sobre el piso
export const CARRIL = { x: 22, z: TZ };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), to = (v, t, d) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));

/* ---------- Modelos ---------- */
// Adelante = +Z. Origen: el mismo del camión
function modelo() {
  const root = new THREE.Group(), w = wheels(root, 0.72, 0.6, Q.TW);
  part([...Q.truck(root, C1, 0.72, true, true), cyl(0.62, 0.62, 0.12, DARK, [0, 1.22, -1.75], undefined, 20)], root);
  const g = new THREE.Group(); root.add(g);
  const l = [b0(2.5, 0.24, 4.5, C2, [0, 1.42, -1.75]), b0(2.5, 1.0, 0.3, C2, [0, 1.05, -4.0]), b0(2.5, 0.12, 0.1, HAZ, [0, 1.42, 0.52]),
    b0(3.3, 0.22, 15.8, C1, [0, PISO - 0.11, -12.0]), b0(1.1, 0.14, 15.6, DARK, [0, 0.27, -12.0]), b0(2.9, 0.2, 3.4, C2, [0, 1.1, -21.5]), b0(2.9, 0.7, 0.2, C2, [0, 0.8, -19.9]), b0(1.0, 0.3, 3.2, DARK, [0, 0.86, -21.5])];
  for (let i = 0; i < 16; i++) l.push(b0(3.1, 0.05, 0.5, i % 2 ? '#b98552' : '#a97443', [0, PISO + 0.02, -4.6 - i * 0.985]));
  for (const s of [-1, 1]) { l.push(b0(0.1, 0.16, 15.8, HAZ, [s * 1.68, PISO - 0.1, -12.0]));
    for (let i = 0; i < 8; i++) l.push(b0(0.06, 0.1, 0.26, '#ff8a1f', [s * 1.75, PISO - 0.1, -5 - i * 2]));
    l.push(b0(0.6, 0.06, 3.5, DARK, [s * 1.3, 1.02, -21.5]), b0(0.3, 0.18, 0.08, '#e8453c', [s * 1.05, 1.1, -23.24])); }
  l.push(...stripes(2.8, 0.78, -23.2, 10), b0(1.9, 0.5, 0.06, HAZ, [0, 1.5, -23.2]), b0(0.1, 0.4, 0.06, DARK, [-0.7, 1.35, -23.15]), b0(0.1, 0.4, 0.06, DARK, [0.7, 1.35, -23.15]));
  for (const k of [-2, -1, 0, 1, 2]) l.push(b0(0.16, 0.5, 0.02, DARK, [k * 0.36, 1.5, -23.24], [0, 0, 0.5]));
  part(l, g); const w2 = wheels(g, 0.44, 0.5, [-20.6, -21.6, -22.6].flatMap((z) => [[1.25, z], [-1.25, z]]));
  return { root, ruedas: [...w.map((o) => [o, 0.72]), ...w2.map((o) => [o, 0.44])] };
}
function tunel() { // boca hacia +Z, piso en y = 0
  const g = new THREE.Group(), s = new THREE.Shape(), h = new THREE.Path(), R = 2.9, A = 4.5; // entra justo la torre del castillo
  s.moveTo(-7, 0); s.lineTo(-7, 6.2); s.quadraticCurveTo(-4.6, 9.6, 0, 9.6); s.quadraticCurveTo(4.6, 9.6, 7, 6.2); s.lineTo(7, 0);
  h.moveTo(R, 0); h.lineTo(R, A); h.absarc(0, A, R, 0, Math.PI, false); h.lineTo(-R, 0); s.holes.push(h); // al revés que el contorno: si no, no se dibuja la pared de adentro y se ve el pasto
  const l = [paint(new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false, curveSegments: 20 }), '#b7aea2', [0, 0, -1.2])];
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI, c = i % 2 ? '#8f877c' : '#a39a8e'; l.push(box(0.75, 0.72, 0.5, i === 6 ? HAZ : c, [Math.cos(a) * (R + 0.35), A + Math.sin(a) * (R + 0.35), 0.1], [0, 0, a], 0.07)); }
  for (const q of [-1, 1]) for (let i = 0; i < 6; i++) l.push(box(0.8, 0.68, 0.5, i % 2 ? '#a39a8e' : '#8f877c', [q * (R + 0.35), 0.34 + i * 0.7, 0.1], undefined, 0.07));
  for (const [x, y] of [[-5.4, 1], [-4.9, 3.2], [5.3, 1.6], [5.0, 3.9], [-3.6, 8], [3.7, 7.9], [-5.9, 2.3], [5.9, 2.9]]) l.push(box(1.1, 0.5, 0.12, '#a89f93', [x, y, 0.02], undefined, 0));
  l.push(b0(2 * R, 0.04, 14, '#6d6a66', [0, 0.02, -7]));
  g.add(part(l));
  const neg = new THREE.MeshBasicMaterial({ color: '#17151c', side: THREE.DoubleSide }), tubo = new THREE.Shape(); tubo.moveTo(-R, 0); tubo.lineTo(-R, A); tubo.absarc(0, A, R, Math.PI, 0, true); tubo.lineTo(R, 0);
  const f = new THREE.Mesh(new THREE.ShapeGeometry(tubo, 20), neg); f.position.z = -1.1; g.add(f);
  const loma = new THREE.Mesh(new THREE.SphereGeometry(1, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhongMaterial({ color: '#74c455', shininess: 5 })); loma.scale.set(13, 10.2, 8); loma.position.set(0, -0.1, -9.7); loma.receiveShadow = loma.castShadow = true; g.add(loma);
  g.add(part([cyl(0.13, 0.13, 3.6, DARK, [4.6, 1.8, 2.2]), box(0.8, 1.7, 0.5, DARK, [4.6, 4.2, 2.2], undefined, 0.1), ]));
  const luz = (y) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 10), new THREE.MeshBasicMaterial()); m.position.set(4.6, y, 2.42); g.add(m); return m.material; };
  luces.push(luz(4.6), luz(3.85));
  return g;
}
// Guardarraíl: dos chapas grises sobre postes, con reflectores. Es bajo: la canaleta y las grúas pasan por arriba
function baranda(largo) { // a lo largo de X, desde 0
  const l = [], n = Math.round(largo / 2.6);
  for (let i = 0; i <= n; i++) { const x = (i / n) * largo; l.push(b0(0.16, 1.05, 0.2, '#6f7a84', [x, 0.5, 0]), b0(0.2, 0.12, 0.08, i % 2 ? '#ff5a3c' : HAZ, [x, 0.94, 0.16]), b0(0.2, 0.12, 0.08, i % 2 ? '#ff5a3c' : HAZ, [x, 0.94, -0.16])); }
  for (const y of [0.58, 0.78]) l.push(box(largo + 0.2, 0.15, 0.24, '#d3dae0', [largo / 2, y, 0], undefined, 0.05));
  l.push(b0(largo + 0.1, 0.08, 0.14, '#9aa5ae', [largo / 2, 0.68, 0]));
  return part(l);
}

/* ---------- Carril ---------- */
const barandas = [], chapas = []; let bajas = 0, antes = 0; // 0: levantadas, 1: escondidas en el piso
export function armarCarril() {
  terrain.carril(X0 - 0.6, TZ, HON);
  const t = tunel(); t.position.set(TX, -HON, TZ); t.rotation.y = -Math.PI / 2; scene.add(t);
  const l = []; for (let x = 12; x < TX - 1; x += 3) for (const q of [-1, 1]) l.push(b0(1.4, 0.03, 0.14, '#ffffff', [x, -HON + 0.03, TZ + q * 2.05])); scene.add(part(l));
  const fija = (x, y, z, hx, hy, hz) => { const b = new C.Body({ type: C.Body.STATIC, mass: 0 }); b.addShape(new C.Box(new C.Vec3(hx, hy, hz))); b.position.set(x, y, z); world.addBody(b); return b; };
  const L = TX - X0;
  for (const q of [-1, 1]) { const m = baranda(L); m.position.set(X0, 0, TZ + q * BORDE); scene.add(m); chapas.push(m); barandas.push(fija(X0 + L / 2, 0.45, TZ + q * BORDE, L / 2 + 0.1, 0.65, 0.16)); }
  { const m = baranda(2 * BORDE); m.position.set(X0, 0, TZ + BORDE); m.rotation.y = Math.PI / 2; scene.add(m); chapas.push(m); barandas.push(fija(X0, 0.45, TZ, 0.16, 0.65, BORDE)); }
  fija(TX + 0.6, 3.5, TZ, 0.6, 4.5, 7); luz(false);
}
function luz(verde) { semi.verde = verde; luces[0].color.set(verde ? '#5a2320' : '#ff4438'); luces[1].color.set(verde ? '#3dff7a' : '#2c5a3a'); }

/* ---------- El camión ---------- */
const mdl = modelo(), corte = new THREE.Plane(new THREE.Vector3(-1, 0, 0), TX + 1.3); // adentro del túnel no se ve
{ const nuevos = new Map(); mdl.root.traverse((o) => { if (!o.isMesh) return; if (!nuevos.has(o.material)) { const m = o.material.clone(); m.clippingPlanes = [corte]; m.clipShadows = true; nuevos.set(o.material, m); } o.material = nuevos.get(o.material); }); }
mdl.root.rotation.y = Math.PI / 2; scene.add(mdl.root);
const cuerpo = new C.Body({ type: C.Body.KINEMATIC, mass: 0 }); cuerpo.allowSleep = false;
for (const [hx, hy, hz, y, z] of [[1.65, 0.22, 7.95, 0.33, -12], [1.25, 0.62, 2.4, 0.9, -1.9], [1.4, 1.42, 1.35, 1.7, 1.85], [1.3, 0.65, 0.35, 1.0, 3.5], [1.45, 0.55, 1.8, 0.65, -21.5]]) cuerpo.addShape(new C.Box(new C.Vec3(hx, hy, hz)), new C.Vec3(0, y, z));
cuerpo.quaternion.setFromEuler(0, Math.PI / 2, 0); world.addBody(cuerpo);
export const semi = { fase: 'afuera', x: LEJOS, v: 0, espera: 1.5, carga: [], traba: null, trabaT: 0, mira: 0, pedido: () => null, vuelve: () => false, abre: () => false, avisar: () => {} };
const q0 = new C.Quaternion(), qT = new C.Quaternion().setFromEuler(0, Math.PI / 2, 0), qA = new C.Quaternion().setFromEuler(0, 0, -Math.PI / 2);
// Cómo va cada cosa: [z, alto del centro, giro]. `arriba`: primero hay que sacar esa
const FORMAS = {
  bloque: LUG.map((z) => [z, PISO + 0.06 + BH / 2, q0]),
  puente: [[-8.0, PISO + 0.33, qT], [-14.9, PISO + 0.33, qT, 2], [-14.9, PISO + 1.75, qT]], // el tercero, apoyado en las barandas del de abajo
  techo: LUG.map((z) => [z, PISO + 0.66, q0]),
  mitad: [[-8.1, PISO + 0.66, qT], [-15.4, PISO + 0.66, qT]],
  medio: [[-8, PISO + 1.41, qT], [-15.7, PISO + 1.41, qT]], // las mitades del molde
  antena: [[-12.5, PISO + 0.95, qA]],
};
const lugar = (c, p) => p.set(semi.x + c.f[0], c.f[1] - HON, TZ + (c.e.dz || 0));
function acomodar() {
  mdl.root.position.set(semi.x, -HON, TZ); mdl.root.visible = semi.fase !== 'afuera';
  cuerpo.position.set(semi.x, -HON, TZ); cuerpo.aabbNeedsUpdate = true;
  for (const c of semi.carga) if (!c.e.tween) { lugar(c, c.e.body.position); c.e.body.quaternion.copy(c.f[2]); c.e.body.aabbNeedsUpdate = true; c.e.mesh.visible = c.e.body.position.x < TX + 6; }
}
function subir(e, f) { setStatic(e); e.montado = semi; e.viaja = true; e.listo = false; semi.carga.push({ e, f }); }
const habilitar = () => semi.carga.forEach((c) => { c.e.viaja = false; c.e.listo = c.f[3] === undefined || !semi.carga.some((o) => o.f === FORMAS.puente[c.f[3]]); });
export function reiniciarSemi() { // la carga la saca startObra
  Object.assign(semi, { fase: 'afuera', x: LEJOS, v: 0, espera: 1.5, carga: [], traba: null, trabaT: 0 }); cuerpo.velocity.setZero(); acomodar(); luces.length && luz(false);
}
hooks.grabbed = (e) => { if (e.montado !== semi) return; semi.carga = semi.carga.filter((c) => c.e !== e); e.montado = null; e.listo = false; setDynamic(e); habilitar(); };
// Un bloque que se suelta sobre un lugar libre del camión queda bien apoyado
export function volverAlSemi(e) {
  if (semi.fase !== 'listo' || e.kind !== 'bloque') return false;
  const p = e.body.position, f = FORMAS.bloque.find((g) => Math.hypot(semi.x + g[0] - p.x, TZ - p.z) < 1.8 && !semi.carga.some((c) => c.f === g || c.e.kind !== 'bloque'));
  if (!f) return false;
  subir(e, f); habilitar(); const p1 = lugar(semi.carga.at(-1), new C.Vec3());
  e.tween = { t: 0, dur: 0.5, p0: p.clone(), p1, q0: e.body.quaternion.clone(), q1: f[2].clone(), done: () => audio.thud(6) };
  return true;
}
// Lo primero que tapa el camino entre x0 y x1
function tapa(x0, x1) {
  for (const e of ents) {
    if (e.montado === semi || e.fixed || e.noBounce || e.kind === 'pedazo' || e.mass < 150 || e.body.type !== C.Body.DYNAMIC) continue;
    const b = e.body; if (b.aabbNeedsUpdate) b.updateAABB();
    const l = b.aabb.lowerBound, u = b.aabb.upperBound;
    if (u.x > x0 && l.x < x1 && u.z > TZ - 1.9 && l.z < TZ + 1.9 && l.y < 3) return e;
  }
  return null;
}
export function correr(e) { // nadie lo saca: lo corremos nosotros, para que la obra no quede trabada
  if (e.isMachine) return e.player ? null : hooks.aCasa(e);
  if (e.carrier) return;
  const p = e.body.position; puff(p.x, p.y, p.z, 20, '#ffffff', { spread: 2 });
  const x = [20, 26, 32, 14, 38, 44].find((q) => !ents.some((o) => o !== e && o.mass && Math.hypot(o.body.position.x - q, o.body.position.z + 5) < 5)) ?? 44;
  p.set(x, terrain.height(x, -5) + 1.6, -5); e.body.quaternion.set(0, 0, 0, 1); e.body.velocity.setZero(); e.body.angularVelocity.setZero(); e.body.aabbNeedsUpdate = true; e.body.wakeUp(); puff(x, 1.6, -5, 20, '#ffffff', { spread: 2 });
}
let pip = 0;
// Cuando el camión ya no tiene que volver y hace falta lugar (al asfaltar el puente), las barandas bajan y se puede usar su calle para maniobrar
function moverBarandas(dt) {
  const libre = semi.fase === 'afuera' && semi.abre(), abrir = libre && (bajas > 0 || (antes += dt) > 3.5); if (!libre) antes = 0; // primero se lee el aviso de que el puente está armado
  if (abrir ? bajas === 1 : bajas === 0) return;
  // No suben con algo encima
  if (!abrir && ents.some((e) => { if (!e.mass || e.fixed || e.montado === semi) return false; const p = e.body.position, r = e.body.boundingRadius; return p.y < 3 && p.x > X0 - r && Math.abs(p.z - TZ) < BORDE + r && Math.abs(p.z - TZ) > BORDE - r; })) return;
  if (abrir && !bajas) { audio.clank(); hooks.avisar('Ya no viene el camión: podés usar su calle para dar la vuelta'); }
  bajas = to(bajas, abrir ? 1 : 0, dt); for (const m of chapas) { m.position.y = -1.25 * bajas; m.visible = bajas < 1; }
  for (const b of barandas) { b.position.y = 0.45 - 1.25 * bajas - (bajas === 1 ? 3 : 0); b.aabbNeedsUpdate = true; }
}
export function moverSemi(dt) {
  moverBarandas(dt);
  const s = semi;
  s.carga = s.carga.filter((c) => !c.e.gone && c.e.montado === s);
  // Una máquina que cayó adentro del carril puede salir: para ella el guardarraíl no cuenta
  let salen = 0; for (const m of machines) if (!m.fixed) { const p = m.body.position; if (p.x > X0 && p.x < TX + 3 && Math.abs(p.z - TZ) < (m.enCarril ? BORDE + 3 : BORDE - 0.8)) { m.enCarril = true; salen |= m.body.collisionFilterGroup; } else m.enCarril = false; }
  for (const b of barandas) b.collisionFilterMask = ~salen;
  if (s.fase === 'afuera') {
    if ((s.mira -= dt) <= 0) { s.mira = 0.3; const v = s.vuelve(); if (v !== s.verde) luz(v); } // verde: va a volver con algo; rojo: ya trajo todo
    if ((s.espera -= dt) > 0) return;
    const q = s.pedido(); if (!q) { s.espera = 0.5; return; }
    FORMAS[q.kind].slice(0, q.n).forEach((f, i) => { const e = q.crear(s.x + f[0], 3, TZ, i); subir(e, f); e.mesh.visible = false; });
    s.fase = 'entra'; s.v = 0; luz(true); acomodar();
  }
  if (s.fase === 'listo') {
    cuerpo.velocity.setZero();
    if (s.carga.length && !hooks.obraLista()) { s.espera = 1.2; return; }
    if ((s.espera -= dt) > 0) return;
    s.fase = 'sale'; s.trabaT = 0; luz(true); s.carga.forEach((c) => { c.e.viaja = true; c.e.listo = false; });
  }
  const entra = s.fase === 'entra', fin = entra ? FIN : LEJOS, falta = Math.abs(fin - s.x);
  const t = entra ? tapa(Math.max(s.x + COLA - 4, FIN + COLA - 0.4), s.x + COLA + 1) : tapa(s.x + COLA, s.x + TROMPA + (s.x > TX - 8 ? 0 : 4));
  if (t) {
    s.v = to(s.v, 0, 16 * dt); const antes = s.trabaT; s.trabaT += dt;
    if (s.trabaT > (entra ? 0.3 : 3)) { s.traba = t; if (Math.floor(antes / 6) !== Math.floor(s.trabaT / 6) || antes <= (entra ? 0.3 : 3)) { audio.horn(); s.avisar(t); } }
    if (s.trabaT > 25 && !t.carrier) { correr(t); s.trabaT = 0; }
  } else {
    s.traba = null; s.trabaT = 0;
    s.v = to(s.v, Math.min(entra ? 7.5 : 11, 0.7 + falta * (entra ? 0.9 : 9)), (entra ? 5 : 4) * dt);
  }
  const d = Math.min(falta, s.v * dt) * (entra ? -1 : 1); s.x += d;
  cuerpo.velocity.set(dt > 0 ? d / dt : 0, 0, 0);
  for (const [w, r] of mdl.ruedas) w.rotation.x += d / r;
  if (entra && s.v > 0.3 && s.x < 78 && (pip -= dt) <= 0) { pip = 0.75; audio.beep(); }
  acomodar();
  if (Math.abs(fin - s.x) > 0.02) return;
  s.v = 0; cuerpo.velocity.setZero(); luz(!entra && s.vuelve());
  if (entra) { s.fase = 'listo'; s.espera = 1.2; habilitar(); audio.hiss(0.6, 2200, 0.2); }
  else { s.carga.forEach((c) => removeEntity(c.e)); s.carga = []; s.fase = 'afuera'; s.espera = 2.5; acomodar(); }
}
