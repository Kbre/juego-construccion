// Modelos de las 7 máquinas, con proporciones de máquinas reales. Usa las formas básicas de models.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat, glassMat, paint, bar, box, cyl, ball, part, cascotes, surf, wheels, tracks, setTracks, hyd, tower as tower1, rail, stripes, lights, grille, exhaust, steps3, b0, Z, X, HAZ, RUB, STEEL, DARK, GREY, LIGHT, METAL } from './models.js';

/* ---------- Formas ---------- */
const ext = (pts, w) => { const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); return g; };
// Perfil lateral [z, y] con ancho w en X
const prof = (pts, w, c, pos) => paint(ext(pts, w), c, pos, [0, -Math.PI / 2, 0]);
// Planta [x, z] con alto h
const plan = (pts, h, c, pos) => paint(ext(pts.map(([x, z]) => [x, -z]), h), c, pos, [-Math.PI / 2, 0, 0]);
// Sección [x, y] con largo en Z
const sect = (pts, l, c, pos, rot) => paint(ext(pts, l), c, pos, rot);
// Franja curva: puntos [z, y, espesor]
function band(p, w, c, pos, n = 16) {
  const cu = new THREE.SplineCurve(p.map((q) => new THREE.Vector2(q[0], q[1]))), up = [], lo = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = cu.getPoint(t), d = cu.getTangent(t), f = t * (p.length - 1), k = Math.min(p.length - 2, Math.floor(f)), h = (p[k][2] + (p[k + 1][2] - p[k][2]) * (f - k)) / 2;
    up.push([a.x - d.y * h, a.y + d.x * h]); lo.unshift([a.x + d.y * h, a.y - d.x * h]);
  }
  return prof([...lo, ...up], w, c, pos);
}
const arcBand = (r, a0, a1, th, w, c, pos) => { const o = [], i = []; for (let k = 0; k <= 12; k++) { const a = a0 + ((a1 - a0) * k) / 12; o.push([Math.cos(a) * r, Math.sin(a) * r]); i.unshift([Math.cos(a) * (r - th), Math.sin(a) * (r - th)]); } return prof([...o, ...i], w, c, pos); };
// Cabina con parabrisas inclinado, parantes y vidrios opacos. y = piso de la cabina
function cabina(parent, c, { x = 0, y, z, w, lo, h, d, rake = 0.25, back = 0, light = true, beacon = true, chapa = false }) { // chapa: fondo cerrado, sin vidrio trasero
  const gy = y + lo, top = y + h, a = z - d / 2, b = z + d / 2;
  const g = new THREE.Mesh(prof([[a + 0.04, gy], [b - 0.05, gy], [b - rake - 0.05, top], [a + back + 0.04, top]], w - 0.08, '#fff', [x, 0, 0]), glassMat); parent.add(g);
  const l = [box(w, lo, d, c, [x, y + lo / 2, z], undefined, 0.07), box(w + 0.14, 0.13, d - rake - back + 0.28, c, [x, top + 0.04, z + (back - rake) / 2 + 0.03], undefined, 0.06)];
  for (const s of [-1, 1]) {
    const q = x + s * (w / 2 - 0.045), m = a + d * 0.36;
    l.push(bar([q, gy, b - 0.05], [q, top, b - rake - 0.05], 0.09, c), bar([q, gy, a + 0.05], [q, top, a + back + 0.05], 0.09, c), bar([q, gy, m], [q, top, m + back * 0.5], 0.07, c),
      b0(0.03, 0.05, 0.2, METAL, [x + s * (w / 2 + 0.015), y + lo * 0.8, m + 0.2]), b0(0.02, lo * 0.86, 0.03, DARK, [x + s * (w / 2 + 0.005), y + lo * 0.5, m]));
    if (light) l.push(b0(0.16, 0.11, 0.09, LIGHT, [x + s * w * 0.32, top + 0.15, b - rake + 0.1]));
  }
  if (chapa) l.push(bar([x, gy - 0.02, a + 0.04], [x, top, a + back + 0.04], w - 0.04, c, 0.1), ...[0.25, 0.5, 0.75].map((f) => b0(w * 0.68, 0.06, 0.05, c, [x, gy + (h - lo) * f, a + back * f - 0.02])));
  if (beacon) l.push(cyl(0.11, 0.13, 0.17, '#ff8a1f', [x + w * 0.22, top + 0.18, a + back + 0.25]));
  l.push(bar([x - w * 0.05, gy + 0.03, b - 0.02], [x + w * 0.2, gy + (h - lo) * 0.65, b - rake * 0.65 - 0.02], 0.035, DARK));
  return l;
}

/* ---------- Orugas por recorrido (rueda motriz elevada) ---------- */
const N = 30;
function tracks3(root, x, w, C) { // C: [z, y, r] de cada rueda
  const P = [];
  for (const [z, y, r] of C) for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; P.push([z + Math.cos(a) * r, y + Math.sin(a) * r]); }
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (l) => { const h = []; for (const p of l) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; };
  const H = [...half(P), ...half([...P].reverse())].reverse(), S = [0]; // sentido horario: arriba va hacia adelante
  H.forEach((p, i) => { const q = H[(i + 1) % H.length]; S.push(S[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); });
  const spr = [], g = [];
  for (const s of [-1, 1]) {
    C.forEach(([z, y, r], i) => {
      const k = r - 0.07, l = [cyl(k * 0.86, k * 0.86, w * 0.6, STEEL, [0, 0, 0], Z, 18), cyl(k * 0.45, k * 0.45, w * 0.86, i === 2 ? HAZ : GREY, [0, 0, 0], Z, 12)];
      if (i === 2) for (let j = 0; j < 12; j++) { const a = (j / 12) * Math.PI * 2; l.push(b0(w * 0.32, k * 0.22, k * 0.24, DARK, [0, Math.cos(a) * k * 0.9, Math.sin(a) * k * 0.9], [a, 0, 0])); }
      const m = part(l, root, [s * x, y, z]); m.userData = { side: s, R: r }; spr.push(m);
    });
    const [f, b, t] = C;
    g.push(b0(w * 0.72, 0.13, f[0] - b[0], GREY, [s * x, f[1], (f[0] + b[0]) / 2]), b0(w * 0.55, 0.3, f[0] - b[0] - 0.7, HAZ, [s * x, f[1] + 0.08, (f[0] + b[0]) / 2]), prof([[t[0] - 0.3, f[1] + 0.2], [t[0] + 0.75, f[1] + 0.2], [t[0] + 0.18, t[1] - 0.1], [t[0] - 0.18, t[1] - 0.1]], w * 0.3, GREY, [s * x, 0, 0]));
    for (let i = 0; i < 6; i++) g.push(cyl(0.16, 0.16, w * 0.8, STEEL, [s * x, 0.26, b[0] + 0.55 + (i * (f[0] - b[0] - 1.1)) / 5], Z, 10));
  }
  part(g, root);
  const link = mergeGeometries([b0(w, 0.08, 0.28, RUB, [0, 0, 0]), b0(w + 0.02, 0.1, 0.06, '#454b53', [0, 0.07, 0]), b0(w * 0.25, 0.1, 0.14, '#454b53', [0, -0.07, 0])]);
  const inst = new THREE.InstancedMesh(link, mat, N * 2); inst.castShadow = inst.receiveShadow = true; inst.frustumCulled = false; root.add(inst);
  return { inst, spr, x, H, S, per: S[S.length - 1] };
}
const lk = new THREE.Object3D();
function setTracks3(t, dl, dr) {
  if (t.dl === dl && t.dr === dr) return;
  t.dl = dl; t.dr = dr;
  for (let k = 0; k < 2; k++) for (let i = 0; i < N; i++) {
    const s = ((((k ? dr : dl) + (i * t.per) / N) % t.per) + t.per) % t.per; let j = 0; while (t.S[j + 1] < s) j++;
    const p = t.H[j], q = t.H[(j + 1) % t.H.length], f = (s - t.S[j]) / (t.S[j + 1] - t.S[j]);
    lk.position.set(k ? t.x : -t.x, p[1] + (q[1] - p[1]) * f, p[0] + (q[0] - p[0]) * f); lk.rotation.set(Math.atan2(p[1] - q[1], q[0] - p[0]), 0, 0); lk.updateMatrix(); t.inst.setMatrixAt(k * N + i, lk.matrix);
  }
  t.inst.instanceMatrix.needsUpdate = true;
  t.spr.forEach((w) => { w.rotation.x = (w.userData.side > 0 ? dr : dl) / w.userData.R; });
}

