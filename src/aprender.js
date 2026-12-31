// Misión 0: una lección por máquina. No se puede cambiar de máquina hasta cumplir cada objetivo.
// De a dos, cada jugador tiene su propia lista (ver turnos.js).
import * as THREE from 'three';
import { terrain, ents, scene, removeEntity } from './world.js';
import { byId, hooks, sendHome, release, DUMP, MIX, TRUCK_CAP } from './machines.js';

const ringMat = new THREE.MeshBasicMaterial({ color: '#ff3d7f' });
const aro = new THREE.Mesh(new THREE.TorusGeometry(3, 0.22, 8, 40), ringMat); aro.rotation.x = Math.PI / 2; aro.visible = false; scene.add(aro);
const ponerAro = (p) => { aro.visible = !!p; if (p) aro.position.set(p.x, terrain.height(p.x, p.z) + 0.15, p.z); };
const at = (e, up = 4) => ({ x: e.body.position.x, y: e.body.position.y + up, z: e.body.position.z });
const DOBLA = 0.52; // unos 30 grados: para llegar al cartel hay que girar el volante
const lejos = (e, p) => Math.hypot(e.body.position.x - p.x, e.body.position.z - p.z);
const AROS = [{ x: -23, z: 10 }, { x: -36, z: 1 }, { x: -27, z: -10 }], META = { x: -26, z: 11 };

