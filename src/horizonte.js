// Horizonte en capas: cilindros enormes con dibujos hechos por código. Más cerca = se mueve más al andar.
import * as THREE from 'three';
const W = 2048, H = 256, T = Math.PI * 2;
let sd = 1; const R = (a = 1, b = 0) => { sd = (sd * 16807) % 2147483647; return b + (a - b) * (sd / 2147483647); };
function lienzo(alto, dibujo) { // alto: metros que entran en la imagen; las figuras se repiten en los bordes para que no haya corte
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), k = H / alto, Y = (m) => H - m * k;
  const pol = (p, col) => { g.fillStyle = col; for (const o of [-W, 0, W]) { g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + o, Y(y))); g.fill(); } };
  const cir = (x, y, r, col, e = 1) => { g.fillStyle = col; for (const o of [-W, 0, W]) { g.beginPath(); g.ellipse(x + o, Y(y), r * k, r * k * e, 0, 0, T); g.fill(); } };
  const rec = (x, y, w, h, col) => pol([[x, y], [x + w * k, y], [x + w * k, y + h], [x, y + h]], col); // x en puntos; y, w y h en metros
  dibujo({ g, k, Y, pol, cir, rec }); return c;
}
const lomas = (d, base, amp, n, col) => { const f = [R(6), R(6), R(6)], h = (x) => { const a = (x / W) * T; return base + amp * (0.55 * Math.sin(n * a + f[0]) + 0.3 * Math.sin((2 * n + 1) * a + f[1]) + 0.15 * Math.sin((4 * n + 1) * a + f[2])); }, p = [[0, -1]]; for (let x = 0; x <= W; x += 8) p.push([x, h(x)]); p.push([W, -1]); d.pol(p, col); return h; };
function montes(d, n, lo, hi, luz, som, nieve) { // facetadas: una cara al sol y otra en sombra
  const L = Array.from({ length: n }, (_, i) => ({ x: ((i + R(0.8, 0.2)) * W) / n, h: R(hi, lo) })).sort((a, b) => b.h - a.h);
  for (const { x, h } of L) { const w = h * d.k * R(1.5, 1.15), q = R(0.25, -0.25) * w, c = x + q * 0.4;
    d.pol([[x - w, -1], [c, h], [x + w, -1]], som); d.pol([[c, h], [x + w, -1], [x + q * 0.6, -1], [c + w * 0.1, h * 0.55]], luz);
    if (nieve) { const s = 0.7, l = x - w + (c - x + w) * s, r = c + (x + w - c) * (1 - s), y = h * s; d.pol([[l, y], [c, h], [r, y], [c + (r - c) * 0.5, y + h * 0.05], [c + (r - c) * 0.15, y - h * 0.06], [c - (c - l) * 0.45, y + h * 0.05]], nieve[1]); d.pol([[c, h], [r, y], [c + (r - c) * 0.5, y + h * 0.05], [c + (r - c) * 0.15, y - h * 0.06]], nieve[0]); } }
}
function arboles(d, h, n, v) { for (let i = 0; i < n; i++) { const x = R(W), y = h(x) - 0.4, s = R(1.35, 0.75), c = v[(R(v.length)) | 0]; d.rec(x - 0.25 * d.k, y, 0.5, 2 * s, '#8a5a30');
  if (R() < 0.45) for (const [b, w, t] of [[1.2, 1.9, 4], [2.6, 1.5, 5.4], [4, 1, 6.6]]) d.pol([[x - w * s * d.k, y + b * s], [x, y + t * s], [x + w * s * d.k, y + b * s]], c); else { d.cir(x, y + 3.6 * s, 1.9 * s, c); d.cir(x + 0.7 * d.k * s, y + 4.7 * s, 1.35 * s, c); } } }