export const moveTracks = (m, dl, dr) => (m.tracks.H ? setTracks3(m.tracks, dl, dr) : setTracks(m, dl, dr));

/* ---------- Excavadora ---------- */
export function excavator() {
  const root = new THREE.Group(), c = '#ffb514', H = [];
  const tr = tracks(root, 1.25, 4.1, 0.98, 0.75);
  part([box(1.7, 0.42, 1.9, GREY, [0, 0.82, 0]), cyl(0.95, 0.95, 0.16, DARK, [0, 1.08, 0], undefined, 24), cyl(0.8, 0.8, 0.26, STEEL, [0, 1.14, 0], undefined, 24), ...[-1, 1].flatMap((s) => [bar([s * 0.5, 0.82, 0.55], [s * 1.22, 0.56, 0.75], 0.42, GREY, 0.24), bar([s * 0.5, 0.82, -0.55], [s * 1.22, 0.56, -0.75], 0.42, GREY, 0.24), b0(0.3, 0.06, 0.6, DARK, [s * 1.73, 0.55, 0]), ...[-0.2, 0.2].map((z) => b0(0.34, 0.07, 0.07, DARK, [s * 1.55, 0.52, z]))])], root);
  const turret = new THREE.Group(); turret.position.y = 1.2; root.add(turret);
  const cw = [[1.36, -1.2]]; for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; cw.push([Math.cos(a) * 1.36, -1.45 - Math.sin(a) * 0.72]); } cw.push([-1.36, -1.2]);
  part([box(2.7, 0.26, 2.7, DARK, [0, 0.16, -0.1], undefined, 0.06), plan(cw, 0.95, c, [0, 0.72, 0]), plan(cw.map(([x, z]) => [x * 1.006, z * 1.004]), 0.16, DARK, [0, 0.34, 0]),
    // capó del motor y costado derecho más bajo
    prof([[-1.25, 0.28], [0.1, 0.28], [0.1, 0.95], [-0.15, 1.16], [-1.25, 1.24]], 1.3, c, [-0.695, 0, 0]), prof([[-1.25, 0.28], [-0.55, 0.28], [-0.55, 1.1], [-1.25, 1.24]], 1.42, c, [0.64, 0, 0]), box(0.62, 0.5, 1.05, c, [-1.02, 0.52, 0.65], undefined, 0.08),
    ...[0, 1, 2, 3].map((i) => b0(0.04, 0.05, 0.9, DARK, [-1.35, 0.55 + i * 0.13, -0.65])), b0(0.9, 0.04, 0.6, DARK, [-0.72, 1.215, -0.75]), ...exhaust(0.35, 1.2, -0.95, 0.5), ...rail(-1.28, -0.2, -1.2, -0.1, 1.18),
    ...[-0.68, -0.12].map((x) => prof([[0.45, 0.25], [1.25, 0.25], [1.1, 0.95], [0.75, 0.95]], 0.1, c, [x, 0, 0])), b0(0.2, 0.3, 0.07, DARK, [1.55, 1.5, 1.2]), bar([1.28, 1.5, 1.06], [1.55, 1.5, 1.2], 0.045, DARK),
    ...[-1, 1].flatMap((s) => [b0(0.34, 0.2, 0.08, DARK, [s * 0.72, 0.95, -2.03]), b0(0.24, 0.12, 0.08, '#e8453c', [s * 0.72, 0.95, -2.06])]),
    ...cabina(turret, c, { x: 0.83, y: 0.28, z: 0.42, w: 1.02, lo: 0.62, h: 1.75, d: 1.75, rake: 0.3, back: 0.05 })], turret);
  const boom = part([band([[-0.05, 0, 0.42], [1, 0.52, 0.6], [2, 0.86, 0.66], [3.1, 0.6, 0.54], [4.5, 0, 0.36]], 0.44, c), cyl(0.27, 0.27, 0.6, DARK, [0, 0, 0], Z, 14), cyl(0.24, 0.24, 0.56, DARK, [0, 0, 4.5], Z, 14), band([[0.5, 0.62, 0.05], [1.4, 1.08, 0.05], [2.2, 1.24, 0.05], [3.2, 0.95, 0.05]], 0.07, RUB, [0.12, 0, 0]), band([[0.5, 0.62, 0.05], [1.4, 1.08, 0.05], [2.2, 1.24, 0.05], [3.2, 0.95, 0.05]], 0.07, RUB, [-0.12, 0, 0]),
    ...[-1, 1].flatMap((s) => [b0(0.16, 0.24, 0.2, DARK, [s * 0.28, 0.75, 2.6]), b0(0.12, 0.18, 0.06, LIGHT, [s * 0.28, 0.75, 2.71])]), ...[-1, 1].map((s) => prof([[1.7, 1.1], [2.2, 1.1], [2.05, 1.42], [1.85, 1.42]], 0.06, c, [s * 0.14, 0, 0]))], turret, [-0.4, 0.8, 0.9]);
  const stick = part([prof([[-0.92, 0.3], [-0.84, 0.5], [-0.6, 0.5], [0.4, 0.3], [3.45, 0.15], [3.66, 0], [3.45, -0.14], [0.5, -0.2], [0, -0.26], [-0.3, -0.08]], 0.36, c), cyl(0.17, 0.17, 0.5, DARK, [0, 0, 3.5], Z, 12), ...[-1, 1].map((q) => bar([q * 0.12, 0.34, 0.5], [q * 0.12, 0.2, 3], 0.06, RUB))], boom, [0, 0, 4.5]);
  const shell = [[0.02, -0.52, 0.09], [-0.16, -0.1, 0.09], [-0.02, 0.32, 0.1], [0.42, 0.56, 0.1], [1.05, 0.46, 0.09]], side = [[0.02, -0.52], [-0.16, -0.1], [-0.02, 0.32], [0.2, 0.5], [0.42, 0.56], [1.05, 0.46], [0.75, -0.1], [0.35, -0.5]];
  const bucket = part([band(shell, 1.4, GREY), prof(side, 0.08, '#6b747d', [0.7, 0, 0]), prof(side, 0.08, '#6b747d', [-0.7, 0, 0]), b0(1.5, 0.12, 0.2, DARK, [0, 0.46, 1.03]), ...[-0.6, -0.3, 0, 0.3, 0.6].map((x) => prof([[1.05, 0.52], [1.4, 0.43], [1.05, 0.38]], 0.13, METAL, [x, 0, 0])), ...[-0.23, 0.23].map((x) => prof([[-0.5, 0.42], [-0.5, 0.24], [-0.16, -0.16], [0.12, -0.18], [0.1, 0.4]], 0.09, DARK, [x, 0, 0]))], stick, [0, 0, 3.5]);
  const dirt = part([ball(0.66, '#8f5f38', [0, 0, 0], 9), ball(0.4, '#7a4f2d', [0.35, -0.2, 0.15], 7), ball(0.36, '#a06c42', [-0.35, -0.25, -0.1], 7)], bucket, [0, -0.12, 0.45]);
  const cas = cascotes([[-0.32, -0.05, 0, 0.5, 0.72], [0.36, 0.05, 0.1, 2.1, 0.66]], bucket, [0, -0.12, 0.45]);
  hyd(H, turret, [-0.74, 0.35, 1.35], boom, [-0.34, 0.62, 1.75], 0.11, 1.3); hyd(H, turret, [-0.06, 0.35, 1.35], boom, [0.34, 0.62, 1.75], 0.11, 1.3);
  hyd(H, boom, [0, 1.3, 1.95], stick, [0, 0.4, -0.76], 0.12, 1.9); hyd(H, stick, [0, 0.42, 0.7], bucket, [0, 0.32, -0.42], 0.1, 1.75);
  const m = { root, turret, boom, stick, bucket, dirt, cas, L1: 4.5, L2: 3.5, tracks: tr, hyd: H }; setTracks(m, 0, 0); return m;
}

