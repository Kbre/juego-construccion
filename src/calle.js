// La calle del puente: ripio, asfalto recién puesto y asfalto alisado. Solo existe en la misión del puente.
import * as THREE from 'three';
import { C, terrain, ents, scene, addEntity, removeEntity, boxShape, puff } from './world.js';
import { machines, byId, hooks, heading, PLANTA, TOLVA } from './machines.js';
import { planta } from './maquinas.js';
import { audio } from './audio.js';

const LX = 16, PASO = 0.5, NX = (2 * LX) / PASO, ZS = [-1.9, -1.4, -0.95, -0.5, -0.1, 0.1, 0.5, 0.95, 1.4, 1.9], NZ = ZS.length - 1, TOT = NX * NZ;
const GASTO = 7.3 / TOT; // toda la calle lleva 7,3 de asfalto: un camión lleno alcanza justo
const POR_M2 = 7.3 / (2 * LX * 3.8); // lo mismo, por metro cuadrado: fuera de la calle gasta igual
const st = new Uint8Array(TOT); // 0 ripio, 1 asfalto, 2 alisado
export const calle = { lista: false, asf: 0, lis: 0, visible: false };
const geo = new THREE.BufferGeometry(), pos = new Float32Array(TOT * 18), col = new Float32Array(TOT * 18), alto = new Float32Array(NX + 1), c = new THREE.Color();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
const malla = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })); malla.receiveShadow = true; malla.frustumCulled = false; malla.visible = false; scene.add(malla);
const xDe = (i) => -LX + i * PASO, ruido = (k) => ((k * 7919) % 13) / 13;
function pintar(i, j) {
  const k = i * NZ + j, s = st[k], y = [0.06, 0.12, 0.09][s], raya = s === 2 && j === 4 && i % 5 < 3, x0 = xDe(i), x1 = x0 + PASO, z0 = ZS[j], z1 = ZS[j + 1], a = alto[i] + y, b = alto[i + 1] + y;
  pos.set([x0, a, z0, x0, a, z1, x1, b, z0, x1, b, z0, x0, a, z1, x1, b, z1], k * 18);
  c.set(raya ? '#ffffff' : s === 2 ? '#33373d' : s === 1 ? '#17191c' : Math.abs(x0 + PASO / 2) < 5.33 ? '#c4cbd1' : '#c3b9a6'); if (!raya) c.multiplyScalar(s === 2 ? 1 : 0.96 + 0.08 * ruido(k)); // sin alisar se ve granulado
  for (let q = 0; q < 6; q++) col.set([c.r, c.g, c.b], k * 18 + q * 3);
}
function todo() { for (let i = 0; i <= NX; i++) alto[i] = terrain.top(xDe(i), 0, 99); for (let k = 0; k < TOT; k++) pintar((k / NZ) | 0, k % NZ); subir(); geo.computeVertexNormals(); }
const subir = () => { geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; };
const contar = () => { calle.asf = calle.lis = 0; for (const s of st) { if (s) calle.asf++; if (s === 2) calle.lis++; } calle.asf /= TOT; calle.lis /= TOT; };

