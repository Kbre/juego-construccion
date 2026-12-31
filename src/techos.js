// Techos en piezas chicas: cada una ocupa un bloque (o dos, en el rascacielos) y llega en el semi.
import * as THREE from 'three';
import * as M from './models.js';
const { box, b0, cyl, ball, cone, part, paint, B, DARK, GREY, METAL, HAZ, GLASS } = M;
const h = B / 2, W = '#ffffff';
const base = (c = W) => box(B + 0.12, 0.3, B + 0.12, c, [0, 0.15, 0], undefined, 0.05);
const reja = (lados, c, y0 = 0.3) => { const l = []; for (const [x, z, r] of [[0, h - 0.12, 0], [0, -h + 0.12, 0], [h - 0.12, 0, 1], [-h + 0.12, 0, 1]].filter((_, i) => lados.includes(i))) { const R = r ? [0, Math.PI / 2, 0] : undefined; for (const y of [0.42, 0.82]) l.push(b0(B, 0.09, 0.09, c, [x, y0 + y, z], R)); for (const k of [-1.65, -0.82, 0, 0.82, 1.65]) l.push(b0(0.1, 0.85, 0.1, c, r ? [x, y0 + 0.42, k] : [k, y0 + 0.42, z])); } return l; };
/* Casa: media techumbre a dos aguas, la cumbrera sigue de una pieza a la otra */
const media = (chim, q) => { const s = new THREE.Shape(); s.moveTo(-h - 0.45, 0); s.lineTo(h + 0.45, 0); s.lineTo(0, 2.1); const L = B + 0.35, x0 = q < 0 ? -h - 0.35 : -h;
  const l = [base(), paint(new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }), '#e8453c', [0, 0, 0], [0, 0, 0]).rotateY(Math.PI / 2).translate(x0, 0.28, 0)], a = Math.atan2(2.1, h + 0.45);
  for (const z of [-1, 1]) for (let i = 1; i < 4; i++) { const t = i / 4; l.push(b0(L, 0.07, 0.12, '#c9342c', [x0 + L / 2, 0.32 + 2.1 * (1 - t), z * (h + 0.45) * t], [z * a, 0, 0])); }
  l.push(b0(L + 0.02, 0.16, 0.3, '#b52d26', [x0 + L / 2, 2.4, 0]));
  if (chim) l.push(box(0.8, 1.9, 0.8, '#b5563c', [0.5, 2.0, 0.9], undefined, 0.05), box(1, 0.2, 1, W, [0.5, 2.95, 0.9], undefined, 0.05)); else l.push(cyl(0.42, 0.42, 0.12, W, [q * (h + 0.38), 1.25, 0], [0, 0, Math.PI / 2]), cyl(0.3, 0.3, 0.16, GLASS, [q * (h + 0.38), 1.25, 0], [0, 0, Math.PI / 2]));
  return part(l); };
/* Castillo: torre de esquina */
const bandera = (col) => part([cyl(0.05, 0.05, 1.3, METAL, [0, 5.9, 0]), b0(0.8, 0.45, 0.05, col, [0.42, 6.25, 0])]);
const torre = () => { const p = '#cfd6dd', l = [box(B, 0.4, B, p, [0, 0.2, 0], undefined, 0.05), cyl(1.35, 1.5, 2.3, p, [0, 1.5, 0], undefined, 20), cyl(1.62, 1.4, 0.4, '#a9b4c4', [0, 2.75, 0], undefined, 20), cone(1.85, 2.5, '#7b57d1', [0, 4.2, 0], 20), ];
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; l.push(b0(0.4, 0.85, 0.1, '#3b4654', [Math.sin(a) * 1.4, 1.6, Math.cos(a) * 1.4], [0, a, 0])); for (const k of [-1.35, 1.35]) l.push(box(0.55, 0.5, 0.4, p, [Math.sin(a) * 1.52 + Math.cos(a) * k, 0.6, Math.cos(a) * 1.52 - Math.sin(a) * k], [0, a, 0], 0.04)); }
  return part(l); };