/* ---------- Topadora ---------- */
export function dozer() {
  const root = new THREE.Group(), c = '#ff7a1a', y = '#f2c14e', H = [];
  const tr = tracks3(root, 1.35, 0.8, [[1.7, 0.47, 0.4], [-1.85, 0.47, 0.4], [-0.95, 1.38, 0.44]]);
  part([box(1.7, 0.62, 3.9, DARK, [0, 0.98, 0], undefined, 0.08),
    prof([[-0.1, 1.2], [2.35, 1.0], [2.42, 1.85], [2.25, 1.98], [-0.1, 2.17]], 1.16, c), ...grille(0.95, 0.72, 0, 1.45, 2.42, 7), ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => b0(0.04, 0.42, 0.07, DARK, [s * 0.585, 1.6, 0.6 + i * 0.22]))),
    ...exhaust(0.3, 2.05, 1.25, 0.85), cyl(0.12, 0.12, 0.4, DARK, [-0.3, 2.22, 1.3], undefined, 10), ...lights(0.36, 2.1, 2.1), b0(2.0, 0.5, 1.8, c, [0, 1.52, -0.95]), prof([[-2.35, 1.35], [-1.7, 1.35], [-1.7, 2.35], [-2.05, 2.35], [-2.35, 2.1]], 1.7, c), b0(1.2, 0.05, 0.06, DARK, [0, 1.85, -2.37]),
    ...cabina(root, c, { y: 1.78, z: -0.85, w: 1.6, lo: 0.5, h: 1.72, d: 1.7, rake: 0.22, back: 0.12 }), ...[-1, 1].flatMap((s) => [b0(0.98, 0.07, 1.9, c, [s * 1.25, 1.98, -0.85]), b0(0.06, 0.16, 1.9, c, [s * 1.73, 1.95, -0.85]), cyl(0.14, 0.14, 0.7, STEEL, [s * 1.62, 0.42, 0], Z, 12), cyl(0.31, 0.31, 0.06, GREY, [s * 1.66, 0.42, 0], Z, 14), b0(0.26, 0.16, 0.08, '#e8453c', [s * 0.62, 2.05, -2.33]), bar([s * 0.26, 1.55, -2.3], [s * 0.26, 1.2, -3.0], 0.16, DARK), bar([s * 1.72, 1.98, -0.2], [s * 1.72, 2.4, -0.2], 0.05, HAZ), bar([s * 1.72, 2.4, -0.2], [s * 1.72, 2.4, -1.6], 0.05, HAZ), bar([s * 1.72, 1.98, -1.6], [s * 1.72, 2.4, -1.6], 0.05, HAZ)]),
    // escarificador de un diente
    b0(0.9, 0.4, 0.5, GREY, [0, 1.0, -2.2]), bar([0.4, 1.0, -2.2], [0.3, 1.1, -3.0], 0.2, y), bar([-0.4, 1.0, -2.2], [-0.3, 1.1, -3.0], 0.2, y), b0(0.95, 0.36, 0.36, y, [0, 1.1, -3.05]), prof([[-3.2, 1.35], [-2.92, 1.35], [-2.9, 0.55], [-2.68, 0.15], [-2.95, 0.3], [-3.18, 0.65]], 0.16, DARK)], root);
  const sh = [[3.14, 0.04, 0.12], [2.86, 0.36, 0.14], [2.76, 0.78, 0.14], [2.84, 1.18, 0.14], [3.08, 1.52, 0.12]], ed = [[3.14, 0.02], [2.86, 0.32], [2.74, 0.78], [2.82, 1.2], [3.06, 1.54], [3.2, 1.4], [3.24, 0.1]];
  const blade = part([band(sh, 4.6, y), b0(4.66, 0.18, 0.1, METAL, [0, 0.08, 3.16], [-0.6, 0, 0]), ...[-1, 1].flatMap((s) => [prof(ed, 0.1, '#d19f2d', [s * 2.3, 0, 0]), bar([s * 1.98, 0.42, 0], [s * 1.98, 0.42, 2.8], 0.22, c, 0.3), cyl(0.26, 0.26, 0.42, STEEL, [s * 1.92, 0.42, 0], Z, 12), bar([s * 1.98, 0.5, 1.5], [s * 1.7, 1.15, 2.78], 0.13, GREY)]), ...[-1.5, -0.5, 0.5, 1.5].map((x) => band([[2.76, 0.3, 0.1], [2.62, 0.78, 0.1], [2.74, 1.25, 0.1]], 0.12, '#d19f2d', [x, 0, 0], 8)), b0(4.3, 0.14, 0.2, '#d19f2d', [0, 0.78, 2.62])], root);
  const heap = part([ball(1, '#8f5f38', [0, 0, 0]), ball(0.45, '#7a4f2d', [0.5, 0.45, 0.1], 8), ball(0.4, '#a06c42', [-0.5, 0.45, 0.2], 8)], blade, [0, 0.2, 3.6]);
  part([-1, 1].map((s) => b0(0.24, 0.24, 0.3, GREY, [s * 0.65, 1.88, 1.2])), root);
  for (const s of [-1, 1]) hyd(H, root, [s * 0.7, 1.88, 1.2], blade, [s * 0.7, 0.8, 2.62], 0.09, 1.1);
  setTracks3(tr, 0, 0);
  // La pala sube girando sobre los pernos de los brazos (y: altura del filo)
  const lift = (h) => { const a = Math.asin(h / 3.1); blade.rotation.x = -a; blade.position.set(0, 0.42 * (1 - Math.cos(a)), 0.42 * Math.sin(a)); };
  return { root, blade, lift, heap, tracks: tr, hyd: H };
}

