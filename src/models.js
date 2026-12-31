// Modelos estilo juguete, armados con formas simples. Cada parte móvil es una sola malla.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 45, specular: 0x2a2a2a });
export const glassMat = new THREE.MeshPhongMaterial({ color: '#9fdcf5', shininess: 90, specular: 0x666666 });
export const DARK = '#2f343b', GREY = '#7d8791', GLASS = '#9fdcf5', LIGHT = '#fff3b0', METAL = '#b9c2ca';

export function paint(g, color, pos = [0, 0, 0], rot = [0, 0, 0]) {
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
  g.translate(...pos);
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
export const box = (w, h, d, color, pos, rot, r = 0.12) => paint(r < 0.06 || Math.min(w, h, d) < 0.26 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), color, pos, rot);
export const cyl = (r1, r2, h, color, pos, rot, seg = 14) => paint(new THREE.CylinderGeometry(r1, r2, h, seg), color, pos, rot);
export const ball = (r, color, pos, seg = 14) => paint(new THREE.SphereGeometry(r, seg, 10), color, pos);
export const cone = (r, h, color, pos, seg = 12) => paint(new THREE.ConeGeometry(r, h, seg), color, pos);
export function part(list, parent, pos) {
  const m = new THREE.Mesh(mergeGeometries(list), mat);
  m.castShadow = true; m.receiveShadow = true;
  if (pos) m.position.set(...pos);
  parent && parent.add(m);
  return m;
}
export const Z = [0, 0, Math.PI / 2], X = [Math.PI / 2, 0, 0], HAZ = '#ffd21f', RUB = '#24272c', STEEL = '#8d969f';
export const b0 = (w, h, d, c, pos, rot) => box(w, h, d, c, pos, rot, 0); // caja simple, liviana

// Barra entre dos puntos
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), FW = new THREE.Vector3(0, 0, 1);
export function bar(a, b, t, c, t2 = t) {
  vA.set(...a); vB.set(...b); const d = vB.clone().sub(vA), l = d.length(), g = new THREE.BoxGeometry(t, t2, l);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(FW, d.normalize())); return paint(g, c, vA.add(vB).multiplyScalar(0.5).toArray());
}

// Superficie de revolución sobre el eje X. pts: [x, radio]; el dibujo se pinta por gajos que
// se tuercen según twist(x), así las líneas salen nítidas sin que nada sobresalga.
export function surf(pts, N, twist, color) {
  const P = [], Q = [], K = [], c = new THREE.Color(), n = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(dx, dr) || 1;
    return [-dr / l, dx / l];
  });
  const at = (i, k) => { const [x, r] = pts[i], a = (k / N) * Math.PI * 2 + twist(x), y = Math.cos(a), z = Math.sin(a); return [[x, y * r, z * r], [n[i][0], y * n[i][1], z * n[i][1]]]; };
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < N; k++) {
    c.set(color(k));
    const a = at(i, k), b = at(i + 1, k), d = at(i + 1, k + 1), e = at(i, k + 1);
    for (const v of [a, d, b, a, e, d]) { P.push(...v[0]); Q.push(...v[1]); K.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry();
  [['position', P], ['normal', Q], ['color', K]].forEach(([k, v]) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), 3)));
  return g;
}
// Banda de rodadura lisa con dibujo en V pintado
const tread = (r, w) => surf([-1, -0.5, 0, 0.5, 1].map((x) => [(x * w) / 2, r]), 42, (x) => (-Math.abs(x) / w) * 0.9, (k) => (k % 3 ? RUB : '#59616b'));
function wheel(r, w, rim = '#f4f4f4') {
  const l = [tread(r, w * 0.76)];
  for (const s of [-1, 1]) l.push(cyl(s > 0 ? r : r * 0.9, s > 0 ? r * 0.9 : r, w * 0.12, RUB, [s * w * 0.44, 0, 0], Z, 28)); // hombros redondeados
  l.push(cyl(r * 0.6, r * 0.6, w + 0.03, rim, [0, 0, 0], Z, 18), cyl(r * 0.24, r * 0.24, w + 0.1, GREY, [0, 0, 0], Z, 10));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; l.push(cyl(0.045, 0.045, w + 0.05, DARK, [0, Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42], Z, 6)); }
  return l;
}
export function wheels(root, r, w, list, rim) {
  return list.map(([x, z]) => { const m = part(wheel(r, w, rim), root, [x, r, z]); m.rotation.order = 'YXZ'; return m; });
}