function casas(d, h, n) { for (let i = 0; i < n; i++) { const x = ((i + R(0.8, 0.2)) * W) / n, y = h(x) - 0.8, c = ['#ffe3b0', '#ffd0c2', '#fff3dc', '#cfe8f5'][i % 4], t = ['#e8604c', '#c9583f', '#4b8fd0'][i % 3]; d.rec(x, y, 5, 3.6, c); d.pol([[x - 0.5 * d.k, y + 3.5], [x + 2.5 * d.k, y + 6], [x + 5.5 * d.k, y + 3.5]], t); d.rec(x + 0.7 * d.k, y + 1.5, 1.1, 1.2, '#6fb6da'); d.rec(x + 2.9 * d.k, y, 1.1, 2.3, '#8a5a30'); } }
function edificios(d, n, lo, hi, cols, vent) { for (let i = 0; i < n; i++) { const x = ((i + R(0.5, -0.3)) * W) / n, w = R(9, 5.5), h = R(hi, lo), c = cols[(R(cols.length)) | 0]; d.rec(x, -1, w, h + 1, c); if (vent) { d.rec(x + w * 0.72 * d.k, -1, w * 0.28, h + 1, 'rgba(40,70,110,.13)'); for (let a = 1; a < w - 1.2; a += 1.7) for (let y = h - 2.2; y > 4; y -= 2.5) d.rec(x + a * d.k, y, 0.95, 1.3, vent); } const q = R(); if (q < 0.3) d.rec(x + w * 0.45 * d.k, h, 0.35, 5, c); else if (q < 0.55) d.rec(x + w * 0.25 * d.k, h, w * 0.5, 2, c); } }
function grua(d, x, h, c, s) { d.rec(x, 0, 0.8, h, c); d.rec(x - (s > 0 ? 6 : 19) * d.k, h, 25, 0.8, c); d.pol([[x - 0.2 * d.k, h], [x + 0.4 * d.k, h + 4.5], [x + 1 * d.k, h]], c); d.rec(x - (s > 0 ? 6 : -4) * d.k, h - 2, 2.2, 2, '#8d969f'); d.g.strokeStyle = c; d.g.lineWidth = 1.2; d.g.beginPath(); d.g.moveTo(x + s * 17 * d.k, d.Y(h)); d.g.lineTo(x + 0.4 * d.k, d.Y(h + 4.5)); d.g.lineTo(x - s * 5 * d.k, d.Y(h)); d.g.stroke(); d.rec(x + s * 11 * d.k, h - 9, 0.25, 9, '#59616b'); }
const niebla = (d, m, c, a) => { const q = d.g.createLinearGradient(0, d.Y(0), 0, d.Y(m)); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); d.g.globalCompositeOperation = 'source-atop'; d.g.fillStyle = q; d.g.fillRect(0, 0, W, H); d.g.globalCompositeOperation = 'source-over'; };
const nubes = (d, n) => { for (let i = 0; i < n; i++) { const x = ((i + R(0.7)) * W) / n, y = R(72, 30), s = R(1.5, 0.8); for (const [a, b, r] of [[-9, 0, 4], [-4, 1.8, 5.2], [2.5, 2.6, 6], [8.5, 0.6, 4.4]]) d.cir(x + a * s * d.k, y + b * s - 0.9, r * s, '#d9eaf5', 0.72); for (const [a, b, r] of [[-9, 0, 4], [-4, 1.8, 5.2], [2.5, 2.6, 6], [8.5, 0.6, 4.4]]) d.cir(x + a * s * d.k, y + b * s, r * s * 0.95, '#ffffff', 0.7); } };
const V1 = ['#3fa34d', '#4fbb5d', '#358f45'];
const TIPOS = {
  montes: { cerca: (d) => { lomas(d, 11, 4, 3, '#8fce7c'); const h = lomas(d, 7.5, 3, 4, '#74bd5f'); arboles(d, h, 95, V1); }, medio: (d) => { montes(d, 15, 17, 32, '#86c7a4', '#62aa93'); lomas(d, 9, 3, 5, '#7fc593'); niebla(d, 26, '200,234,245', 0.6); }, lejos: (d) => { montes(d, 11, 34, 58, '#a9c8e6', '#86abd4', ['#ffffff', '#dbe9f7']); niebla(d, 46, '214,239,249', 0.9); } },
  ciudad: { cerca: (d) => { const h = lomas(d, 7, 2.6, 4, '#7cc468'); casas(d, h, 17); arboles(d, h, 75, V1); }, medio: (d) => { edificios(d, 46, 13, 31, ['#ffc98a', '#ff9f86', '#8fc7e8', '#ffe09a', '#a9d8b8', '#c3b4e6'], '#eaf7ff'); grua(d, 260, 36, '#f0a020', 1); grua(d, 980, 40, '#e8604c', -1); grua(d, 1560, 34, '#f0a020', 1); niebla(d, 30, '205,234,246', 0.55); }, lejos: (d) => { montes(d, 7, 22, 34, '#c0dcee', '#b2d2e9'); edificios(d, 58, 20, 54, ['#a9cbe4', '#b7d5ea', '#9cc2df']); niebla(d, 48, '218,240,250', 0.85); } },
};
function crear(scene, tipo) {
  const G = new THREE.Group(); G.name = 'horizonte'; sd = 77;
  const capa = (r, alto, y0, dib, o) => { // tres anillos: el de abajo estira la última fila de la imagen y tapa el vacío
    const n = 48, P = [], U = [], I = [];
    [[-70, 0.004], [y0, 0.004], [y0 + alto, 1]].forEach(([y, v]) => { for (let i = 0; i <= n; i++) { const a = (i / n) * T; P.push(Math.sin(a) * r, y, Math.cos(a) * r); U.push((i / n) * 2, v); } });
    for (let f = 0; f < 2; f++) for (let i = 0; i < n; i++) { const a = f * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const t = new THREE.CanvasTexture(lienzo(alto, dib)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.renderOrder = o; m.frustumCulled = false; G.add(m); return m;
  };
  const cielo = new THREE.SphereGeometry(240, 24, 16), q = cielo.attributes.position, C = [], a = new THREE.Color('#e2f5fc'), b = new THREE.Color('#58b6ec'), c = new THREE.Color();
  for (let i = 0; i < q.count; i++) { c.copy(a).lerp(b, Math.min(1, Math.max(0, q.getY(i) / 150)) ** 0.8); C.push(c.r, c.g, c.b); } cielo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const s = new THREE.Mesh(cielo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); s.renderOrder = -10; G.add(s);
  G.userData.nubes = capa(225, 95, -5, (d) => nubes(d, 11), -9);
  const t = TIPOS[tipo]; capa(200, 77, -5, t.lejos, -8); capa(150, 58, -5, t.medio, -7); capa(108, 41, -4, t.cerca, -6);
  scene.add(G); return G;
}
// Cada misión sale con un paisaje al azar. Los dibujos se hacen una sola vez y se guardan.
const hechos = {}; let actual = null;
export const paisajes = Object.keys(TIPOS);
export function sortear(scene, tipo = paisajes[(Math.random() * paisajes.length) | 0]) {
  if (actual) actual.visible = false;
  actual = hechos[tipo] || (hechos[tipo] = crear(scene, tipo)); actual.visible = true;
  return tipo;
}
// Cuánto se dibuja: 0 nada (vista desde arriba), 1 solo lo más cercano (gráficos mínimos), 2 todo
export const fondo = (n) => { if (!actual) return; actual.visible = n > 0; actual.children.forEach((c, i, L) => { c.visible = n > 1 || i === L.length - 1; }); };
export const moverNubes = (t) => { if (actual) actual.userData.nubes.rotation.y = t * 0.004; };