/* ---------- Camiones ---------- */
export const TW = [[1.25, 2.1], [-1.25, 2.1], [1.25, -1], [-1.25, -1], [1.25, -2.5], [-1.25, -2.5]];
export function truck(root, c, r, roof, chapas) { // chapas: guardabarros colgantes atrás; chasis, cabina atrás y trompa adelante
  return [b0(0.24, 0.32, 6.5, DARK, [0.5, 1, -0.15]), b0(0.24, 0.32, 6.5, DARK, [-0.5, 1, -0.15]), ...[-2.8, -1.7, -0.4, 0.9].map((z) => b0(1, 0.2, 0.2, GREY, [0, 1, z])), ...[2.1, -1, -2.5].map((z) => cyl(0.12, 0.12, 2.36, GREY, [0, r, z], Z, 8)), cyl(0.12, 0.12, 3, GREY, [0, 0.9, -0.3], X, 8),
    ...cabina(root, c, { y: 1.12, z: 1.92, w: 2.3, lo: 0.85, h: 1.85, d: 1.24, rake: 0.3, light: roof, beacon: roof, chapa: true }),
    // trompa
    prof([[2.45, 0.95], [3.42, 0.95], [3.46, 1.72], [3.3, 1.86], [2.45, 2.02]], 1.7, c), b0(1.5, 0.82, 0.08, METAL, [0, 1.33, 3.45]), b0(1.36, 0.7, 0.1, DARK, [0, 1.33, 3.455]), ...[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((i) => b0(0.05, 0.7, 0.05, METAL, [i * 0.12, 1.33, 3.5])), b0(1.76, 0.04, 0.9, DARK, [0, 1.1, 2.98]),
    box(2.7, 0.36, 0.32, METAL, [0, 0.72, 3.5], undefined, 0.08), b0(0.62, 0.17, 0.04, '#ffffff', [0, 0.72, 3.67]),
    ...[-1, 1].flatMap((s) => [arcBand(r + 0.24, 0.12, Math.PI - 0.12, 0.07, 0.66, c, [s * 1.24, r, 2.1]), b0(0.5, 0.44, 0.34, c, [s * 1.07, 1.12, 3.24]), b0(0.24, 0.34, 0.5, DARK, [s * 0.5, 0.82, 3.24]), b0(0.36, 0.32, 0.1, DARK, [s * 1.06, 1.12, 3.4]), cyl(0.12, 0.12, 0.1, LIGHT, [s * 1.08, 1.12, 3.46], X, 12), b0(0.12, 0.1, 0.06, '#ff8a1f', [s * 1.32, 1.12, 3.42]),
      bar([s * 1.15, 2.5, 2.35], [s * 1.5, 2.5, 2.5], 0.04, DARK), b0(0.24, 0.52, 0.1, DARK, [s * 1.6, 2.4, 2.5]), ...(chapas ? [b0(0.6, 0.5, 0.05, DARK, [s * 1.25, 0.8, -3.42])] : [b0(1.0, 0.24, 0.12, DARK, [s * 0.5, 1.0, -3.42]), b0(0.14, 0.1, 0.08, '#ff8a1f', [s * 0.56, 1.02, -3.46])]), b0(0.26, 0.14, 0.08, '#e8453c', [s * 0.8, 1.02, -3.44]), cyl(0.08, 0.08, 1.5, METAL, [s * 1.27, 2.2, 1.5], undefined, 10), cyl(0.12, 0.12, 0.8, STEEL, [s * 1.27, 2.0, 1.5], undefined, 10)]),
    // tanque y caja de batería, tomados del chasis
    cyl(0.33, 0.33, 0.95, METAL, [1.12, 0.92, 0.5], X, 18), b0(0.5, 0.46, 0.8, DARK, [-1.12, 0.95, 0.5]), b0(0.54, 0.05, 0.84, GREY, [-1.12, 1.19, 0.5]), ...[0.22, 0.78].flatMap((z) => [cyl(0.35, 0.35, 0.07, GREY, [1.12, 0.92, z], X, 18), b0(0.4, 0.12, 0.09, GREY, [0.74, 0.96, z]), b0(0.4, 0.12, 0.09, GREY, [-0.74, 0.96, z])]), cyl(0.09, 0.09, 0.08, DARK, [1.2, 1.26, 0.36], undefined, 10)];
}
export function dumper() {
  const root = new THREE.Group(), c = '#2f9be8', y = '#ffc928', y2 = '#e0a90f', H = [];
  const w = wheels(root, 0.66, 0.6, TW); part(truck(root, c, 0.66, false, false), root);
  // El frente termina antes de la cabina y la visera pasa por encima, sin tocarla
  const top = [[-0.5, 0.95], [0.6, 1.2], [3.5, 1.42], [3.98, 1.72]], S = [[3.7, 0], [0.8, 0], [-0.45, 0.42], ...top];
  const yt = (z) => { for (let i = 0; i < 3; i++) if (z <= top[i + 1][0]) return top[i][1] + ((z - top[i][0]) / (top[i + 1][0] - top[i][0])) * (top[i + 1][1] - top[i][1]); return 1.7; };
  const bed = part([prof([[3.72, -0.08], [0.78, -0.08], [-0.48, 0.34], [-0.45, 0.46], [0.8, 0.06], [3.72, 0.06]], 2.8, y), prof([[3.6, -0.08], [3.74, -0.08], [4.06, 1.74], [4.95, 1.853], [4.95, 1.98], [3.95, 1.86]], 2.8, y),
    ...[-1, 1].flatMap((s) => [prof(S, 0.1, y, [s * 1.4, 0, 0]), ...top.slice(1).map((p, i) => bar([s * 1.43, top[i][1], top[i][0]], [s * 1.43, p[1], p[0]], 0.2, y2, 0.15)), bar([s * 1.43, 1.76, 3.94], [s * 1.405, 1.925, 4.95], 0.14, y2), ...[0.3, 1.0, 1.7, 2.4, 3.1].map((z) => bar([s * 1.49, z < 0.8 ? 0.16 : 0, z], [s * 1.49, yt(z) - 0.05, z], 0.13, y2)), b0(0.18, 0.24, 3.0, DARK, [s * 0.5, -0.2, 2.1])]),
    ...[-0.9, -0.3, 0.3, 0.9].map((x) => bar([x, 0, 3.76], [x, 1.66, 4.05], 0.08, y2)), ...[-0.9, 0, 0.9].map((x) => bar([x, 1.92, 4.2], [x, 2.005, 4.9], 0.1, y2)), ...[1.4, 2.4, 3.4].map((z) => b0(1.6, 0.1, 0.12, y2, [0, -0.12, z]))], root, [0, 1.5, -3.0]);
  const heap = part([ball(1, '#8f5f38', [0, 0, 0]), ball(0.4, '#7a4f2d', [0.3, 0.65, 0.35], 8), ball(0.36, '#a06c42', [-0.35, 0.65, -0.3], 8)], bed, [0, 0.06, 1.9]);
  const cas = cascotes([[-0.62, 0.4, -1.1, 0.4, 0.95], [0.62, 0.4, 0.05, 1.9, 0.95], [-0.6, 0.4, 1.15, 2.8, 0.9], [0.62, 0.4, -1.1, 4, 0.9], [-0.62, 0.4, 0.05, 5.2, 0.95], [0.62, 0.4, 1.15, 0.9, 0.9], [-0.1, 1.05, -0.55, 2.4, 0.95], [0.1, 1.05, 0.6, 5.6, 0.9]], bed, [0, 0.06, 1.9]);
  { const q = heap.geometry.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) < 0) q.setY(i, 0); } // base plana: no asoma por debajo de la caja
  part([b0(1.0, 0.16, 0.34, GREY, [0, 1.06, -1.9])], root); part([b0(1.1, 0.16, 0.24, DARK, [0, -0.16, 2.9])], bed);
  hyd(H, root, [0, 1.12, -1.9], bed, [0, -0.3, 2.9], 0.15, 1.5);
  return { root, wheels: w, wheelR: 0.66, steerN: 2, bed, heap, cas, hyd: H };
}
export function mixer() {
  const root = new THREE.Group(), c = '#e8453c', W = '#f6f6f6';
  const w = wheels(root, 0.75, 0.6, TW), hop = [];
  const U = (R, t) => { const o = [], i = []; for (let k = 0; k <= 12; k++) { const a = Math.PI + (k / 12) * Math.PI; o.push([Math.cos(a) * R, Math.sin(a) * R]); i.unshift([Math.cos(a) * (R - t), Math.sin(a) * (R - t)]); } return [...o, ...i]; };
  hop.push(cyl(0.68, 0.3, 0.62, c, [0, 4.12, -3.2], undefined, 16), cyl(0.58, 0.58, 0.02, DARK, [0, 4.44, -3.2], undefined, 16), cyl(0.31, 0.22, 0.56, METAL, [0, 3.62, -3.24], [-0.2, 0, 0], 14));
  part([...truck(root, c, 0.75, true, true), ...hop, prof([[0.75, 1.15], [1.05, 1.15], [1.05, 2.1], [0.85, 2.3]], 1.5, GREY), cyl(0.3, 0.3, 1.9, W, [0, 1.42, 0.62], Z, 14),
    ...[-1, 1].flatMap((s) => [bar([s * 0.8, 1.1, -2.6], [s * 0.78, 3.0, -2.62], 0.16, GREY), bar([s * 0.8, 1.1, -3.25], [s * 0.76, 3.9, -3.2], 0.14, GREY), bar([s * 0.76, 3.9, -3.2], [s * 0.5, 4.2, -3.2], 0.12, GREY), bar([s * 0.5, 1.08, -1.75], [s * 1.2, 1.42, -1.75], 0.09, GREY), bar([s * 0.5, 1.1, -0.04], [s * 1.2, 1.02, -0.04], 0.09, GREY), arcBand(1.02, 0.25, Math.PI - 0.9, 0.06, 0.64, c, [s * 1.25, 0.75, -1]), arcBand(1.02, 0.9, Math.PI - 0.2, 0.06, 0.64, c, [s * 1.25, 0.75, -2.5])]), b0(1.6, 0.2, 0.3, GREY, [0, 2.0, -2.62]), b0(2.2, 0.2, 0.1, DARK, [0, 0.86, -3.44]), bar([0, 2.0, -2.62], [0, 2.62, -3.32], 0.16, GREY), cyl(0.2, 0.2, 0.36, DARK, [0, 2.6, -3.35], undefined, 14),
    // escalera por fuera de la estructura, tomada con dos soportes
    ...[0.98, 1.32].map((x) => b0(0.07, 3.3, 0.07, METAL, [x, 2.35, -3.56])), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => b0(0.34, 0.05, 0.05, METAL, [1.15, 0.86 + i * 0.32, -3.56])), ...[1.9, 3.5].map((y) => bar([0.78, y, -3.22], [0.98, y, -3.56], 0.07, GREY)), ...stripes(2.2, 0.72, -3.48, 8)], root);
  const tilt = new THREE.Group(); tilt.position.set(0, 2.66, -0.85); tilt.rotation.x = 0.25; root.add(tilt);
  // tambor en pera con dos espirales pintadas (superficie lisa)
  const P = [[-2.4, 0.6], [-2.2, 0.62], [-1.7, 0.82], [-1.1, 1.08], [-0.5, 1.28], [0.1, 1.38], [0.6, 1.36], [1.05, 1.2], [1.4, 0.95], [1.65, 0.62], [1.75, 0.02]];
  const F = []; for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 4; k++) { const f = k / 4; F.push([P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]); } F.push(P[P.length - 1]);
  const skin = surf(F, 40, (x) => x * 1.9, (k) => (k % 20 < 3 ? c : W)); skin.applyMatrix4(new THREE.Matrix4().makeRotationY(-Math.PI / 2));
  const drum = part([skin, cyl(1.42, 1.42, 0.12, STEEL, [0, 0, 0.1], X, 30), cyl(0.5, 0.5, 0.06, DARK, [0, 0, -2.4], X, 16)], tilt);
  const chute = part([sect(U(0.36, 0.07), 1, METAL, [0, 0.2, 0.5]), sect(U(0.4, 0.05), 0.03, STEEL, [0, 0.2, 0.2]), sect(U(0.4, 0.05), 0.03, STEEL, [0, 0.2, 0.75])], root, [0, 2.75, -3.35]);
  return { root, wheels: w, wheelR: 0.75, steerN: 2, drum, chute };
}