// Saca una máquina de la vista de la que está practicando
const correr = (m, x, z) => { m.body.position.x = x; m.body.position.z = z; m.body.aabbNeedsUpdate = true; m.body.wakeUp(); };
export function lecciones(cx) { // cx: { obra, toast, bloqueLleno, abrirPiso, item, tierra, casa, limpiar, sinBloques }
  const { obra, casa } = cx, apartar = () => ex.player || correr(ex, -5, 25), { volcador: vo, excavadora: ex, topadora: to, aplanadora: ap, cemento: ce, grua: gr, torre } = byId;
  const lleno = () => ents.find((e) => e.kind === 'bloque' && e.filled && !e.slot); // los de la ciudad no cuentan
  const deCostado = () => { casa(vo); const p = vo.body.position; vo.body.quaternion.setFromEuler(0, Math.atan2(DUMP.x - p.x, DUMP.z - p.z) + DOBLA, 0); vo.body.aabbNeedsUpdate = true; };
  let k = 0, dist = 0, auto = null;
  // Cada lección empieza con la máquina como nueva, aunque el otro jugador la haya dejado con la pala baja o cargada
  return [
    { m: vo, t: 'Volcador: pasá por 3 aros', ini() { casa(vo); apartar(); vo.load = 0; k = 0; ponerAro(AROS[0]); },
      tick() { if (k < 3 && lejos(vo, AROS[k]) < 3.6) { k++; if (k < 3) cx.toast(`¡Bien! ${k} de 3`); ponerAro(AROS[k]); } }, p: () => k / 3, u: 3,
      h: () => ({ text: 'Manejá hasta el aro rosa', at: k < 3 ? { ...AROS[k], y: 4 } : null }) },
    { m: ex, t: 'Excavadora: cargá el camión', ini() { cx.tierra(); deCostado(); casa(ex); Object.assign(ex, { bucketLoad: 0, rub: 0, phase: 'libre' }); vo.load = 0; }, p: () => Math.min(1, (vo.load + 0.05) / 4),
      tick() { if (lejos(vo, { x: ex.body.position.x, z: ex.body.position.z }) > 22 && !vo.player) deCostado(); },
      h: () => (ex.bucketLoad > 0.1 && lejos(ex, vo.body.position) > 11 ? { text: 'Acercate al camión', at: at(vo) } : ex.bucketLoad > 0.1 ? { text: 'Hacé clic sobre el camión para soltar la tierra', at: at(vo) } : { text: 'Mantené el clic en la montaña para cavar', at: { x: -3.6, y: 5.5, z: 3.4 } }) },
    { m: vo, t: 'Volcador: descargá la tierra', ini() { apartar(); obra.dirt = 0; vo.load = Math.max(4, vo.load); },
      tick() { if (vo.load < 0.05 && vo.bed < 0.05 && obra.dirt < 3.5) { vo.load = 4; cx.toast('Cayó afuera. ¡Te lo cargué de nuevo!'); } }, p: () => Math.min(1, obra.dirt / 3.5),
      h: () => (lejos(vo, DUMP) < 6 ? { text: 'Mantené el clic para volcar la tierra', at: at(vo, 5) } : { text: 'Llevá la tierra al cartel marrón', at: { ...DUMP, y: 4 } }) },
    { m: to, t: 'Topadora: empujá tierra', ini() { cx.tierra(); casa(to); Object.assign(to, { blade: false, carried: 0 }); obra.empuje = 0; }, p: () => Math.min(1, obra.empuje / 10),
      h: () => (to.blade ? { text: 'Avanzá y empujá la tierra naranja', at: { x: 0, y: 5, z: 0 } } : { text: 'Hacé clic para bajar la pala', at: at(to) }) },
    { m: ap, t: 'Aplanadora: alisá el terreno', ini() { cx.tierra(true); casa(ap); dist = 0; }, tick(dt) { if (terrain.inSite(ap.body.position.x, ap.body.position.z, 3)) dist += Math.abs(ap.v) * dt; }, p: () => Math.min(1, dist / 20),
      h: () => ({ text: 'Pasá el rodillo por la obra', at: { x: 0, y: 5, z: 0 } }) },
    { m: ce, t: 'Cemento: llená un bloque', ini() { cx.sinBloques(); casa(ce); ce.tank = 0; }, p: () => (lleno() ? 1 : 0.4 * Math.min(1, ce.tank / 1.3) + 0.5 * Math.max(0, ...ents.filter((e) => e.kind === 'bloque' && !e.slot).map((e) => e.fill))),
      h: () => {
        const b = ents.find((e) => e.kind === 'bloque' && !e.filled && !e.viaja), enSilo = lejos(ce, MIX) < MIX.r;
        if (enSilo && ce.tank < 1.3) return { text: 'Esperá: se está cargando el cemento', at: { ...MIX, y: 6 } };
        if (ce.tank < 0.15) return { text: 'Cargá cemento en el círculo blanco, junto al silo', at: { ...MIX, y: 4 } };
        return b ? { text: 'Estacioná cerca y mantené clic en el bloque', at: at(b, 3) } : { text: 'Esperá: ya viene el camión con el bloque', at: null };
      } },
    { m: gr, t: 'Grúa móvil: mové el auto', ini() { cx.limpiar('autoViejo'); casa(gr); auto = cx.item('autoViejo', -30, 20); ponerAro(META); }, p: () => (lejos(auto, META) < 3.2 && !auto.carrier && auto.body.position.y < 2 ? 1 : auto.carrier ? 0.5 : 0), fin() { ponerAro(null); },
      h: () => (gr.cargo === auto ? { text: 'Llevalo al aro rosa y hacé clic para soltar', at: { ...META, y: 4 } } : { text: 'Hacé clic en el auto viejo para agarrarlo', at: at(auto, 3) }) },
    { m: torre, t: 'Grúa torre: apilá el bloque', ini() { sendHome(torre); cx.sinPiso(); cx.abrirPiso(); cx.bloqueLleno(); }, tick() { if (!obra.slots[0].ent && !torre.cargo) cx.bloqueLleno(); }, p: () => (obra.slots[0].ent && !obra.slots[0].ent.tween ? 1 : torre.cargo ? 0.5 : 0),
      h: () => { const b = lleno(); return torre.cargo ? { text: 'Llevalo al lugar verde y hacé clic para soltar', at: { x: 0, y: 6, z: 0 } } : { text: 'Hacé clic en el bloque lleno', at: b ? at(b, 3) : null }; } },
  ];
}
export const quitarAro = () => ponerAro(null);