export const almena = () => part([-1.2, 0, 1.2].map((x) => box(0.7, 0.6, 0.4, '#cfd6dd', [x, 0.3, h - 0.2], undefined, 0.04)));
/* Escuela: 4 azoteas de 1x1 */
const E = {
  campana: () => part([base('#fff4d6'), box(1.9, 2, 1.9, '#f28fb0', [0, 1.3, 0], undefined, 0.06), ...[0, 1, 2, 3].flatMap((i) => { const a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a), X = [Math.PI / 2, 0, -a]; return [paint(new THREE.CylinderGeometry(0.66, 0.66, 0.1, 24).rotateX(Math.PI / 2), W, [s * 0.98, 1.4, c * 0.98], [0, a, 0]), b0(0.07, 0.45, 0.06, DARK, [s * 1.05, 1.58, c * 1.05], [0, a, 0]), b0(0.36, 0.07, 0.06, DARK, [s * 1.05 + c * 0.15, 1.4, c * 1.05 - s * 0.15], [0, a, 0])]; }), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => b0(0.18, 1.1, 0.18, W, [x * 0.75, 2.85, z * 0.75]))), cyl(0.18, 0.45, 0.6, HAZ, [0, 2.85, 0]), ball(0.13, DARK, [0, 2.5, 0]), paint(new THREE.ConeGeometry(1.6, 1.1, 4).rotateY(Math.PI / 4), '#2f7fd1', [0, 3.95, 0])]),
  cancha: (l) => part([base('#fff4d6'), b0(B - 0.5, 0.04, B - 0.5, '#58b36b', [0, 0.32, 0]), b0(B - 0.9, 0.03, 0.08, W, [0, 0.35, 0]), cyl(0.6, 0.6, 0.03, W, [0, 0.35, 0], undefined, 24), cyl(0.52, 0.52, 0.04, '#58b36b', [0, 0.355, 0], undefined, 24), b0(0.12, 2, 0.12, GREY, [0, 1.3, -1.3]), b0(1.2, 0.8, 0.08, W, [0, 2.2, -1.2]), b0(0.45, 0.35, 0.1, '#ff7a1a', [0, 2.1, -1.17]), paint(new THREE.TorusGeometry(0.26, 0.05, 6, 16).rotateX(Math.PI / 2), '#ff7a1a', [0, 1.9, -0.88]), ball(0.24, '#ff7a1a', [0.9, 0.55, 0.8]), ...reja(l, '#ffb514')]),
  huerta: (l) => part([base('#fff4d6'), ...[-0.95, 0.1, 1.1].flatMap((x, i) => [box(0.75, 0.4, 2.5, '#a8683a', [x, 0.5, 0], undefined, 0.04), b0(0.6, 0.08, 2.35, '#5a3a22', [x, 0.7, 0]), ...[-0.9, -0.3, 0.3, 0.9].map((z) => ball(0.24, ['#4fbb5d', '#ff5b8a', '#ffd21f'][i], [x, 0.88, z], 8))]), ...reja(l, '#ffb514')]),
  solar: (l) => part([base('#fff4d6'), ...[-0.85, 0.85].flatMap((z) => [b0(2.7, 0.08, 1.35, '#2b4f9e', [0, 0.95, z], [0.5, 0, 0]), ...[-0.9, 0, 0.9].map((x) => b0(0.05, 0.1, 1.35, '#b9d4ff', [x, 0.955, z], [0.5, 0, 0])), b0(2.7, 0.1, 0.05, '#b9d4ff', [0, 0.955, z], [0.5, 0, 0]), ...[-1, 1].map((x) => b0(0.1, 0.9, 0.1, GREY, [x, 0.7, z - 0.3]))]), ...reja(l, '#ffb514')]),
};
/* Rascacielos: 2 mitades de 1x2 (a lo largo de Z) */
const med = () => box(B + 0.12, 0.3, 2 * B + 0.12, W, [0, 0.15, 0], undefined, 0.05);
const RA = () => part([med(), box(2.5, 1.7, 2.7, '#8aa7f5', [0, 1.15, -1.7], undefined, 0.06), b0(2.62, 0.18, 2.82, W, [0, 2.05, -1.7]), ...[-0.65, 0.65].flatMap((x) => [b0(0.85, 0.8, 2.76, GLASS, [x, 1.2, -1.7])]), cyl(1.05, 1.05, 0.16, '#8d969f', [0, 0.38, 1.7], undefined, 20), cyl(0.75, 0.75, 0.06, '#5f6871', [0, 0.48, 1.7], undefined, 20)]);
const RB = () => part([med(), cyl(0.95, 0.95, 1.5, '#c98b52', [0, 1.75, -2], undefined, 16), cone(1.1, 0.7, '#8a5a30', [0, 2.85, -2], 16), ...[1.2, 1.9].map((y) => cyl(0.98, 0.98, 0.08, DARK, [0, y, -2], undefined, 16)), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => b0(0.14, 0.9, 0.14, GREY, [x * 0.6, 0.65, -2 + z * 0.6]))),
  ...[0.5, 2.2].flatMap((z) => [box(1.8, 0.95, 1.2, '#dfe5ea', [0, 0.8, z], undefined, 0.06), cyl(0.42, 0.42, 0.08, DARK, [0, 1.3, z], undefined, 16), b0(0.7, 0.04, 0.1, METAL, [0, 1.36, z]), b0(0.1, 0.04, 0.7, METAL, [0, 1.36, z])])]);