/* Orugas: eslabones que recorren la vuelta completa */
const LINKS = 30;
export function tracks(root, x, len, h, w) {
  const g = [], R = h / 2 - 0.07, sp = len - h, spr = [];
  for (const s of [-1, 1]) {
    g.push(b0(w * 0.5, h * 0.34, sp + 0.12, GREY, [s * x, h / 2, 0]), b0(w * 0.3, h * 0.2, sp * 0.9, '#5f6871', [s * (x + w * 0.2), h / 2 + 0.05, 0]));
    for (let i = 0; i < 5; i++) g.push(cyl(h * 0.2, h * 0.2, w * 0.86, STEEL, [s * x, h * 0.27, (i - 2) * sp * 0.2], Z, 10));
    for (const e of [-1, 1]) g.push(cyl(h * 0.11, h * 0.11, w * 0.8, STEEL, [s * x, h * 0.8, e * sp * 0.2], Z, 8), b0(w * 0.3, h * 0.2, 0.12, GREY, [s * x, h * 0.72, e * sp * 0.2]));
    for (const e of [-1, 1]) { // rueda dentada y rueda guía
      const l = [cyl(R * 0.72, R * 0.72, w * 0.8, STEEL, [0, 0, 0], Z, 14), cyl(R * 0.3, R * 0.3, w + 0.08, HAZ, [0, 0, 0], Z, 8)];
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; l.push(b0(w * 0.4, R * 0.24, R * 0.2, DARK, [0, Math.cos(a) * R * 0.78, Math.sin(a) * R * 0.78], [a, 0, 0])); }
      const m = part(l, root, [s * x, h / 2, (e * sp) / 2]); m.userData.side = s; spr.push(m);
    }
  }
  part(g, root);
  const link = mergeGeometries([b0(w, 0.09, 0.27, RUB, [0, 0, 0]), b0(w + 0.04, 0.09, 0.08, '#454b53', [0, 0.07, 0]), b0(w * 0.25, 0.1, 0.14, '#454b53', [0, -0.07, 0])]);
  const inst = new THREE.InstancedMesh(link, mat, LINKS * 2);
  inst.castShadow = true; inst.receiveShadow = true; inst.frustumCulled = false; root.add(inst);
  return { inst, spr, x, R, sp, y: h / 2, per: 2 * sp + 2 * Math.PI * R };
}
const lk = new THREE.Object3D();
export function setTracks(m, dl, dr) { // dl, dr: metros recorridos por la oruga izquierda (-x) y derecha (+x)
  const t = m.tracks;
  if (!t || (t.dl === dl && t.dr === dr)) return;
  t.dl = dl; t.dr = dr;
  for (let k = 0; k < 2; k++) for (let i = 0; i < LINKS; i++) {
    let s = ((((k ? dr : dl) + (i * t.per) / LINKS) % t.per) + t.per) % t.per, y, z, a;
    const h = t.sp / 2, c = Math.PI * t.R;
    if (s < t.sp) { z = -h + s; y = t.R; a = 0; }
    else if ((s -= t.sp) < c) { a = s / t.R; z = h + Math.sin(a) * t.R; y = Math.cos(a) * t.R; }
    else if ((s -= c) < t.sp) { z = h - s; y = -t.R; a = Math.PI; }
    else { a = Math.PI + (s - t.sp) / t.R; z = -h + Math.sin(a) * t.R; y = Math.cos(a) * t.R; }
    lk.position.set(k ? t.x : -t.x, t.y + y, z); lk.rotation.set(a, 0, 0); lk.updateMatrix();
    t.inst.setMatrixAt(k * LINKS + i, lk.matrix);
  }
  t.inst.instanceMatrix.needsUpdate = true;
  t.spr.forEach((w) => { w.rotation.x = (w.userData.side > 0 ? dr : dl) / t.R; });
}