/* ---------- Grúa móvil ---------- */
export function crane() {
  const root = new THREE.Group(), c = '#ffd21f', H = [];
  const w = wheels(root, 0.78, 0.6, [[1.35, 2.5], [-1.35, 2.5], [1.35, 0.9], [-1.35, 0.9], [1.35, -1.5], [-1.35, -1.5], [1.35, -3.1], [-1.35, -3.1]], '#ff8f6b');
  part([box(2.0, 0.55, 8.0, c, [0, 1.15, -0.1]), b0(2.9, 0.09, 5.9, DARK, [0, 1.66, -1.0]), b0(3.0, 0.16, 5.9, c, [0, 1.56, -1.0]), box(2.2, 0.62, 0.9, c, [0, 1.62, 2.42], undefined, 0.08), ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => b0(0.05, 0.05, 0.6, DARK, [s * 1.1, 1.7 + i * 0.09, 2.42]))), b0(1.2, 0.04, 0.5, DARK, [0, 1.94, 2.42]), ...cabina(root, c, { y: 0.62, z: 3.55, w: 2.7, lo: 0.78, h: 1.62, d: 1.35, rake: 0.32, back: 0.05 }), box(2.74, 0.3, 0.2, DARK, [0, 0.62, 4.2], undefined, 0.05), ...lights(1.0, 0.98, 4.23), ...stripes(1.2, 0.98, 4.2, 6),
    ...[-1, 1].flatMap((s) => [bar([s * 1.35, 1.9, 4.0], [s * 1.62, 1.95, 4.2], 0.04, DARK), b0(0.24, 0.42, 0.1, DARK, [s * 1.7, 1.8, 4.2]), ...[2.5, 0.9, -1.5, -3.1].map((z) => arcBand(0.95, 0.5, Math.PI - 0.5, 0.06, 0.62, DARK, [s * 1.35, 0.78, z]))]), ...stripes(2.4, 1.1, -4.12, 10), ...lights(0.95, 1.38, -4.08, -1, '#e8453c'), cyl(0.95, 0.95, 0.24, DARK, [0, 1.72, -0.8], undefined, 24), ...steps3(1.42, 0.62, 0, -0.3, 2, 0.2, 0.5)], root);
  // estabilizadores: la viga sale y el gato baja
  const legs = [-0.3, -4.05].flatMap((z) => [-1, 1].map((s) => { const g = new THREE.Group(); g.position.z = z; root.add(g); part([b0(1.7, 0.26, 0.28, GREY, [s * 0.75, 1.2, 0]), b0(0.32, 0.7, 0.34, HAZ, [s * 1.62, 1.12, 0])], g); const j = part([cyl(0.09, 0.09, 0.95, '#dfe5ea', [0, 0.5, 0], undefined, 10), cyl(0.36, 0.42, 0.09, DARK, [0, 0.045, 0], undefined, 16)], g, [s * 1.62, 0, 0]); return { g, j, s }; }));
  const outrig = (t) => legs.forEach((l) => { l.g.position.x = l.s * 0.95 * Math.min(1, t * 1.6); l.j.position.y = 0.55 * (1 - Math.max(0, t * 1.6 - 0.6)); });
  const turret = new THREE.Group(); turret.position.set(0, 1.65, -0.8); root.add(turret);
  const cw = [[1.25, -1.5]]; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; cw.push([Math.cos(a) * 1.25, -1.9 - Math.sin(a) * 0.55]); } cw.push([-1.25, -1.5]);
  part([b0(2.2, 0.2, 2.9, DARK, [0, 0.24, -0.2]), ...[-0.52, 0.52].map((x) => prof([[0.6, 0.3], [-1.5, 0.3], [-1.35, 1.6], [-0.75, 1.75], [0.1, 0.9]], 0.16, c, [x, 0, 0])), plan(cw, 0.42, DARK, [0, 0.52, 0]), plan(cw, 0.42, '#454b53', [0, 0.94, 0]), cyl(0.34, 0.34, 0.8, '#30343a', [0, 0.72, -1.05], Z, 16), ...cabina(turret, c, { x: 1.12, y: 0.24, z: 0.45, w: 0.92, lo: 0.5, h: 1.5, d: 1.45, rake: 0.4, light: false })], turret);
  // sección redondeada abajo, como las plumas reales
  const sec = (a, h) => [[-a, h], [a, h], [a, -h * 0.35], [a * 0.6, -h * 0.85], [0, -h], [-a * 0.6, -h * 0.85], [-a, -h * 0.35]];
  const boom = part([sect(sec(0.4, 0.46), 7, c, [0, 0, 3.4]), cyl(0.36, 0.36, 1, DARK, [0, 0, 0], Z, 14), sect(sec(0.46, 0.52), 0.22, DARK, [0, 0, 6.85]), sect(sec(0.44, 0.5), 0.14, STEEL, [0, 0, 3]), b0(0.84, 0.18, 2.4, '#22262b', [0, 0.2, 4.9])], turret, [0, 1.4, -0.9]);
  const mid = part([sect(sec(0.32, 0.38), 1, '#ffe267', [0, 0, -0.5])], boom), midCap = part([sect(sec(0.37, 0.43), 0.16, DARK, [0, 0, 0])], boom);
  const inner = part([sect(sec(0.25, 0.3), 7, '#fff0a0', [0, 0, -3.5])], boom), head = part([prof([[-0.35, 0.34], [0.2, 0.34], [0.3, 0.1], [0.12, -0.5], [-0.12, -0.5], [-0.35, -0.3]], 0.52, '#e8453c'), cyl(0.24, 0.24, 0.62, DARK, [0, -0.32, 0.02], Z, 14), cyl(0.2, 0.2, 0.62, DARK, [0, 0.3, -0.05], Z, 14)], boom);
  const extend = (L) => { const M = 6.9 + (L - 6.9) * 0.5; mid.position.z = M; mid.scale.z = M - 5; midCap.position.z = M; inner.position.z = L; inner.scale.z = (L - M + 1) / 7; head.position.z = L; };
  hyd(H, turret, [0, 0.4, 0.1], boom, [0, -0.42, 3], 0.2, 2.0); extend(15); outrig(0);
  return { root, wheels: w, wheelR: 0.78, steerN: 4, turret, boom, inner, extend, outrig, hyd: H };
}

