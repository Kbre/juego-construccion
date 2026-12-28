// Autos del escenario (el sano y el abandonado), su versión chatarra y los pedazos en que se rompe cada objeto.
import * as THREE from 'three';
import { paint, box, b0, cyl, ball, bar, part, props, Z, X, DARK, GREY, GLASS, LIGHT, METAL } from './models.js';

const TX = [0, -Math.PI / 2, 0]; // perfil dibujado en [z, y], con ancho en X
function perfil(s, w, c, b = 0.06) { const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, -(w - 2 * b) / 2); return paint(g, c, undefined, TX); }
const forma = (pts) => new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
function carroceria() {
  const s = new THREE.Shape(), y = -0.36;
  s.moveTo(-1.72, y); s.lineTo(-1.55, y); s.absarc(-1.1, y, 0.45, Math.PI, 0, true); s.lineTo(0.65, y); s.absarc(1.1, y, 0.45, Math.PI, 0, true); s.lineTo(1.72, y);
  s.quadraticCurveTo(1.8, 0.06, 1.55, 0.08); s.lineTo(0.72, 0.16); s.lineTo(-1.3, 0.18); s.quadraticCurveTo(-1.78, 0.16, -1.72, y);
  return s;
}
const rueda = (x, z, c = '#dfe5ea', y = -0.4, r = 0.38) => [cyl(r, r, 0.26, DARK, [x, y, z], Z, 18), cyl(r * 0.6, r * 0.6, 0.28, c, [x, y, z], Z, 14), cyl(r * 0.2, r * 0.2, 0.3, GREY, [x, y, z], Z, 8)];
// Mancha irregular de óxido, apenas apoyada sobre la chapa
function mancha(p, r, rot, c = '#8a4a2a', k = 0) {
  const s = new THREE.Shape(); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, q = r * (0.72 + 0.28 * Math.sin(i * 2.7 + k)); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q * 1.5, Math.sin(a) * q); }
  return paint(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }), c, p, rot);
}
const yuyo = (x, y, z, k = 1) => [-0.3, 0.05, 0.35].map((a, i) => paint(new THREE.ConeGeometry(0.035 * k, (0.24 + i * 0.05) * k, 4), i % 2 ? '#4fbb5d' : '#3f8f45', [x + a * 0.16, y + 0.1 * k, z + a * 0.12], [a, 0, -a]));
function auto(c, { viejo = false, chatarra = false } = {}) {
  const c2 = '#' + new THREE.Color(c).multiplyScalar(0.72).getHexString(), roto = viejo || chatarra, W = 1.72, l = [];
  l.push(perfil(carroceria(), W, c), b0(1.5, 0.12, 3.3, '#2b2f33', [0, -0.36, 0]));
  l.push(perfil(forma([[-1.22, 0.16], [0.66, 0.14], [0.2, 0.6], [-0.82, 0.6]]), 1.42, roto ? '#23272b' : GLASS, 0.03)); // vidrios (o el hueco oscuro)
  l.push(box(1.44, 0.1, 1.12, c, [0, 0.66, -0.31], undefined, 0.05));
  for (const s of [-1, 1]) {
    l.push(bar([s * 0.7, 0.14, 0.7], [s * 0.67, 0.64, 0.22], 0.08, c), bar([s * 0.7, 0.14, -1.27], [s * 0.67, 0.64, -0.84], 0.12, c), bar([s * 0.715, 0.14, -0.28], [s * 0.7, 0.64, -0.28], 0.08, c),
      b0(0.02, 0.44, 0.025, c2, [s * 0.865, -0.1, 0.62]), b0(0.02, 0.44, 0.025, c2, [s * 0.865, -0.1, -0.3]), b0(0.03, 0.045, 0.17, METAL, [s * 0.875, 0.03, -0.12]), b0(0.05, 0.07, 1.25, c2, [s * 0.86, -0.32, 0]),
      b0(0.36, 0.13, 0.05, '#c9342c', [s * 0.6, -0.04, -1.77]));
  }
  l.push(b0(0.9, 0.2, 0.06, '#2b2f33', [0, -0.1, 1.77]), ...[-0.05, -0.12].map((y) => b0(0.86, 0.025, 0.08, METAL, [0, y, 1.78])), b0(0.42, 0.13, 0.04, '#f4f4f4', [0, -0.22, -1.82]));
  // Faros
  l.push(cyl(0.15, 0.15, 0.1, METAL, [0.62, -0.06, 1.74], X), cyl(0.12, 0.12, 0.12, LIGHT, [0.62, -0.06, 1.75], X), cyl(0.15, 0.15, 0.1, METAL, [-0.62, -0.06, 1.74], X), cyl(0.12, 0.12, 0.12, roto ? '#16181b' : LIGHT, [-0.62, -0.06, 1.75], X));
  l.push(box(1.74, 0.13, 0.14, METAL, [0, -0.3, -1.82], undefined, 0.05));
  if (!roto) return [...l, box(1.74, 0.13, 0.14, METAL, [0, -0.3, 1.82], undefined, 0.05), ...[[0.76, 1.1], [-0.76, 1.1], [0.76, -1.1], [-0.76, -1.1]].flatMap(([x, z]) => rueda(x, z)),
    ...[-1, 1].map((s) => box(0.14, 0.12, 0.09, c, [s * 0.88, 0.24, 0.52], undefined, 0.04)), b0(0.22, 0.012, 0.95, '#ffffff', [0.2, 0.135, 1.14], [0.09, 0, 0]), b0(0.22, 0.012, 1.1, '#ffffff', [0.2, 0.717, -0.31])];
  // Abandonado: capó levantado con el motor a la vista, paragolpes caído, sin una rueda y otra en llanta
  l.push(b0(1.22, 0.03, 0.72, '#1d2023', [0, 0.14, 1.12], [0.09, 0, 0]), box(0.55, 0.2, 0.42, GREY, [0, 0.2, 1.1], undefined, 0.04), cyl(0.14, 0.14, 0.09, '#c9342c', [0, 0.34, 1.1]), box(0.22, 0.16, 0.24, '#2f343b', [0.42, 0.2, 1.28], undefined, 0.03), bar([-0.25, 0.24, 1.1], [-0.52, 0.18, 1.32], 0.05, DARK));
  if (!chatarra) l.push(box(1.36, 0.05, 0.86, c, [0, 0.5, 1.02], [-0.85, 0, 0.04], 0.02), b0(1.2, 0.02, 0.7, c2, [0, 0.475, 1.045], [-0.85, 0, 0.04]), bar([0.6, 0.12, 1.3], [0.6, 0.66, 1.18], 0.03, METAL), mancha([-0.32, 0.6, 0.94], 0.2, [-0.85 - Math.PI / 2, 0, 0.04], '#8a4a2a', 1));
  l.push(box(1.66, 0.12, 0.12, '#9aa1a6', [0.04, -0.44, 1.84], [0, 0, 0.17], 0.05));
  l.push(...rueda(0.76, 1.1, '#8a4a2a'), ...rueda(-0.76, -1.1, '#a8643c'), cyl(0.3, 0.3, 0.12, '#8a4a2a', [-0.72, -0.4, 1.1], Z, 14), cyl(0.1, 0.1, 0.2, GREY, [-0.76, -0.4, 1.1], Z, 8)); // disco sin rueda
  { const g = cyl(0.36, 0.36, 0.3, '#33373c', [0, 0, 0], Z, 18); g.scale(1, 0.72, 1.08); g.translate(0.76, -0.49, -1.1); l.push(g, cyl(0.22, 0.22, 0.32, '#8a4a2a', [0.76, -0.45, -1.1], Z, 12)); } // desinflada
  for (const [sx, y, z, r, k] of [[1, -0.2, 0.3, 0.17, 0], [1, -0.02, -0.75, 0.13, 2], [1, 0, 1.45, 0.1, 4], [-1, -0.22, -0.45, 0.18, 1], [-1, -0.02, 0.35, 0.12, 3], [-1, 0.02, -1.45, 0.12, 5]]) {
    const rot = [0, (sx * Math.PI) / 2, 0]; l.push(mancha([sx * 0.862, y, z], r, rot, '#b0693a', k), mancha([sx * 0.87, y - 0.01, z + 0.02], r * 0.62, rot, '#7a3f24', k + 1));
  }
  l.push(mancha([-0.3, 0.712, -0.5], 0.2, [-Math.PI / 2, 0, 0], '#b0693a', 2), mancha([-0.28, 0.718, -0.48], 0.12, [-Math.PI / 2, 0, 0], '#7a3f24', 1), mancha([0.4, 0.18, -1.38], 0.15, [-Math.PI / 2, 0, 0.4], '#b0693a', 4));
  l.push(mancha([0.42, 0.712, -0.1], 0.16, [-Math.PI / 2, 0, 0.8], '#5da35a', 3), ...yuyo(0.4, 0.72, -0.12, 0.8), ...yuyo(-0.15, 0.3, 0.98, 0.9), ...yuyo(0.95, -0.72, 0.35), ...yuyo(-0.94, -0.72, -0.5));
  for (const [x, z, s] of [[0.32, 0.6, 1], [-0.5, 0.62, -1]]) l.push(paint(new THREE.ConeGeometry(0.17, 0.3, 3), GLASS, [x, 0.25, z], [-0.75, 0, 0.2 * s])); // restos del parabrisas
  return l;
}
const VIEJO = '#5fa8a0', COLOR = '#b46cf0';
props.auto = () => part(auto(COLOR));
props.autoViejo = () => part(auto(VIEJO, { viejo: true }));