/* ---------- Qué hay en la obra ---------- */
let edificio = null;
export function abrirCalle(on) { // on: empieza la misión del puente. La asfaltadora y la planta no existen en las otras
  const m = byId.asfaltadora; st.fill(0); contar(); calle.lista = calle.visible = malla.visible = false; terrain.limpiarAsfalto();
  if (on && !edificio) {
    const { x, z } = PLANTA;
    for (const e of ents) { const p = e.body.position; if (e.mass && !e.slot && !e.isMachine && p.x > x - 13 && p.x < x + 4 && Math.abs(p.z - z) < 5) { p.z = z + 9; p.y += 0.5; e.body.wakeUp(); } }
    terrain.aplanar(x - 4, z, 8, 5, true);
    const caja = (hx, hy, hz, ...at) => boxShape(hx, hy, hz, at);
    edificio = addEntity({ kind: 'planta', mass: 0, mesh: planta(), pos: [x, 0, z], contacts: [], shapes: [...[-3.2, 3.2].flatMap((a) => [-1.3, 1.3].map((b) => caja(0.17, 2.6, 0.17, a, 2.6, b))), caja(2.55, 1.7, 1.9, 0, 6.8, 0), caja(3.2, 2, 1, -7.2, 2, -2.2), caja(0.7, 4.3, 0.9, -10.4, 4.3, -2.2), caja(2, 1.4, 0.8, -7.3, 1.4, 1.2)] });
    aro.visible = true;
  } else if (!on && edificio) { removeEntity(edificio); edificio = null; terrain.aplanar(PLANTA.x - 4, PLANTA.z, 8, 5, false); aro.visible = false; }
  if (on && m.gone) { m.gone = false; ents.push(m); scene.add(m.mesh); hooks.ponerCuerpo(m); machines.push(m); m.vida = 1; }
  if (!on && !m.gone) { const p = m.player; if (p) p.take(machines.find((q) => !q.player && q !== m), true); machines.splice(machines.indexOf(m), 1); removeEntity(m); }
  Object.assign(m, { tank: 0, plancha: false, baja: 0 });
}
const aro = new THREE.Mesh(new THREE.TorusGeometry(PLANTA.r, 0.18, 6, 40), new THREE.MeshBasicMaterial({ color: '#17a9a4' }));
aro.rotation.x = Math.PI / 2; aro.position.set(PLANTA.x, 0.08, PLANTA.z); aro.visible = false; scene.add(aro);

// tramos: cuántos hay apoyados. Con los tres aparece la calle; si uno se cae, se va, y el asfalto que estaba encima se pierde
export function verCalle(tramos) {
  if (!edificio || (tramos === 3) === calle.visible) return;
  calle.visible = malla.visible = tramos === 3;
  if (tramos < 3) { for (let k = 0; k < TOT; k++) if (Math.abs(xDe((k / NZ) | 0)) < 5.6) st[k] = 0; calle.lista = false; contar(); } else todo();
}

/* ---------- Asfaltar y alisar ---------- */
const loc = new C.Vec3();
function recorrer(m, zc, hx, hz, fn) { // celdas de la calle bajo un rectángulo de la máquina (centrado en zc hacia adelante)
  const b = m.body.position, h = heading(m.body), s = Math.sin(h), q = Math.cos(h), x = b.x + s * zc, z = b.z + q * zc, r = Math.hypot(hx, hz) + PASO, y = b.y - m.ride;
  const i0 = Math.max(0, Math.floor((x - r + LX) / PASO)), i1 = Math.min(NX - 1, Math.ceil((x + r + LX) / PASO)); let n = 0;
  for (let i = i0; i <= i1; i++) { if (Math.abs(alto[i] - y) > 1.1) continue; for (let j = 0; j < NZ; j++) { const dx = xDe(i) + PASO / 2 - x, dz = (ZS[j] + ZS[j + 1]) / 2 - z; if (Math.abs(dx * q - dz * s) < hx && Math.abs(dx * s + dz * q) < hz && fn(i * NZ + j)) { pintar(i, j); n++; } } }
  if (n) { subir(); contar(); }
  return n;
}
hooks.asfaltar = (m) => { // con la plancha abajo, andando hacia adelante y con asfalto en la tolva
  if (m.baja < 0.95 || m.v < 0.15 || !m.ground) return;
  if (m.tank <= 0) { if (!m.vacia) { m.vacia = true; audio.bad(); m.player && m.player.say('¡Se acabó el asfalto! Traé más con el camión volcador'); } return; }
  m.vacia = false;
  let n = calle.visible ? recorrer(m, -3, 2.35, 0.6, (k) => { if (st[k] || m.tank <= 0) return false; st[k] = 1; m.tank = Math.max(0, m.tank - GASTO); return true; }) : 0;
  const w = m.body.pointToWorldFrame(loc.set(0, 0, -3), new C.Vec3()), enCalle = calle.visible && Math.abs(w.x) < LX + 1 && Math.abs(w.z) < 3.4;
  if (!enCalle) { const a = terrain.asfaltar(w.x, w.z, heading(m.body), 2.1, 0.5, m.tank / POR_M2); m.tank = Math.max(0, m.tank - a * POR_M2); if (m.tank < 0.01) m.tank = 0; n += a; } // fuera de la calle también pinta, y gasta
  if (n && Math.random() < 0.3) { puff(w.x, w.y - 0.5, w.z, 1, '#e8ecef', { size: 0.35, spread: 4, speed: 0.5, vy: 1.2, g: -1, life: 1.2 }); if (Math.random() < 0.3) audio.hiss(0.2, 500, 0.1); }
  if (n && calle.asf > 0.9 && calle.asf < 1) { for (let k = 0; k < TOT; k++) if (!st[k]) st[k] = 1; todo(); contar(); audio.good(); hooks.avisar('¡Calle asfaltada! Ahora hay que alisarla'); }
};
hooks.rodillo = (m) => {
  if (!calle.visible || calle.lista) return;
  if (recorrer(m, 1.8, 1.75, 0.7, (k) => st[k] === 1 && (st[k] = 2)) && calle.lis > 0.8) { st.fill(2); todo(); contar(); calle.lista = true; audio.good(); hooks.avisar('¡Quedó como nueva! Ahora hay que probar el puente'); }
};
// Primer lugar de la calle que falta (asfaltar: s = 0; alisar: s = 1), empezando por el lado de donde viene la máquina
export function falta(s, x) {
  const v = []; for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) if (st[i * NZ + j] === s) { v.push(i); break; }
  if (!v.length) return null; const i = v.reduce((a, b) => (Math.abs(xDe(b) - x) < Math.abs(xDe(a) - x) ? b : a)); return { x: xDe(i), y: alto[i] + 3.5, z: 0 };
}

