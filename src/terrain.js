// Terreno deformable: una grilla de alturas que se puede cavar, rellenar y alisar.
import * as THREE from 'three';

export const N = 160, S = 0.75, HALF = (N * S) / 2, W = N + 1, CELL = S * S;
export const SITE = 8; // mitad del lado de la obra (centrada en 0,0)
export const TOL = 0.3; // tolerancia para considerar "nivelado"
const MAX_STEP = 0.95; // desnivel máximo entre vértices vecinos (la tierra se desmorona)

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const GRASS = new THREE.Color('#7cc65a'), GRASS2 = new THREE.Color('#6ab84e'), DIRT = new THREE.Color('#c08a55'),
  DUG = new THREE.Color('#8f5f38'), CEM = new THREE.Color('#c9ced3'), ASF = new THREE.Color('#2f3338'), ESC = new THREE.Color('#a89f92'), HIGH = new THREE.Color('#ff7a2f'),
  LOW = new THREE.Color('#3f8cff'), OK = new THREE.Color('#58d66b');

export class Terrain {
  constructor() {
    const n = W * W;
    this.h = new Float32Array(n);
    this.dirt = new Float32Array(n);
    this.dug = new Float32Array(n);
    this.cem = new Float32Array(n);
    this.asf = new Float32Array(n); // asfalto derramado
    this.esc = new Float32Array(n); // escombros volcados
    this.lock = new Uint8Array(n);
    this.pos = new Float32Array(n * 3);
    this.nor = new Float32Array(n * 3);
    this.col = new Float32Array(n * 3);
    this.showLevel = true;
    this.decks = []; // tableros de puente por donde se puede andar: {x0, x1, z0, z1, y}
    this.onChange = null;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = i * S - HALF, z = j * S - HALF;
      this.h[k] = this.baseHeight(x, z);
      const d = Math.min(Math.hypot(x * 0.8, z) - 14, Math.hypot((x - 23) * 0.8, z + 3) - 13,
        Math.hypot(x + 30, z - 10) - 7, Math.hypot(x + 30, z + 24) - 9);
      this.dirt[k] = 1 - smooth(0, 5, d + Math.sin(x * 0.9) + Math.cos(z * 1.1));
    }
    const g = (this.geo = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    // En cuadros que comparten los mismos puntos: así no se dibuja lo que queda fuera de la pantalla
    const mt = new THREE.MeshLambertMaterial({ vertexColors: true }), Q = N / 8; this.mesh = new THREE.Group();
    for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) {
      const idx = new Uint32Array(Q * Q * 6), q = new THREE.BufferGeometry(); let p = 0;
      for (let j = v * Q; j < (v + 1) * Q; j++) for (let i = u * Q; i < (u + 1) * Q; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx[p++] = a; idx[p++] = c; idx[p++] = b; idx[p++] = b; idx[p++] = c; idx[p++] = d; }
      for (const k of ['position', 'normal', 'color']) q.setAttribute(k, g.attributes[k]);
      q.setIndex(new THREE.BufferAttribute(idx, 1)); q.boundingSphere = new THREE.Sphere(new THREE.Vector3((u + 0.5) * Q * S - HALF, 2, (v + 0.5) * Q * S - HALF), Q * S * 0.71 + 8);
      const m = new THREE.Mesh(q, mt); m.receiveShadow = true; this.mesh.add(m);
    }
    this.dirtyAll();
  }
  baseHeight(x, z) {
    const r = Math.max(Math.abs(x), Math.abs(z));
    let h = r > 50 ? Math.min(7, (r - 50) ** 2 * 0.09) * (0.8 + 0.2 * Math.sin(x * 0.3) * Math.cos(z * 0.27)) : 0;
    const ramp = (x0, z0, len, hw, top) => {
      const t = (x - x0) / len;
      if (t > 0 && t <= 1 && Math.abs(z - z0) < hw) h = Math.max(h, t * top);
    };
    ramp(-42, -24, 11, 3.5, 3);
    ramp(24, 34, 10, 3.5, 2.4);
    return h;
  }
  index(i, j) { return j * W + i; }
  inSite(x, z, m = 0) { return Math.abs(x) <= SITE + m && Math.abs(z) <= SITE + m; }
  height(x, z) {
    const u = clamp((x + HALF) / S, 0, N - 0.001), v = clamp((z + HALF) / S, 0, N - 0.001);
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i, h = this.h;
    return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + W] * (1 - a) + h[k + W + 1] * a) * b;
  }
  normal(x, z, out) {
    const e = 0.5, dx = this.height(x + e, z) - this.height(x - e, z), dz = this.height(x, z + e) - this.height(x, z - e);
    const l = Math.hypot(dx, 2 * e, dz);
    out.x = -dx / l; out.y = (2 * e) / l; out.z = -dz / l;
    return out;
  }
  // Piso real para algo que está a la altura y: el terreno, o el tablero de un puente si está encima
  top(x, z, y) {
    let h = this.height(x, z);
    for (const d of this.decks) if (y > d.y - 0.7 && x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1) h = Math.max(h, d.y);
    return h;
  }
  topNormal(x, z, y, out) {
    if (!this.decks.length) return this.normal(x, z, out);
    const e = 0.5, dx = this.top(x + e, z, y) - this.top(x - e, z, y), dz = this.top(x, z + e, y) - this.top(x, z - e, y), l = Math.hypot(dx, 2 * e, dz);
    out.x = -dx / l; out.y = (2 * e) / l; out.z = -dz / l; return out;
  }
  dirtyAll() { this.d = [0, 0, N, N]; }
  dirty(i0, j0, i1, j1) {
    const d = this.d;
    if (!d) this.d = [i0, j0, i1, j1];
    else { d[0] = Math.min(d[0], i0); d[1] = Math.min(d[1], j0); d[2] = Math.max(d[2], i1); d[3] = Math.max(d[3], j1); }
  }
  range(x, z, r) {
    return [clamp(Math.floor((x - r + HALF) / S), 0, N), clamp(Math.floor((z - r + HALF) / S), 0, N),
      clamp(Math.ceil((x + r + HALF) / S), 0, N), clamp(Math.ceil((z + r + HALF) / S), 0, N)];
  }
  each(x, z, r, fn) {
    const [i0, j0, i1, j1] = this.range(x, z, r);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * W + i;
      if (!this.lock[k]) fn(k, i * S - HALF, j * S - HALF);
    }
    this.dirty(i0, j0, i1, j1);
  }
  // Saca tierra hasta juntar `vol`; devuelve lo que pudo sacar.
  dig(x, z, r, vol, minH = -5) {
    let sum = 0;
    const w = [];
    this.each(x, z, r, (k, vx, vz) => {
      const q = 1 - ((vx - x) ** 2 + (vz - z) ** 2) / (r * r);
      if (q > 0 && this.h[k] > minH) { w.push([k, q]); sum += q; }
    });
    let got = 0;
    for (const [k, q] of w) {
      const c = Math.min((vol * q) / sum / CELL, this.h[k] - minH);
      this.h[k] -= c; got += c * CELL;
      this.dug[k] = 1; this.cem[k] = 0; this.asf[k] = 0; this.esc[k] = 0;
    }
    this.relax(x, z, r + 2);
    return got;
  }
  deposit(x, z, r, vol, asf = 0, esc = 0) {
    let sum = 0;
    const w = [];
    this.each(x, z, r, (k, vx, vz) => {
      const q = 1 - ((vx - x) ** 2 + (vz - z) ** 2) / (r * r);
      if (q > 0) { w.push([k, q]); sum += q; }
    });
    for (const [k, q] of w) { this.h[k] += (vol * q) / sum / CELL; this.dug[k] = 1; this.cem[k] = 0; this.asf[k] = asf; this.esc[k] = esc; }
    this.relax(x, z, r + 2);
  }
  splat(x, z, r) { this.each(x, z, r, (k, vx, vz) => { if (Math.hypot(vx - x, vz - z) < r) this.cem[k] = Math.min(1, this.cem[k] + 0.25); }); }
  asfaltar(x, z, yaw, hx, hz, max) { // mancha rectangular de hasta `max` metros cuadrados; devuelve lo que pintó de nuevo
    let n = 0;
    const s = Math.sin(yaw), c = Math.cos(yaw);
    this.each(x, z, hx + hz, (k, vx, vz) => { const a = vx - x, b = vz - z; if (Math.abs(a * c - b * s) < hx && Math.abs(a * s + b * c) < hz && this.asf[k] < 1 && n * CELL < max) { this.asf[k] = 1; n++; } });
    return n * CELL;
  }
  limpiarEscombros() { this.esc.fill(0); this.dirtyAll(); }
  limpiarAsfalto() { this.asf.fill(0); for (const k of this.fijo || []) this.asf[k] = 1; this.dirtyAll(); }
  aplanar(x, z, hx, hz, fijo) { // piso parejo para un edificio; fijo: no se puede cavar
    this.lockArea(x, z, hx, hz, fijo ? 1 : 0);
    if (fijo) for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if (Math.abs(i * S - HALF - x) <= hx && Math.abs(j * S - HALF - z) <= hz) { const k = j * W + i; this.h[k] = 0; this.dug[k] = 0; this.cem[k] = 0; this.dirt[k] = 1; }
    this.dirtyAll(); this.onChange && this.onChange(x, z, hx + hz);
  }
  carril(x0, z0, hondo) { // zanja con los costados en rampa, desde x0 hasta el borde del mapa: por ahí entra el semi. No se puede cavar
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const x = i * S - HALF, z = Math.abs(j * S - HALF - z0), k = j * W + i, e = clamp((x - x0) / 2, 0, 1) * clamp((3.8 - z) / 1.6, 0, 1);
      if (e <= 0.02 || (z >= 3 && x >= 50)) continue;
      this.h[k] = -hondo * e; this.dirt[k] = 1; this.cem[k] = 0.85; this.lock[k] = 1;
    }
    this.dirtyAll();
  }
  relax(x, z, r, it = 3, step = MAX_STEP) {
    const [i0, j0, i1, j1] = this.range(x, z, r), h = this.h;
    const pair = (a, b) => {
      if (this.lock[a] || this.lock[b]) return;
      const d = h[a] - h[b];
      if (d > step) { const m = (d - step) * 0.45; h[a] -= m; h[b] += m; }
      else if (d < -step) { const m = (-d - step) * 0.45; h[a] += m; h[b] -= m; }
    };
    while (it--) for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const k = j * W + i; pair(k, k + 1); pair(k, k + W); }
    this.dirty(i0, j0, i1, j1);
    this.onChange && this.onChange(x, z, r);
  }
  lockArea(x, z, hx, hz, v = 1) {
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++)
      if (Math.abs(i * S - HALF - x) <= hx && Math.abs(j * S - HALF - z) <= hz) this.lock[j * W + i] = v;
  }
  // Prepara la obra: una montaña, un pozo y lomitas, distintos según el número de obra.
  roughSite(n, viejo) { // viejo: deja lugar plano para el edificio a demoler
    this.clearBridge();
    this.lockArea(0, 0, SITE, SITE, 0);
    const f = n % 2 ? -1 : 1;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const x = i * S - HALF, z = j * S - HALF;
      if (!this.inSite(x, z, 1)) continue;
      const edge = smooth(SITE + 0.6, SITE - 1.5, Math.max(Math.abs(x), Math.abs(z)));
      const bump = (cx, cz, r, hh) => hh * smooth(r, 0, Math.hypot(x - cx, z - cz));
      const k = j * W + i;
      this.h[k] = edge * (bump(-3.6, 3.4, 4.4, 2.7) + (viejo ? bump(-3.6, -4, 4.2, -1.5) + bump(4.3, 6.4, 2.6, 0.9) + bump(4.3, -6.4, 2.6, 0.8)
        : bump(4 * f, -3.6, 4.2, -1.5) + bump(4.5, 4 * f, 2.8, 0.9) + bump(-4.5 * f, -4.5, 2.6, 0.8)) + 0.1 * Math.sin(x * 1.7) * Math.cos(z * 1.3));
      this.dirt[k] = 1; this.dug[k] = 0; this.cem[k] = 0;
    }
    this.showLevel = true;
    this.dirtyAll();
  }
  levelProgress() {
    let ok = 0, n = 0;
    this.eachSite((k) => { n++; if (Math.abs(this.h[k]) < TOL) ok++; });
    return ok / n;
  }
  eachSite(fn) {
    const [i0, j0, i1, j1] = this.range(0, 0, SITE);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++)
      if (this.inSite(i * S - HALF, j * S - HALF)) fn(j * W + i);
  }
  finishSite() {
    this.eachSite((k) => { this.h[k] = 0; });
    this.lockArea(0, 0, SITE, SITE, 1);
    this.showLevel = false;
    this.relax(0, 0, SITE + 4, 6);
    this.dirtyAll();
  }
  // Cauce de agua en la obra y una rampa a cada lado para subir al puente
  makeBridge(top) {
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const x = Math.abs(i * S - HALF), z = Math.abs(j * S - HALF), k = j * W + i;
      if (x > 16.6 || z > 8.1 || (x > 12.4 && z >= 3.8)) continue;
      if (x > 12.4) { this.h[k] = 0; this.dug[k] = 0; this.dirt[k] = 1; this.lock[k] = 1; continue; } // la calle sigue un poco más allá de la rampa
      if (x < 4.6) { this.h[k] = -1.6 * smooth(7.6, 4, z); this.dug[k] = 1; }
      else if (z < 3.8) { this.h[k] = top * clamp((12 - x) / 6.7, 0, 1); this.cem[k] = 1; this.lock[k] = 1; }
      else if (x <= SITE) this.h[k] = 0;
    }
    this.bridge = true; this.dirtyAll(); this.onChange && this.onChange(0, 0, 14);
  }
  // El puente ya terminado, en la ciudad: el mismo arroyo y las mismas subidas, asfaltadas. No se puede cavar
  arroyo(x0, z0, top) {
    if (this.fijo) return;
    this.fijo = [];
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const x = Math.abs(i * S - HALF - x0), z = Math.abs(j * S - HALF - z0), k = j * W + i;
      if (x < 4.6 && z < 7.9) { this.h[k] = -1.6 * smooth(7.6, 4, z); this.dug[k] = 1; }
      else if (x < 12.4 && z < 3.8) { this.h[k] = top * clamp((12 - x) / 6.7, 0, 1); this.cem[k] = 1; if (z < 3) { this.asf[k] = 1; this.fijo.push(k); } }
      else continue;
      this.lock[k] = 1;
    }
    this.dirtyAll(); this.onChange && this.onChange(x0, z0, 14);
  }
  clearBridge() {
    if (!this.bridge) return;
    this.bridge = false; this.decks = [];
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const x = Math.abs(i * S - HALF), z = Math.abs(j * S - HALF), k = j * W + i;
      if (x <= 16.6 && z <= 3.8) { this.h[k] = 0; this.cem[k] = 0; this.lock[k] = 0; }
    }
  }
  flush() {
    if (!this.d) return;
    const i0 = Math.max(0, this.d[0] - 1), j0 = Math.max(0, this.d[1] - 1), i1 = Math.min(N, this.d[2] + 1), j1 = Math.min(N, this.d[3] + 1);
    this.d = null;
    const h = this.h, c = new THREE.Color();
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * W + i, o = k * 3, x = i * S - HALF, z = j * S - HALF;
      this.pos[o] = x; this.pos[o + 1] = h[k]; this.pos[o + 2] = z;
      const nx = h[i > 0 ? k - 1 : k] - h[i < N ? k + 1 : k], nz = h[j > 0 ? k - W : k] - h[j < N ? k + W : k], l = Math.hypot(nx, 2 * S, nz);
      this.nor[o] = nx / l; this.nor[o + 1] = (2 * S) / l; this.nor[o + 2] = nz / l;
      c.copy(((i >> 2) + (j >> 2)) & 1 ? GRASS : GRASS2).lerp(DIRT, this.dirt[k]).lerp(DUG, this.dug[k] * 0.75).lerp(ESC, this.esc[k] * 0.85).lerp(CEM, this.cem[k]).lerp(ASF, this.asf[k]);
      if (this.showLevel && this.inSite(x, z)) {
        const v = h[k];
        if (Math.abs(v) < TOL) c.lerp(OK, 0.45); else c.lerp(v > 0 ? HIGH : LOW, clamp(0.3 + Math.abs(v) * 0.3, 0, 0.75));
      }
      this.col[o] = c.r; this.col[o + 1] = c.g; this.col[o + 2] = c.b;
    }
    const at = this.geo.attributes;
    for (const a of [at.position, at.normal, at.color]) {
      if (a.updateRanges.length > 40) { a.clearUpdateRanges(); a.addUpdateRange(0, a.array.length); } else a.addUpdateRange(j0 * W * 3, (j1 - j0 + 1) * W * 3);
      a.needsUpdate = true;
    }
  }
}