/* Cilindros hidráulicos que se estiran de verdad */
export function hyd(list, pa, a, pb, b, r, len) {
  const barrel = part([cyl(r, r, len, DARK, [0, 0, len / 2], X, 10), cyl(r * 1.2, r * 1.2, 0.12, '#454b53', [0, 0, len], X, 10), cyl(r * 0.9, r * 0.9, r * 2.6, STEEL, [0, 0, 0], Z, 8)], pa, a);
  const rod = part([cyl(r * 0.5, r * 0.5, len, '#dfe5ea', [0, 0, len / 2], X, 8), cyl(r * 0.8, r * 0.8, r * 2.4, STEEL, [0, 0, 0], Z, 8)], pa, a);
  list.push({ pa, a: new THREE.Vector3(...a), pb, b: new THREE.Vector3(...b), barrel, rod });
}
const hv = new THREE.Vector3(), hd = new THREE.Vector3(), fw = new THREE.Vector3(0, 0, 1);
export function updateHyd(m) {
  m.root.updateMatrixWorld(true);
  for (const h of m.hyd) {
    h.pa.worldToLocal(h.pb.localToWorld(hv.copy(h.b)));
    hd.subVectors(hv, h.a).normalize(); h.barrel.quaternion.setFromUnitVectors(fw, hd);
    h.rod.position.copy(hv); h.rod.quaternion.setFromUnitVectors(fw, hd.negate());
  }
}

export const stripes = (w, y, z, n = 8) => { const g = []; for (let i = 0; i < n; i++) g.push(b0(w / n, 0.24, 0.08, i % 2 ? '#22262b' : HAZ, [(i - (n - 1) / 2) * (w / n), y, z])); return g; };
export const lights = (x, y, z, s = 1, c = LIGHT) => [-1, 1].flatMap((k) => [b0(0.4, 0.3, 0.1, DARK, [k * x, y, z]), b0(0.3, 0.2, 0.1, c, [k * x, y, z + 0.04 * s])]);
export const grille = (w, h, x, y, z, n = 5) => [b0(w, h, 0.06, DARK, [x, y, z]), ...Array.from({ length: n }, (_, i) => b0(w * 0.9, 0.04, 0.05, STEEL, [x, y - h / 2 + ((i + 0.5) * h) / n, z + Math.sign(z) * 0.04]))];
export const exhaust = (x, y, z, h = 0.8) => [cyl(0.09, 0.09, h, STEEL, [x, y + h / 2, z], undefined, 8), cyl(0.14, 0.14, h * 0.5, DARK, [x, y + h * 0.4, z], undefined, 8), cyl(0.1, 0.09, 0.16, DARK, [x, y + h + 0.04, z + 0.05], [0.6, 0, 0], 8)];
export function rail(x0, x1, z0, z1, y, c = HAZ) { // baranda alrededor de un rectángulo
  const l = [];
  for (const x of [x0, x1]) { l.push(b0(0.05, 0.05, Math.abs(z1 - z0), c, [x, y + 0.5, (z0 + z1) / 2])); for (const z of [z0, (z0 + z1) / 2, z1]) l.push(b0(0.05, 0.5, 0.05, c, [x, y + 0.25, z])); }
  l.push(b0(Math.abs(x1 - x0), 0.05, 0.05, c, [(x0 + x1) / 2, y + 0.5, z0]));
  return l;
}
export const steps3 = (x, y, z, w = 0.12, n = 3, sx = 0.3, dz = 0.5) => Array.from({ length: n }, (_, i) => b0(w + sx, 0.05, dz, DARK, [x, y + i * 0.3, z]));