// k: a qué lugar va (las que comparten k son intercambiables). alto: de dónde la agarra la grúa. cajas: la forma para los choques, [medio ancho, medio fondo, desde, hasta, x, z], con el piso en 0
const losa = [1.72, 1.72, 0, 0.3], baranda = (lados) => lados.map((i) => (i < 2 ? [1.72, 0.07, 0.3, 1.17, 0, i ? -1.63 : 1.63] : [0.07, 1.72, 0.3, 1.17, i > 2 ? -1.63 : 1.63, 0])); // lados: 0 +Z, 1 -Z, 2 +X, 3 -X
const E1 = { w: B, d: B, alto: 2.6, plana: true };
const TECHOS = {
  casa: () => [-1, 1].map((q) => ({ k: q, x: q * h, z: 0, w: B, d: B, alto: 2.5, nom: 'el techo', geo: () => media(q > 0, q), cajas: [[1.72, 1.72, 0, 0.7], [1.72, 1.25, 0.7, 1.3], [1.72, 0.65, 1.3, 1.9], [1.72, 0.2, 1.9, 2.45], ...(q > 0 ? [[0.4, 0.4, 1.4, 3, 0.5, 0.9]] : [])] })),
  escuela: () => [
    { k: 0, x: -h, z: h, ...E1, plana: false, alto: 4.5, nom: 'el reloj', geo: E.campana, cajas: [[1.72, 1.72, 0, 0.3], [0.95, 0.95, 0.3, 3.4], [1, 1, 3.4, 3.9], [0.45, 0.45, 3.9, 4.45]] },
    { k: 1, x: h, z: h, ...E1, nom: 'la cancha', geo: () => E.cancha([0, 2]), cajas: [losa, ...baranda([0, 2]), [0.08, 0.08, 0.3, 1.8, 0, -1.3], [0.6, 0.08, 1.8, 2.6, 0, -1.2]] },
    { k: 2, x: -h, z: -h, ...E1, nom: 'la huerta', geo: () => E.huerta([1, 3]), cajas: [losa, [1.45, 1.25, 0.3, 1.1, 0.08, 0], ...baranda([1, 3])] },
    { k: 3, x: h, z: -h, ...E1, nom: 'el panel solar', geo: () => E.solar([1, 2]), cajas: [losa, [1.35, 1.45, 0.3, 1.25], ...baranda([1, 2])] }],
  castillo: () => ['#ff5b8a', '#ffd21f', '#35b56a', '#2f9be8'].map((c, i) => ({ k: 0, x: i % 2 ? B : -B, z: i < 2 ? h : -h, w: B, d: B, alto: 5.4, nom: 'la torre', geo: torre, bandera: c, cajas: [[1.72, 1.72, 0, 0.5], [1.25, 1.25, 0.5, 2.9], [1.4, 1.4, 2.9, 3.5], [0.85, 0.85, 3.5, 4.5], [0.35, 0.35, 4.5, 5.4]] })),
  rascacielos: () => [RB, RA].map((geo, i) => ({ k: i, x: i ? h : -h, z: 0, w: B, d: 2 * B, alto: 3.6, plana: true, nom: 'el techo', geo, cajas: [[1.72, 3.47, 0, 0.3], ...(i ? [[1.28, 1.38, 0.3, 2.15, 0, -1.7], [0.9, 0.9, 0.3, 0.5, 0, 1.7]] : [[0.85, 0.85, 0.3, 2.5, 0, -2], [0.6, 0.6, 2.5, 3.1, 0, -2], [0.9, 0.6, 0.3, 1.35, 0, 0.5], [0.9, 0.6, 0.3, 1.35, 0, 2.2]])] })),
};
export const piezas = (tipo) => (TECHOS[tipo] ? TECHOS[tipo]() : []);
// Dibujo con la base en y = -0.6. Las planas cuelgan de cuatro correas: se ven hasta que la pieza queda puesta, así se nota de dónde agarrarla
export function modeloTecho(p) {
  const g = new THREE.Group(), m = p.geo(); m.position.y = -0.6; g.add(m); let correas = null;
  if (p.plana) { correas = part([-1, 1].flatMap((x) => [-1, 1].map((z) => M.bar([x * (p.w / 2 - 0.15), -0.3, z * (p.d / 2 - 0.15)], [0, p.alto - 0.6, 0], 0.07, '#ff7a1a')))); correas.visible = false; g.add(correas); }
  const ban = p.bandera && bandera(p.bandera); if (ban) { ban.position.y = -0.6; g.add(ban); } // la bandera se guarda mientras la lleva la grúa: el gancho agarra de la punta
  return { g, correas, bandera: ban };
}