/* ---------- Grúa torre ---------- */
export const tower = () => tower1({
  cab: (g) => [...cabina(g, '#e8453c', { x: 1.5, y: -1.95, z: 1.0, w: 1.15, lo: 0.55, h: 1.75, d: 1.5, rake: 0.3, light: false }), bar([1.5, -0.2, 0.4], [0.7, 0.3, 0.3], 0.14, '#ffb514'), bar([1.5, -0.2, 1.3], [0.7, 0.3, 0.7], 0.14, '#ffb514'), b0(1.0, 0.07, 1.4, STEEL, [1.2, -2.0, -0.4]), ...[-1.05, -0.4].map((z) => bar([1.66, -2.0, z], [1.66, -1.35, z], 0.05, HAZ)), bar([1.66, -1.35, -1.07], [1.66, -1.35, 0.27], 0.05, HAZ), bar([0.74, -2.0, -1.05], [0.74, -1.35, -1.05], 0.05, HAZ), bar([0.72, -1.35, -1.05], [1.68, -1.35, -1.05], 0.05, HAZ)],
  weights: [0, 1, 2, 3].flatMap((i) => [box(1.5, 2.3, 0.46, i % 2 ? '#c3c8cc' : '#aeb5bb', [0, -1.05, -6.6 - i * 0.52], undefined, 0.05), ...[-0.5, 0.5].map((x) => b0(0.1, 0.5, 0.12, DARK, [x, 0.25, -6.6 - i * 0.52]))]),
});