// Convención: adelante = +Z, y = 0 es el piso.
export function hook() {
  return part([cyl(0.42, 0.42, 0.24, '#e8453c', [0, 0.12, 0], undefined, 18), cyl(0.5, 0.5, 0.14, METAL, [0, -0.06, 0], undefined, 18), box(0.42, 0.5, 0.3, HAZ, [0, 0.6, 0]), cyl(0.2, 0.2, 0.5, DARK, [0, 0.66, 0], Z, 12), cyl(0.06, 0.06, 0.3, DARK, [0, 0.32, 0], undefined, 8), ...[-1, 1].map((s) => b0(0.02, 0.1, 0.32, '#22262b', [s * 0.22, 0.6, 0], [0.6, 0, 0]))]);
}
// La torre está hecha de tramos separados para poder desarmarse.
// c: centro, h: medias medidas, jib: gira con la pluma
export const TOWER = {
  mast0: { c: [0, 4.6, 0], h: [0.85, 3.6, 0.85] }, mast1: { c: [0, 11.8, 0], h: [0.85, 3.6, 0.85] }, mast2: { c: [0, 19.2, 0], h: [0.85, 3.7, 0.85] },
  head: { c: [0, 22.9, -4], h: [1, 1.4, 4.8], jib: true }, jib1: { c: [0, 23.6, 8.4], h: [0.55, 0.55, 7.2], jib: true }, jib2: { c: [0, 23.6, 23.4], h: [0.55, 0.55, 7.6], jib: true },
};
export function tower(ex) { // ex: cabina y contrapesos
  const root = new THREE.Group(), c = '#ffb514', HH = 23, P = { mast0: [], mast1: [], mast2: [], head: [], jib1: [], jib2: [] };
  const base = [box(4, 0.6, 4, GREY, [0, 0.3, 0]), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(1.2, 0.5, 1.2, '#a7b0b8', [x * 1.3, 0.82, z * 1.3], undefined, 0.08))), box(1.7, 0.45, 1.7, DARK, [0, 0.78, 0], undefined, 0.05),
    ...[0, 1, 2, 3].flatMap((i) => { const a = (i * Math.PI) / 2; return Array.from({ length: 8 }, (_, k) => b0(0.5, 0.26, 0.05, k % 2 ? '#22262b' : HAZ, [Math.cos(a) * (k - 3.5) * 0.5 + Math.sin(a) * 2.01, 0.32, -Math.sin(a) * (k - 3.5) * 0.5 + Math.cos(a) * 2.01], [0, a, 0])); })];
  const upper = new THREE.Group(); root.add(upper);
  const at = (y) => P[y < 8.2 ? 'mast0' : y < 15.5 ? 'mast1' : 'mast2'];
  [[1, 8.2], [8.2, 15.5], [15.5, HH]].forEach(([a, b], i) => {
    const l = P['mast' + i], h = b - a, y = (a + b) / 2;
    for (const x of [-0.7, 0.7]) for (const z of [-0.7, 0.7]) l.push(b0(0.22, h, 0.22, c, [x, y, z]));
    for (const x of [-0.25, 0.25]) l.push(b0(0.05, h, 0.05, METAL, [x, y, -0.5]));
    for (const e of [a + 0.08, b - 0.08]) for (const s of [-0.7, 0.7]) l.push(b0(1.66, 0.16, 0.26, '#d99608', [0, e, s]), b0(0.26, 0.16, 1.66, '#d99608', [s, e, 0])); // bridas de unión
  });
  for (let i = 0; i < 12; i++) {
    const y = 1.9 + i * 1.8, l = at(y);
    for (const s of [-0.7, 0.7]) l.push(b0(1.9, 0.12, 0.12, c, [0, y, s], [0, 0, i % 2 ? 0.75 : -0.75]), b0(0.12, 0.12, 1.9, c, [s, y, 0], [i % 2 ? 0.75 : -0.75, 0, 0]));
  }
  for (let i = 0; i < 34; i++) { const y = 1.4 + i * 0.62; at(y).push(b0(0.5, 0.05, 0.05, METAL, [0, y, -0.5])); }
  part(base, root);
  const turret = new THREE.Group(); turret.position.y = HH; upper.add(turret);
  P.head.push(cyl(1.1, 1.1, 0.4, DARK, [0, -0.35, 0], undefined, 18), cyl(1, 1, 0.3, STEEL, [0, -0.05, 0], undefined, 18), box(1.7, 0.6, 1.7, c, [0, 0.35, 0]), b0(1.16, 0.24, 0.5, '#d99608', [0, 0.1, 0.95]), b0(0.16, 0.16, 1.1, c, [0, 1.1, 0.5]), b0(0.9, 0.16, 0.16, c, [0, 1.1, 0]), b0(0.8, 0.2, 0.6, DARK, [0, 0.52, -4.1]), b0(1.36, 0.16, 0.16, '#d99608', [0, 0.42, -7.1]),  b0(0.24, 4.6, 0.24, c, [0.4, 2.6, 0], [0, 0, 0.085]), b0(0.24, 4.6, 0.24, c, [-0.4, 2.6, 0], [0, 0, -0.085]), ...[1.2, 2.2, 3.2, 4.2].map((y) => b0(1 - y * 0.15, 0.1, 0.1, c, [0, y, 0])), ball(0.2, '#ff3b30', [0, 5.05, 0], 8),
    ...ex.weights, b0(0.16, 0.16, 8.6, c, [0.6, 0.35, -4.2]), b0(0.16, 0.16, 8.6, c, [-0.6, 0.35, -4.2]), b0(1.2, 0.06, 5.5, STEEL, [0, 0.42, -3.4]), box(1, 0.8, 1.3, DARK, [0, 0.85, -5.2], undefined, 0.06), cyl(0.35, 0.35, 0.9, METAL, [0, 0.9, -4.1], Z, 12), ...rail(-0.6, 0.6, -6.2, -1.2, 0.45));
  const m = {};
  const cabG = new THREE.Group(); P.head.push(...ex.cab(cabG));
  [[1, 15.6, 'jib1'], [15.6, 31, 'jib2']].forEach(([a, b, k]) => {
    const h = b - a, z = (a + b) / 2, l = P[k];
    for (const x of [-0.5, 0.5]) l.push(b0(0.16, 0.16, h, c, [x, 0.1, z]));
    l.push(b0(0.16, 0.16, h, c, [0, 1.1, z]), b0(1.16, 0.26, 0.14, '#d99608', [0, 0.1, a + 0.07]), b0(1.16, 0.26, 0.14, '#d99608', [0, 0.1, b - 0.07]));
  });
  P.jib1.push(b0(0.2, 0.3, 0.36, '#d99608', [0, 1.2, 9.6])); P.jib2.push(b0(0.2, 0.3, 0.36, '#d99608', [0, 1.2, 20])); // orejas de los tensores
  P.jib2.push(box(1.1, 0.25, 0.3, '#e8453c', [0, 0.1, 31]), ball(0.14, '#ff3b30', [0, 1.3, 30.92], 8), ...[-1, 1].map((s) => b0(0.14, 1.12, 0.14, c, [s * 0.25, 0.6, 30.93], [0, 0, s * 0.464]))); // marco que cierra la punta
  for (let i = 0; i < 20; i++) { const z = 1.9 + i * 1.5, l = z < 15.6 ? P.jib1 : P.jib2; for (const s of [-1, 1]) l.push(b0(0.08, 0.08, 1.75, c, [s * 0.25, 0.6, z], [i % 2 ? 0.6 : -0.6, s * (i % 2 ? 0.28 : -0.28), 0])); l.push(b0(1, 0.09, 0.09, c, [0, 0.1, z])); }
  for (const k in P) m[k] = part(P[k], k.startsWith('mast') ? upper : turret);
  m.head.add(cabG);
  const cables = part([bar([0, 4.95, 0], [0, 1.3, 20], 0.07, METAL), bar([0, 4.95, 0], [0, 1.3, 9.6], 0.07, METAL), ...[-1, 1].map((s) => bar([0, 4.95, 0], [s * 0.6, 0.45, -7.1], 0.07, METAL))], turret);
  const trolley = part([b0(1.3, 0.2, 1.2, '#e8453c', [0, 0, 0]), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => cyl(0.14, 0.14, 0.14, DARK, [x * 0.6, 0.12, z * 0.45], Z, 8))), cyl(0.2, 0.2, 0.7, DARK, [0, -0.12, 0], Z, 12)], turret, [0, -0.15, 10]);
  return { root, upper, turret, trolley, cables, pieces: m };
}