/* ---------- Abolladuras: deforma la chapa siempre igual en el mismo punto, así no se abre ---------- */
export function abollar(geo, k, alto = 1, tizne = 0) {
  const g = geo.clone(), p = g.attributes.position, c = g.attributes.color; g.computeBoundingBox(); const b = g.boundingBox, piso = b.min.y;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * 3.1 + z * 2.3 + 1) * Math.cos(z * 2.7 - y * 2.1), m = Math.sin(z * 3.7 + y * 4.3), h = (y - piso) / (b.max.y - piso || 1);
    p.setXYZ(i, x + k * 0.5 * m * h, piso + (y - piso) * (1 - (1 - alto) * h) + k * 0.45 * n * h, z + k * 0.4 * n);
    const t = 1 - tizne * (0.65 + 0.35 * Math.sin(x * 5 + z * 4)); c.setXYZ(i, c.getX(i) * t, c.getY(i) * t, c.getZ(i) * t);
  }
  g.computeVertexNormals(); g.boundingBox = g.boundingSphere = null; return g;
}
const chatarra = (c) => { const m = part(auto(c, { chatarra: true })); return abollar(m.geometry, 0.3, 0.62, 0.45); };
export const APLASTADO = { auto: () => chatarra(COLOR), autoViejo: () => chatarra(VIEJO), barril: (g) => abollar(g, 0.35, 0.42, 0.25), cono: (g) => abollar(g, 0.25, 0.3, 0.2) };