/* ---------- Aplanadora articulada ---------- */
export function roller() {
  const root = new THREE.Group(), c = '#35b56a', nubs = [];
  const w = wheels(root, 1.0, 0.72, [[1.08, -1.5], [-1.08, -1.5]]);
  for (let i = 0; i < 16; i++) for (let k = 0; k < 6; k++) { const a = ((i + (k % 2) * 0.5) / 16) * Math.PI * 2; nubs.push(b0(0.2, 0.08, 0.16, STEEL, [(k - 2.5) * 0.45, Math.cos(a) * 0.95, Math.sin(a) * 0.95], [a, 0, 0])); }
  const front = new THREE.Group(); front.position.z = 0.25; root.add(front); // gira al doblar
  const drum = part([cyl(0.94, 0.94, 2.7, METAL, [0, 0, 0], Z, 28), cyl(0.6, 0.6, 2.74, GREY, [0, 0, 0], Z, 16), b0(2.78, 0.16, 0.9, DARK, [0, 0, 0]), b0(2.78, 0.9, 0.16, DARK, [0, 0, 0]), ...nubs], front, [0, 0.95, 1.6]);
  part([...[-1, 1].flatMap((s) => [prof([[0.25, 0.75], [2.75, 0.75], [2.75, 1.1], [1.9, 1.32], [0.25, 1.32]], 0.2, c, [s * 1.52, 0, 0]), cyl(0.3, 0.3, 0.12, DARK, [s * 1.66, 0.95, 1.6], Z, 14)]), b0(3.24, 0.5, 0.24, c, [0, 1.02, 0.38]), b0(3.24, 0.32, 0.2, c, [0, 0.92, 2.8]), ...stripes(3, 0.92, 2.92, 10), b0(2.6, 0.06, 0.12, DARK, [0, 0.95, 2.66]), prof([[-0.35, 0.8], [0.3, 0.8], [0.3, 1.15], [-0.35, 1.05]], 0.6, GREY)], front);
  part([cyl(0.2, 0.2, 0.95, DARK, [0, 1.0, 0.0], undefined, 14), b0(0.8, 0.4, 0.5, GREY, [0, 0.95, -0.35]), box(1.3, 0.5, 2.6, DARK, [0, 1.0, -1.6], undefined, 0.06),
    prof([[-3.05, 0.95], [-1.45, 0.95], [-1.45, 2.05], [-2.2, 1.98], [-2.95, 1.6]], 1.4, c), ...grille(1.05, 0.5, 0, 1.25, -3.04, 6), ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => b0(0.04, 0.4, 0.08, DARK, [s * 0.705, 1.5, -2.6 + i * 0.22]))), ...exhaust(0.4, 1.95, -1.9, 0.7),
    box(1.75, 0.16, 1.45, c, [0, 1.62, -0.72], undefined, 0.05), ...[-1, 1].flatMap((s) => [arcBand(1.16, 0.45, Math.PI - 0.7, 0.07, 0.76, c, [s * 1.08, 1.0, -1.5]), ...steps3(s * 1.0, 0.75, -0.1, 0, 3, 0.3, 0.32), ...[-0.24, 0.04].map((z) => b0(0.06, 0.92, 0.05, DARK, [s * 0.86, 1.14, z])), b0(0.24, 0.16, 0.08, '#e8453c', [s * 0.5, 1.68, -2.9]), bar([s * 0.8, 1.7, -0.1], [s * 0.8, 3.5, -0.2], 0.1, DARK), bar([s * 0.8, 1.7, -1.4], [s * 0.8, 3.5, -1.3], 0.1, DARK), b0(0.36, 0.24, 0.1, DARK, [s * 0.55, 3.38, 0.08]), b0(0.26, 0.16, 0.1, LIGHT, [s * 0.55, 3.38, 0.11]), bar([s * 0.8, 2.35, -0.12], [s * 0.8, 2.35, -1.36], 0.06, HAZ)]),
    box(2.05, 0.14, 1.85, c, [0, 3.56, -0.72], undefined, 0.06), cyl(0.12, 0.14, 0.18, '#ff8a1f', [0.5, 3.72, -1.2]), box(0.62, 0.16, 0.55, DARK, [0, 2.02, -0.98], undefined, 0.06), box(0.62, 0.65, 0.14, DARK, [0, 2.35, -1.24], undefined, 0.06), b0(0.3, 0.3, 0.3, GREY, [0, 1.82, -0.98]),
    prof([[-0.3, 1.7], [-0.02, 1.7], [-0.02, 2.2], [-0.2, 2.35]], 0.7, c), bar([0, 2.25, -0.2], [0, 2.45, -0.45], 0.06, DARK), cyl(0.2, 0.2, 0.05, DARK, [0, 2.47, -0.47], [-0.7, 0, 0], 16)], root);
  return { root, wheels: w, wheelR: 1.0, steerN: 0, front, drum, drumR: 0.95 };
}