export const B = 3.5, BH = 2.4; // lado y alto de cada bloque
export function mold() {
  const g = new THREE.Group(), c = '#f0a35e', e = B / 2 - 0.12;
  part([box(B, BH, 0.24, c, [0, 0, e]), box(B, BH, 0.24, c, [0, 0, -e]), box(0.24, BH, B, c, [e, 0, 0]), box(0.24, BH, B, c, [-e, 0, 0]), box(B - 0.1, 0.15, B - 0.1, '#8a5a30', [0, -BH / 2 + 0.1, 0]),
    ...[-1, 1].flatMap((s) => [-1.1, 1.1].flatMap((x) => [box(0.22, BH - 0.1, 0.12, '#c97a35', [x, 0, s * (B / 2)]), box(0.12, BH - 0.1, 0.22, '#c97a35', [s * (B / 2), 0, x])]))], g);
  const fill = part([box(B - 0.4, 0.1, B - 0.4, '#c4cbd1', [0, 0, 0])], g);
  fill.visible = false;
  return { g, fill };
}
export function wallBlock(color, door) {
  const l = [box(B, BH, B, color, [0, 0, 0], undefined, 0.08), box(B + 0.12, 0.2, B + 0.12, '#ffffff', [0, BH / 2 - 0.12, 0], undefined, 0.05)];
  for (let s = 0; s < 4; s++) {
    const a = (s * Math.PI) / 2, r = B / 2, at = (x, y) => [Math.cos(a) * x + Math.sin(a) * r, y, -Math.sin(a) * x + Math.cos(a) * r];
    if (door && s % 2 === 0) l.push(box(1.2, 1.8, 0.14, '#8a4b2a', at(0, -0.28), [0, a, 0]), ball(0.1, '#ffd21f', [at(0.4, 0)[0] * 1.05, -0.3, at(0.4, 0)[2] * 1.05], 8));
    else for (const x of [-0.8, 0.8]) l.push(box(1.05, 1.15, 0.12, '#ffffff', at(x, 0.05), [0, a, 0]), box(0.82, 0.92, 0.2, GLASS, at(x, 0.05), [0, a, 0]));
  }
  return part(l);
}
export function roof(kind, w, d) {
  const l = [box(w + 0.5, 0.35, d + 0.5, '#ffffff', [0, 0.18, 0])];
  if (kind === 'casa') {
    const s = new THREE.Shape(); s.moveTo(-w / 2 - 0.5, 0); s.lineTo(w / 2 + 0.5, 0); s.lineTo(0, 2.9);
    l.push(paint(new THREE.ExtrudeGeometry(s, { depth: d + 0.6, bevelEnabled: false }), '#e8453c', [0, 0.35, -d / 2 - 0.3]), box(0.8, 1.8, 0.8, '#b5563c', [w / 4, 2.2, d / 5]));
  } else if (kind === 'castillo') {
    for (const x of [-1, 1]) for (const z of [-1, 1]) l.push(cyl(1, 1, 2.2, '#cfd6dd', [x * (w / 2 - 0.7), 1.4, z * (d / 2 - 0.7)]), cone(1.3, 2, '#7b57d1', [x * (w / 2 - 0.7), 3.5, z * (d / 2 - 0.7)]));
    for (let i = 0; i < 5; i++) for (const z of [-1, 1]) l.push(box(0.7, 0.8, 0.4, '#cfd6dd', [(i - 2) * 1.35, 0.7, z * d / 2]));
  } else {
    l.push(box(w * 0.6, 1.2, d * 0.6, '#cfd6dd', [0, 0.9, 0]), cyl(1.9, 1.9, 0.2, '#3a4048', [0, 1.6, 0], undefined, 24), cyl(1.6, 1.6, 0.05, '#ffd21f', [0, 1.72, 0], undefined, 24));
    if (kind === 'rascacielos') l.push(cyl(0.95, 0.95, 0.1, '#8d969f', [w / 2 - 0.8, 0.4, d / 2 - 0.8], undefined, 18)); // base de la antena
  }
  return part(l);
}