/* ---------- Ayudas ---------- */
const cerca = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r;
export function ayuda(go, on, at) {
  const { asfaltadora: as, volcador: vo, aplanadora: ap } = byId, v = vo.body.position, a = as.body.position, boca = as.body.pointToWorldFrame(new C.Vec3(0, 0, 3), new C.Vec3()), B = { x: boca.x, y: boca.y + 3, z: boca.z };
  if (calle.asf >= 1) { const q = falta(1, ap.body.position.x); return go(ap, { text: 'Pasá la aplanadora por toda la calle', at: q }); }
  const junto = cerca(vo.body.pointToWorldFrame(new C.Vec3(0, 0, -3.6), new C.Vec3()), boca, 2.6), lleno = as.tank >= TOLVA - 0.05, volcando = junto && vo.asf && vo.load > 0.05 && !lleno;
  if (volcando) return go(vo, { text: 'Mantené el clic para volcar el asfalto en la tolva', at: B });
  if (as.tank < 0.05) {
    if (vo.load > 0.3 && !vo.asf) return go(vo, cerca(v, { x: -30, z: 10 }, 9) ? { text: 'Mantené el clic para volcar la tierra', at: at(vo, 5) } : { text: 'Primero descargá la tierra en el cartel marrón', at: { x: -30, y: 4, z: 10 } });
    const enPlanta = cerca(v, PLANTA, PLANTA.r);
    if (vo.load < 1.5 || (enPlanta && vo.load < 7.9)) return go(vo, enPlanta ? { text: 'Esperá: se está cargando el asfalto', at: null } : { text: 'Cargá asfalto en la planta', at: { ...PLANTA, y: 10 } });
    return go(vo, { text: 'Acercá la cola del camión a la tolva de la asfaltadora', at: B });
  }
  as.body.pointToLocalFrame(v, loc); if (loc.z > 0 && loc.z < 9 && Math.abs(loc.x) < 3) return go(vo, { text: 'Adelantá el camión para dejarle lugar a la asfaltadora', at: { x: v.x + Math.sin(heading(as.body)) * 9, y: 5, z: v.z + Math.cos(heading(as.body)) * 9 } });
  // Fuera de la calle también gasta: recién se baja la parte de atrás cuando llega a lo que falta asfaltar
  const w = as.body.pointToWorldFrame(new C.Vec3(0, 0, -3), new C.Vec3()), q = falta(0, w.x), lejos = q && Math.hypot(w.x - q.x, Math.max(0, Math.abs(w.z) - 2)) > (as.plancha ? 4 : 2.5);
  if (lejos) return go(as, as.plancha ? { text: 'Hacé clic para levantar la parte de atrás: acá gastás asfalto de más', at: at(as, 5) } : { text: 'Llevá la asfaltadora hasta la calle marcada', at: q });
  if (!as.plancha) return go(as, { text: 'Hacé clic para bajar la parte de atrás y asfaltar', at: at(as, 5) });
  return go(as, { text: 'Avanzá despacio por la calle marcada', at: q });
}