/* ---------- Asfaltadora y planta de asfalto (solo en la misión del puente) ---------- */
export const ASFALTO = '#2f3338';
export function paver() {
  const root = new THREE.Group(), c = '#17a9a4', c2 = '#0f8783', tr = tracks(root, 1.0, 3.6, 0.9, 0.55);
  // Tolva: cada costado y su borde amarillo salen del mismo perfil, así quedan siempre alineados
  const ala = (s) => { const q = (l) => l.map(([x, y]) => [s * x, y]), z = 2.05, L = 2.1; return [sect(q([[1.24, 0.72], [1.36, 0.72], [1.8, 1.72], [1.68, 1.72]]), L, c, [0, 0, z]), sect(q([[1.64, 1.72], [1.84, 1.72], [1.88, 1.84], [1.68, 1.84]]), L + 0.06, HAZ, [0, 0, z])]; };
  part([box(1.9, 0.55, 4.2, DARK, [0, 0.95, -0.1], undefined, 0.06), box(2.3, 0.95, 1.9, c, [0, 1.65, -0.55], undefined, 0.1), ...grille(1.3, 0.45, 0, 1.85, 0.42, 4), ...exhaust(0.85, 2.1, 0.1, 0.7),
    prof([[1.0, 0.75], [3.1, 0.55], [3.1, 0.7], [1.0, 0.95]], 2.7, DARK), ...ala(1), ...ala(-1), sect([[-1.36, 0.72], [1.36, 0.72], [1.8, 1.72], [-1.8, 1.72]], 0.12, c2, [0, 0, 1.0]),
    ...[-0.7, 0.7].map((x) => cyl(0.17, 0.17, 0.5, STEEL, [x, 0.55, 3.2], Z, 12)), b0(2.2, 0.14, 0.14, DARK, [0, 0.55, 3.08]),
    b0(2.5, 0.12, 1.5, GREY, [0, 2.18, -1.35]), box(0.6, 0.6, 0.16, DARK, [-0.55, 2.75, -1.85], undefined, 0.05), box(0.6, 0.16, 0.55, DARK, [-0.55, 2.42, -1.6], undefined, 0.05), b0(0.3, 0.2, 0.3, GREY, [-0.55, 2.3, -1.6]), prof([[-0.95, 2.2], [-0.6, 2.2], [-0.6, 3.0], [-0.8, 3.05]], 1.9, c2), cyl(0.2, 0.2, 0.05, DARK, [-0.55, 3.02, -1.05], [-0.6, 0, 0], 16), bar([-0.55, 3.0, -1.03], [-0.55, 2.9, -0.8], 0.06, DARK),
    ...[-1.12, 1.12].flatMap((x) => [bar([x, 2.2, -0.7], [x, 4.0, -0.75], 0.08, DARK), bar([x, 2.2, -2.0], [x, 4.0, -1.95], 0.08, DARK), bar([x, 2.85, -0.95], [x, 2.85, -1.98], 0.05, HAZ)]), box(2.6, 0.13, 1.8, c, [0, 4.05, -1.35], undefined, 0.05), cyl(0.12, 0.14, 0.18, '#ff8a1f', [0.8, 4.2, -1.8]), ...lights(0.9, 3.85, -0.5), ...[-1, 1].map((s) => cyl(0.16, 0.16, 0.7, DARK, [s * 1.2, 0.95, 0.35], Z, 14))], root);
  // Parte trasera: brazos y plancha. Gira desde los brazos: baja para asfaltar y sube para andar
  const plancha = part([...[-1, 1].flatMap((s) => [bar([s * 1.55, 0, 0], [s * 1.55, -0.5, -3.3], 0.18, c2, 0.26), b0(0.12, 0.5, 1.1, HAZ, [s * 2.2, -0.63, -3.35])]), box(4.3, 0.42, 0.75, c, [0, -0.62, -3.35], undefined, 0.05), ...stripes(4.2, -0.33, -3.73, 13), b0(4.3, 0.06, 0.5, GREY, [0, -0.15, -3.5]), b0(4.2, 0.18, 0.1, DARK, [0, -0.27, -3.3]), cyl(0.2, 0.2, 4.1, STEEL, [0, -0.55, -2.8], Z, 12), ...rail(-2.05, 2.05, -3.72, -3.3, -0.15)], root, [0, 0.95, 0.35]);
  const heap = part([ball(1, ASFALTO, [0, 0, 0], 16)], root, [0, 0.85, 2.05]);
  return { root, tracks: tr, plancha, heap, bajar: (k) => { plancha.rotation.x = 0.14 * (1 - k); } };
}
// El camión se carga debajo de la torre, en [0, 0]
export function planta() {
  const c = '#17a9a4', X0 = -6.6, r = [cyl(1.05, 1.05, 6, '#e9eef2', [X0, 3.0, -2.2], [0, 0, Math.PI / 2 - 0.14], 24), ...[-1.8, 1.8].map((x) => cyl(1.14, 1.14, 0.3, DARK, [X0 + x, 3 + x * 0.14, -2.2], [0, 0, Math.PI / 2 - 0.14], 24)), b0(4.9, 0.22, 1.7, GREY, [X0, 1.75, -2.2])];
  for (const x of [-2.1, 2.1]) for (const z of [-2.9, -1.5]) r.push(b0(0.25, 1.9, 0.25, GREY, [X0 + x, 0.9, z]));
  for (const x of [-3.2, 3.2]) for (const z of [-1.3, 1.3]) r.push(b0(0.34, 5.2, 0.34, GREY, [x, 2.6, z])); for (const x of [-3.2, 3.2]) r.push(b0(0.2, 0.2, 2.6, GREY, [x, 4.3, 0]));
  r.push(box(6.8, 0.4, 3.2, GREY, [0, 5.25, 0], undefined, 0.05), box(5.1, 3.0, 3.4, c, [0, 6.9, 0], undefined, 0.1), b0(5.2, 0.3, 3.5, '#ffffff', [0, 7.6, 0]), cyl(1.6, 0.6, 1.0, DARK, [0, 4.75, 0], undefined, 20), ...rail(-2.4, 2.4, -1.6, 1.6, 8.4), bar([-3.7, 3.4, -2.2], [-1.6, 8.6, -1.2], 0.6, HAZ, 0.45), cyl(0.42, 0.5, 8.6, STEEL, [X0 - 4.1, 4.3, -2.2], undefined, 16), cyl(0.47, 0.47, 0.7, '#e8453c', [X0 - 4.1, 8.1, -2.2], undefined, 16), box(1.3, 3.0, 1.8, '#0f8783', [X0 - 3.5, 1.5, -2.2], undefined, 0.08));
  [[-1.9, '#b9a07a'], [0.4, '#8d969f']].forEach(([x, k]) => r.push(cyl(1.2, 0.5, 1.2, HAZ, [X0 + x, 2.2, 1.2], [0, Math.PI / 4, 0], 4), ball(0.72, k, [X0 + x, 2.62, 1.2], 10), ...[-0.55, 0.55].map((q) => b0(0.16, 1.9, 0.16, GREY, [X0 + x + q, 0.95, 1.2]))));
  return part(r);
}