// Piezas propias de algunas misiones
export function viejo() { // edificio abandonado
  const l = [box(B, BH, B, '#a89f92', [0, 0, 0], undefined, 0.05), box(B + 0.1, 0.2, B + 0.1, '#877f74', [0, BH / 2 - 0.12, 0], undefined, 0.03)];
  for (let s = 0; s < 4; s++) {
    const a = (s * Math.PI) / 2, r = B / 2, at = (x, y, o = 0) => [Math.cos(a) * x + Math.sin(a) * (r + o), y, -Math.sin(a) * x + Math.cos(a) * (r + o)];
    for (const x of [-0.8, 0.8]) l.push(b0(0.95, 1.05, 0.08, '#3c3a38', at(x, 0.05), [0, a, 0]), b0(1.2, 0.18, 0.08, '#8a6a45', at(x, 0.1, 0.06), [0, a, (x + s) % 2 > 0 ? 0.35 : -0.3]));
    l.push(b0(0.06, 1.3, 0.05, '#6f675d', at(0.05, -0.4), [0, a, 0.3]), b0(0.06, 0.8, 0.05, '#6f675d', at(-0.2, 0.4), [0, a, -0.4]));
  }
  return part(l);
}
export const escombro = () => part([box(1.05, 0.8, 1, '#a89f92', [0, 0, 0], [0.1, 0.2, 0.05], 0.12), box(0.7, 0.6, 0.8, '#8f877b', [0.25, 0.12, -0.2], [0.5, 0.4, 0.2], 0.1), cyl(0.04, 0.04, 1.5, '#8a5a3a', [0.1, 0.2, 0.2], [0.5, 0, 1.1], 6)]);
export const pilar = () => part([box(B, BH, B, '#c4cbd1', [0, 0, 0], undefined, 0.1), box(B + 0.1, 0.3, B + 0.1, '#a7b0b8', [0, BH / 2 - 0.16, 0], undefined, 0.05), ...[0, 1, 2, 3].flatMap((s) => { const a = (s * Math.PI) / 2; return [-1, 0, 1].map((k) => b0(0.12, BH - 0.4, 0.06, '#a7b0b8', [Math.cos(a) * k + Math.sin(a) * 1.76, -0.1, -Math.sin(a) * k + Math.cos(a) * 1.76], [0, a, 0])); })]);
export const TR = { l: 3.55, w: 6.4 }; // tramo de puente
export const tramo = (asfaltado) => part([b0(TR.l - 0.02, 0.5, TR.w, '#aab2b9', [0, 0, 0]), b0(TR.l - 0.02, 0.04, TR.w - 0.9, asfaltado ? '#4a5058' : '#c4cbd1', [0, 0.25, 0]), // llega de cemento; ya terminado, en la ciudad, se ve asfaltado
  ...(asfaltado ? [-1, 1].map((k) => b0(1, 0.03, 0.16, '#ffffff', [k * 0.9, 0.275, 0])) : []),
  ...[-1, 1].flatMap((s) => [b0(TR.l - 0.02, 0.16, 0.14, '#e8453c', [0, 1.05, s * 3.08]), b0(TR.l - 0.02, 0.1, 0.1, '#ffffff', [0, 0.7, s * 3.08]), ...[-1.5, 0, 1.5].map((x) => b0(0.14, 0.9, 0.14, '#e8453c', [x, 0.65, s * 3.08]))])]);