/* ---------- Pedazos, dibujados en su lugar dentro del objeto ---------- */
const deAuto = (c, llanta) => [rueda(-0.76, 1.1, llanta), [box(1.36, 0.06, 0.86, c, [0, 0.3, 1.1], undefined, 0.02)], [box(0.07, 0.5, 0.95, c, [0.9, 0, 0.15], undefined, 0.03), b0(0.09, 0.05, 0.17, METAL, [0.92, 0.12, -0.1])]];
const CEL = '#38b6c9', gajo = (a, z) => { const s = new THREE.Shape(); s.absarc(0, 0, 0.55, a, a + Math.PI * 0.96, false); s.absarc(0, 0, 0.42, a + Math.PI * 0.96, a, true); return [paint(new THREE.ExtrudeGeometry(s, { depth: 1.9, bevelEnabled: false }), '#aab4bd', [0, 0, z])]; };
export const PEDAZOS = {
  auto: () => deAuto(COLOR, '#dfe5ea'), autoViejo: () => deAuto(VIEJO, '#8a4a2a'),
  bano: () => [[box(1.4, 2.6, 0.12, CEL, [0, 0, 0.69]), box(1.05, 2.1, 0.08, '#e9fbff', [0, -0.15, 0.78]), box(0.5, 0.35, 0.05, '#2a6fd6', [0, 0.45, 0.83])], [box(1.4, 2.6, 0.12, CEL, [0, 0, -0.69])], [box(0.12, 2.6, 1.3, CEL, [0.69, 0, 0])], [box(0.12, 2.6, 1.3, CEL, [-0.69, 0, 0])], [box(1.7, 0.25, 1.7, '#ffffff', [0, 1.4, 0])],
    [cyl(0.32, 0.22, 0.5, '#ffffff', [0, -1.1, 0.1], undefined, 12), cyl(0.36, 0.36, 0.08, '#e3e7ea', [0, -0.82, 0.1], undefined, 14), box(0.6, 0.55, 0.22, '#ffffff', [0, -0.72, -0.3])]],
  tubo: () => [gajo(0, -1.98), gajo(Math.PI, -1.98), gajo(0.5, 0.05), gajo(Math.PI + 0.5, 0.05)],
  pino: () => [[cyl(0.36, 0.45, 1, '#ffffff', [0, -0.85, 0])], [cyl(0.28, 0.36, 1, '#ffffff', [0, 0.1, 0]), cyl(0.3, 0.3, 0.2, '#e8453c', [0, 0.45, 0]), ball(0.4, '#ffffff', [0, 0.95, 0], 12)]],
  cartel: () => [[box(0.2, 2.2, 0.2, GREY, [0, -1.3, 0])], [box(1.28, 1.5, 0.2, '#8f5f38', [-0.65, 1.2, 0]), box(1.08, 1.1, 0.24, '#ffffff', [-0.55, 1.2, 0])], [box(1.28, 1.5, 0.2, '#8f5f38', [0.65, 1.2, 0]), box(1.08, 1.1, 0.24, '#ffffff', [0.55, 1.2, 0])]],
  playa: () => [[-0.9, 0.9], [0.9, 0.9], [0, -0.9]].map(([x, z], i) => { const g = ball(1, i === 1 ? '#ffffff' : '#ff5b8a', [0, 0, 0], 12); g.scale(1, 0.14, 0.75); g.translate(x, -0.5, z); return [g]; }),
  arbol: () => [[cyl(0.27, 0.32, 1.1, '#8a5a30', [0, -2.0, 0])], [cyl(0.22, 0.27, 1.1, '#8a5a30', [0, -0.9, 0])], [ball(1.3, '#3fa34d', [0, 0.3, 0], 10)], [ball(1, '#4fbb5d', [0.3, 1.4, 0.2], 10)]],
};