export function antena() { // base en y = -1.4
  const l = [cyl(0.9, 0.9, 0.25, GREY, [0, -1.27, 0], undefined, 18), cyl(0.12, 0.12, 5.2, METAL, [0, 1.3, 0]), ball(0.26, '#ff3b30', [0, 4.0, 0], 10)];
  for (let i = 0; i < 4; i++) l.push(b0(1.7 - i * 0.35, 0.07, 0.07, '#e8453c', [0, 1 + i * 0.75, 0], [0, i % 2 ? Math.PI / 2 : 0, 0]));
  l.push(paint(new THREE.SphereGeometry(0.7, 14, 6, 0, Math.PI * 2, 0, 0.9), '#ffffff', [0.55, 0.1, 0], [0, 0, 1.9]), cyl(0.5, 0.5, 0.05, '#e3e7ea', [0.62, 0.08, 0], [0, 0, 1.9], 14));
  return part(l);
}
export function manga() { // manga de viento
  const root = new THREE.Group(), sock = new THREE.Group(); sock.position.y = 6; root.add(sock);
  part([cyl(0.09, 0.12, 6, METAL, [0, 3, 0], undefined, 8)], root);
  part([0, 1, 2, 3, 4].map((i) => cyl(0.42 - i * 0.05, 0.37 - i * 0.05, 0.6, i % 2 ? '#ffffff' : '#ff7a1a', [0, 0, 0.35 + i * 0.6], [-Math.PI / 2, 0, 0], 12)), sock);
  return { root, sock };
}
export const props = {
  autoViejo: () => part([box(1.8, 0.7, 3.6, '#a8643c', [0, -0.1, 0], undefined, 0.25), box(1.5, 0.65, 1.8, '#94552f', [0, 0.45, -0.2], undefined, 0.2), b0(1.54, 0.42, 1.5, '#3c3a38', [0, 0.47, -0.2]), b0(1.3, 0.42, 1.84, '#3c3a38', [0, 0.47, -0.2]), b0(0.8, 0.04, 0.7, '#7b8a94', [0.2, 0.26, 1.2], [0.25, 0.2, 0]),
    ...[[0.85, 1.1], [-0.85, -1.1], [0.85, -1.1]].map(([x, z]) => cyl(0.4, 0.4, 0.3, '#4a4542', [x, -0.42, z], Z))]),
  bola: () => part([ball(1.25, '#3a4048', [0, 0, 0], 20), cyl(0.3, 0.3, 0.4, METAL, [0, 1.3, 0])]),
  playa: () => part([ball(2, '#ff5b8a', [0, 0, 0], 20), cyl(2.02, 2.02, 0.7, '#ffffff', [0, 0, 0], undefined, 20)]),
  barril: () => part([cyl(0.5, 0.5, 1.4, '#e8453c', [0, 0, 0]), cyl(0.53, 0.53, 0.18, '#ffffff', [0, 0.2, 0]), cyl(0.53, 0.53, 0.1, DARK, [0, -0.6, 0])]),
  bano: () => part([box(1.5, 2.7, 1.5, '#38b6c9', [0, 0, 0]), box(1.05, 2.1, 0.1, '#e9fbff', [0, -0.15, 0.74]), box(1.7, 0.25, 1.7, '#ffffff', [0, 1.4, 0]), ball(0.09, DARK, [0.38, -0.1, 0.84], 8), box(0.5, 0.35, 0.05, '#2a6fd6', [0, 0.45, 0.8])]),
  pino: () => part([cyl(0.28, 0.45, 2, '#ffffff', [0, -0.35, 0]), cyl(0.3, 0.3, 0.25, '#e8453c', [0, 0.45, 0]), ball(0.4, '#ffffff', [0, 0.95, 0], 12)]),
  cono: () => part([cone(0.35, 0.95, '#ff7a1a', [0, 0.05, 0]), cyl(0.21, 0.27, 0.18, '#ffffff', [0, 0.02, 0]), box(0.8, 0.1, 0.8, '#ff7a1a', [0, -0.45, 0], undefined, 0.03)]),
  auto: () => part([box(1.8, 0.7, 3.6, '#b46cf0', [0, -0.1, 0], undefined, 0.25), box(1.5, 0.65, 1.8, '#b46cf0', [0, 0.45, -0.2], undefined, 0.2), box(1.54, 0.42, 1.5, GLASS, [0, 0.47, -0.2]), box(1.3, 0.42, 1.84, GLASS, [0, 0.47, -0.2]),
    ...[[0.85, 1.1], [-0.85, 1.1], [0.85, -1.1], [-0.85, -1.1]].map(([x, z]) => cyl(0.4, 0.4, 0.3, DARK, [x, -0.42, z], Z)), ball(0.15, LIGHT, [0.55, 0, 1.78], 8), ball(0.15, LIGHT, [-0.55, 0, 1.78], 8)]),
  tubo: () => part([cyl(0.55, 0.55, 4, '#aab4bd', [0, 0, 0], [Math.PI / 2, 0, 0], 16), cyl(0.42, 0.42, 4.04, '#3a4048', [0, 0, 0], [Math.PI / 2, 0, 0], 16)]),
  arbol: () => part([cyl(0.22, 0.32, 2, '#8a5a30', [0, -1.6, 0]), ball(1.35, '#3fa34d', [0, 0.3, 0], 10), ball(1, '#4fbb5d', [0.3, 1.4, 0.2], 10)]),
};
export function silo() {
  const l = [];
  for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) l.push(box(0.35, 5.5, 0.35, GREY, [x, 2.75, z]));
  l.push(cyl(2.2, 2.2, 5.5, '#e9eef2', [0, 8, 0], undefined, 20), cyl(2.25, 2.25, 0.8, '#e8453c', [0, 9.3, 0], undefined, 20), cyl(2.2, 0.5, 1.7, '#cfd6dd', [0, 4.5, 0], undefined, 20), cone(2.4, 1.3, '#e8453c', [0, 11.4, 0], 20), box(0.7, 0.4, 5.5, GREY, [0, 4.6, -2.6], [0.12, 0, 0]));
  return part(l);
}
export function fence(h) {
  const l = [];
  for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) {
    if (Math.abs(i) !== 4 && i % 2) continue;
    l.push(box(0.16, 1, 0.16, '#ff7a1a', [i * (h / 4), 0.5, s * h], undefined, 0.03), box(0.16, 1, 0.16, '#ff7a1a', [s * h, 0.5, i * (h / 4)], undefined, 0.03));
  }
  return part(l);
}
export function sign(color) { return part([box(0.2, 3.2, 0.2, GREY, [0, 1.6, 0]), box(2.6, 1.5, 0.2, color, [0, 3.6, 0]), box(2.2, 1.1, 0.24, '#ffffff', [0, 3.6, 0])]); }
