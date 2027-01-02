import * as THREE from 'three';
import { scene, terrain, ents, stepWorld, syncMeshes, updateParticles, castAim, G, DT, C } from './world.js';
import { machines, todas, byId, updateMachine, preStep, stepTools, attachPoint, heading, jump, sendHome, hooks, TRUCK_CAP, TANK, TOLVA, SCOOP } from './machines.js';
import { arreglar, avisoRoto, estado, color, updateDanio, iniciarDanio, rotos } from './danio.js';
import { abrirPlano, planoAbierto } from './plano.js';
import { obra, startObra, jugarObra, leccion, ocupada, alumnos, progreso, ULTIMA, loadCity, buildScenery, updateMissions, steps, hint, setToast, OBRAS } from './missions.js';
import { calle } from './calle.js';
import { audio } from './audio.js';
import { updateHyd } from './models.js';
import { sortear, moverNubes, fondo } from './horizonte.js';
import { sinPlaca, recordado, recordar, conSimples } from './liviano.js';
import { TACTIL, conDedo, iniciarTactil, pantallaCompleta } from './tactil.js';

const $ = (q) => document.querySelector(q), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const renderer = new THREE.WebGLRenderer({ antialias: !(sinPlaca || recordado), powerPreference: 'high-performance' });
document.body.prepend(renderer.domElement);
const cv = renderer.domElement;
renderer.shadowMap.enabled = true; renderer.localClippingEnabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
scene.background = new THREE.Color('#9fdcf5'); scene.fog = new THREE.Fog('#d3ecdf', 100, 360);
scene.add(new THREE.HemisphereLight('#ffffff', '#b9a07a', 1.9));
const sun = new THREE.DirectionalLight('#fff3da', 2.3);
sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 10, far: 170 });
sun.position.set(35, 70, 30); scene.add(sun, sun.target);

/* ---------- Calidad ---------- */
const Q = { mode: 'auto', lv: sinPlaca || recordado ? 0 : 3 }; // 0 mínimos, 1 bajos, 2 medios, 3 altos
function applyQ() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, [0.5, 0.8, 1, 1.25][Q.lv]));
  const sh = Q.lv > 1;
  if (sun.castShadow !== sh) sun.castShadow = sh;
  resize(); if (st.started) render(); // cambiar el tamaño borra la imagen: sin esto parpadea
}
let vw = 1, vh = 1;
function resize() { vw = innerWidth || 1280; vh = innerHeight || 720; renderer.setSize(vw, vh, false); layout(); }

/* ---------- Jugadores ---------- */
const st = { started: false, paused: true, n: 1, moon: false, mouse: 1 }; // mouse: de a dos, qué jugador lo usa (1 = el de la derecha)
try { if (localStorage.getItem('mouse') === '0') st.mouse = 0; } catch { /* sin guardado */ }
try { st.vista = localStorage.getItem('vista') === '1' ? 1 : 0; } catch { st.vista = 0; } // 1: desde arriba, en diagonal, como en los juegos de estrategia
const CUARTO = Math.PI / 2, diagonal = (y) => (Math.round(y / CUARTO - 0.5) + 0.5) * CUARTO;
class Player {
  get cam() { return st.vista ? this.orto : this.pers; }
  constructor(i) {
    this.i = i; this.pers = new THREE.PerspectiveCamera(50, 1, 0.3, 380); this.orto = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 420); this.giro = CUARTO * 1.5; this.yaw = 0; this.pitch = 0.55; this.zoom = 1; this.manual = 0;
    this.focus = new THREE.Vector3(); this.aim = { x: 0, y: 0, z: 0, ent: null }; this.off = { x: 0, z: 6 }; this.keysAim = false;
    this.inp = { t: 0, s: 0, lift: 0, hold: false, click: false, turbo: false };
    this.el = $('.p' + (i + 1)); this.hintEl = this.el.querySelector('.hint'); this.toastEl = this.el.querySelector('.toast'); this.info = this.el.querySelector('.info'); this.guia = this.el.querySelector('.guia');
    const ring = (this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.1, 6, 28), new THREE.MeshBasicMaterial({ color: i ? '#38d0f2' : '#ffe14d', depthTest: false, transparent: true, opacity: 0.9 })));
    ring.rotation.x = Math.PI / 2; ring.renderOrder = 9; scene.add(ring);
  }
  say(t) { this.toastEl.textContent = traducir(this, t); this.toastEl.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => this.toastEl.classList.remove('on'), 2300); }
  // En la misión 0 cada uno tiene su máquina asignada y no puede cambiar
  take(m, forzar) {
    if (!m || m === this.m) return;
    if (!forzar && leccion(this.i)) { if (leccion(this.i).m) return this.say('Primero completá el objetivo con esta máquina'); if (ocupada(m, this.i)) return this.say('Esa la necesita el otro jugador'); }
    if (m.player && m.player !== this) return this.say('¡Esa la está usando el otro jugador!');
    if (this.m) this.m.player = null;
    this.m = m; m.player = this; m.body.wakeUp && !m.fixed && m.body.wakeUp();
    this.yaw = st.vista ? this.giro : m.fixed ? 2.5 : heading(m.body); this.pitch = m.cam[1]; this.manual = 0; this.snap = true;
    this.off = m.fixed ? { x: 12, z: 8 } : { x: 0, z: 0 };
    if (!m.fixed) { const h = heading(m.body), d = m.id === 'cemento' ? -7 : 7; this.off = { x: Math.sin(h) * d, z: Math.cos(h) * d }; }
    this.reversa = this.vuelta = 0; this.venia = true;
    this.quieto = true; this.mov = 0; this.pausa = 0; // el brazo no se mueve hasta que se apunte de nuevo
    this.toque = null; this.infoKey = ''; drawBar();
  }
}
// Al mover la cámara el brazo se queda quieto: vuelve a seguir al mouse cuando se lo mueve, pasado 1 segundo
const congelar = (p) => { if (!p.keysAim) { p.quieto = true; p.mov = 0; p.pausa = 1; } };
// Con el dedo se recuerda el lugar de la obra que se tocó: mover la cámara no cambia adónde se apunta ni frena el brazo
const congelarPorCamara = (p) => { if (!TACTIL) congelar(p); };
const players = [new Player(0), new Player(1)];
const active = () => players.slice(0, st.n);
const delMouse = () => players[st.n === 2 ? st.mouse : 0];
// Lo mismo cada vez que la pantalla cambia sola y el mouse queda apuntando a otro lado sin querer: menús, misiones, ventana, máquina recuperada
const congelarTodo = () => players.forEach(congelar);
const recuperada = (p) => { const mal = !!p.m && !!(p.m.rota || p.m.fallen); if (p.mal === p.m && !mal && p.m) congelar(p); p.mal = mal ? p.m : null; };
if (!TACTIL) { addEventListener('focus', congelarTodo); document.documentElement.addEventListener('pointerenter', congelarTodo); } // con el dedo, cada toque cuenta como entrar
setToast((t, i) => active().forEach((p) => (i === undefined || p.i === i) && p.say(t)));
function haciaObjetivo(p) { const h = hint([p.m]), f = p.focus; if (!h.at) return null; const c = p.m.fixed ? { x: 9, z: -4 } : p.m.body.position, dx = h.at.x - c.x, dz = h.at.z - c.z; return Math.hypot(dx, dz) < 2 ? null : Math.atan2(dx, dz) + (p.m.id === 'grua' ? 0.4 : 0); } // un poco de costado, para que la grúa no tape
// Misión 0: sube a cada jugador a la máquina de su lección. i: el que cambia (sin i, los dos)
function asignar(i) {
  if (!leccion()) return drawBar();
  const P = active(), cambia = P.filter((p) => i === undefined || p.i === i), L = P.map((p) => leccion(p.i) || {}), mueve = new Set(cambia);
  P.forEach((p, k) => { if (p.m && (L[k].m ? p.m !== L[k].m : ocupada(p.m, p.i))) { p.m.player = null; p.m = null; mueve.add(p); } });
  P.forEach((p, k) => { if (L[k].m) p.take(L[k].m, true); });
  for (const p of P) if (!p.m) p.take(machines.find((m) => !m.player && !ocupada(m, p.i)), true);
  for (const p of cambia) { const y = leccion(p.i)?.m ? haciaObjetivo(p) : null; if (y !== null) { p.buscar = 1.6; if (!st.vista) p.yaw = y; } }
  mueve.forEach(congelar); drawBar();
}
// Suelta las teclas del que cambia, para que la máquina nueva no salga andando; el otro sigue como venía
hooks.leccion = (i) => { if (i === undefined || st.n === 1) clearInput(); else soltar(i); asignar(i); };
// El que tiene el mouse apunta con él; de a dos, el otro apunta con I J K L
function repartirMouse() { delMouse().keysAim = false; if (st.n === 2) aPuntoDeTeclas(players[1 - st.mouse]); congelarTodo(); }
function pasarMouse() { st.mouse = 1 - st.mouse; try { localStorage.setItem('mouse', st.mouse); } catch { /* sin guardado */ } repartirMouse(); menuText(); }
function setPlayers(n) {
  st.n = n;
  if (n === 2 && !players[1].m) players[1].take([byId.volcador, byId.topadora, byId.torre].find((m) => !m.player), true);
  if (n === 1 && players[1].m) { players[1].m.player = null; players[1].m = null; }
  alumnos(n); asignar();
  repartirMouse();
  document.body.classList.toggle('split', n === 2); resize(); congelarTodo(); drawBar();
}
function layout() {
  const w = st.n === 2 ? vw / 2 : vw;
  players.forEach((p, i) => {
    p.el.style.display = i < st.n ? 'block' : 'none'; p.el.style.left = i * w + 'px'; p.el.style.width = w + 'px';
    p.vx = i * w; p.w = w; p.pers.aspect = w / vh; p.pers.fov = st.n === 2 ? 58 : 50; p.pers.updateProjectionMatrix();
  });
}
/* ---------- Entrada ---------- */
const down = new Set(), hit = new Set(), lanzado = new Set(), toques = {}, IMPULSO = new Set(['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown']);
const mouse = { x: 0, y: 0, l: false, r: false, wheel: 0, click: false };
const PREV = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Quote', 'Period', 'Enter', 'PageUp', 'PageDown']);
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (planoAbierto()) return;
  if (e.code === 'Escape' && st.started && !e.repeat) return pause(!st.paused);
  if (st.paused) return;
  if (PREV.has(e.code)) e.preventDefault();
  if (!e.repeat) {
    down.add(e.code); hit.add(e.code);
    // Doble toque para adelante o atrás = turbo mientras no se suelte (muchos teclados no leen tres teclas juntas)
    const t = performance.now(); if (IMPULSO.has(e.code)) { if (t - (toques[e.code] || -1e4) < 320) lanzado.add(e.code); toques[e.code] = t; }
  }
});
addEventListener('keyup', (e) => { if (e.key === 'Shift' && !e.shiftKey) { down.delete('ShiftLeft'); down.delete('ShiftRight'); } down.delete(e.code); lanzado.delete(e.code); });
const clearInput = () => { down.clear(); lanzado.clear(); hit.clear(); mouse.l = mouse.r = mouse.click = false; };
const TECLAS2 = /^(Arrow|Page|Key[MNB]$|Period|Comma|Enter|ShiftRight)/;
const APUNTAR = /^Key[IJKLPUO]$/, esDelDos = (c) => (APUNTAR.test(c) ? st.mouse === 0 : TECLAS2.test(c)); // apunta con teclas el que no tiene el mouse
function soltar(i) { for (const s of [down, lanzado, hit]) for (const c of [...s]) if (esDelDos(c) === (i === 1)) s.delete(c); if (i === delMouse().i) mouse.l = mouse.r = mouse.click = false; }
addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => { if (document.hidden && st.started && !st.paused) pause(true); });
addEventListener('contextmenu', (e) => e.preventDefault());
const girarCamara = (p, dx, dy) => { if (st.vista) { p.yaw -= dx * 0.006; p.giro = diagonal(p.yaw); p.manual = 0.35; return; } p.yaw -= dx * 0.006; p.pitch = clamp(p.pitch + dy * 0.004, 0.12, 1.4); p.manual = 3; };
const escalarZoom = (p, k) => { p.zoom = clamp(p.zoom * k, 0.6, 1.9); };
function escucharMouse() {
cv.addEventListener('pointerdown', (e) => { if (performance.now() - st.volvio < 400) return; /* segundo clic de un doble clic en el menú */ cv.setPointerCapture(e.pointerId); mouse.x = e.clientX; mouse.y = e.clientY; if (e.button === 0) { mouse.l = mouse.click = true; if (!delMouse().m?.fixed) delMouse().keysAim = false; } else mouse.r = true; });
cv.addEventListener('pointerup', (e) => { if (e.button === 0) mouse.l = false; else mouse.r = false; });
cv.addEventListener('pointermove', (e) => {
  const p = delMouse();
  if (mouse.r) { girarCamara(p, e.clientX - mouse.x, e.clientY - mouse.y); congelar(p); }
  else {
    const d = Math.abs(e.clientX - mouse.x) + Math.abs(e.clientY - mouse.y);
    // Apuntando la grúa torre con las teclas, un roce del mouse no le cambia el lugar
    if (d > 2 && (!p.m?.fixed || (p.roce = (p.roce || 0) + d) > 40)) p.keysAim = false;
    if (!(p.pausa > 0) && (p.mov += d) > 12) p.quieto = false;
  }
  mouse.x = e.clientX; mouse.y = e.clientY;
});
}
if (TACTIL) {
  mouse.x = innerWidth / 2; mouse.y = innerHeight / 2;
  const p = players[0];
  iniciarTactil({
    cv, down, hit,
    apuntar(x, y) { mouse.x = x; mouse.y = y; p.keysAim = p.quieto = false; p.pausa = 0; p.toque = null; },
    recordar() { const { x, y } = mouse, { toque, quieto } = p; return () => { mouse.x = x; mouse.y = y; p.toque = toque; p.quieto = quieto; }; },
    moverCamara(dx, dy, k) { girarCamara(p, dx, dy); escalarZoom(p, k); },
  });
  p.guia.onclick = () => { p.buscar = 1.6; };
} else escucharMouse();
cv.addEventListener('wheel', (e) => { e.preventDefault(); mouse.wheel -= Math.sign(e.deltaY); }, { passive: false });
const ax = (a, b) => (down.has(a) ? 1 : 0) - (down.has(b) ? 1 : 0), any = (...k) => k.some((c) => down.has(c)), hits = (...k) => k.some((c) => hit.has(c));
// Apuntar con I J K L: mueve un punto alrededor de la máquina
// Las cosas finas (la antena) se eligen apuntando cerca: no hace falta acertarles justo. fino = [abajo, arriba] a lo largo de la pieza
const fp = new C.Vec3(), CERCA = 1.5;
function buscarFino(o, d, aim) {
  const largo = Math.hypot(aim.x - o.x, aim.y - o.y, aim.z - o.z) + 3; let mejor = null, md = CERCA;
  for (const e of ents) if (e.fino && !e.slot && !e.carrier) for (let i = 0; i <= 8; i++) {
    e.body.pointToWorldFrame(fp.set(0, e.fino[0] + ((e.fino[1] - e.fino[0]) * i) / 8, 0), fp);
    const x = fp.x - o.x, y = fp.y - o.y, z = fp.z - o.z, t = x * d.x + y * d.y + z * d.z, q = Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t);
    if (t > 0 && t < largo && q < md) { md = q; mejor = e; }
  }
  return mejor;
}
function aPuntoDeTeclas(p) { const o = p.m.body.position; p.keysAim = true; p.off = { x: p.aim.x - o.x, z: p.aim.z - o.z }; }
function apuntarConTeclas(p, dt) {
  const x = ax('KeyJ', 'KeyL'), z = ax('KeyI', 'KeyK');
  if (!x && !z) return;
  p.quieto = false; if (!p.keysAim) aPuntoDeTeclas(p);
  moverPunto(p, x, z, (p.m.crane ? 13 : 9) * dt);
}
function moverPunto(p, x, z, v) {
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
  p.off.x += (z * s + x * c) * v; p.off.z += (z * c - x * s) * v;
  const l = Math.hypot(p.off.x, p.off.z), max = (p.m.maxR || 10) + 1; if (l > max) { p.off.x *= max / l; p.off.z *= max / l; }
}
// La grúa torre no se desplaza: las teclas de manejar mueven el lugar adonde apunta, desde donde está el gancho
function apuntarTorre(p, dt) {
  const { t, s, turbo } = p.inp, m = p.m;
  if (!t && !s) { p.venia = false; return; }
  if (!m.fixed || m.fallen || p.venia) return; // venia: la tecla quedó apretada de la máquina anterior
  if (!p.keysAim || p.quieto) { p.keysAim = true; p.off = { x: m.hook.x - m.body.position.x, z: m.hook.z - m.body.position.z }; }
  p.quieto = false; p.roce = 0; p.toque = null;
  moverPunto(p, s, t, (turbo ? 13 : 8) * dt);
}
function rueda(p, dt) {
  if (mouse.wheel) { if (p.m.crane || p.m.id === 'excavadora') p.wl = clamp((p.wl || 0) + mouse.wheel * 0.09, -0.4, 0.4); else escalarZoom(p, 1 - mouse.wheel * 0.08); }
  if (p.wl) { p.inp.lift += Math.sign(p.wl) * 1.4; p.wl = Math.abs(p.wl) <= dt ? 0 : p.wl - Math.sign(p.wl) * dt; }
}
// De a dos: el 1 maneja con WASD y el 2 con las flechas. Uno apunta con el mouse (se elige en el menú) y el otro con I J K L y P. De a uno sirve todo.
function readInput(dt) {
  const [a, b] = players, solo = st.n === 1, I = a.inp, J = b.inp, raton = delMouse(), conTeclas = solo ? a : players[1 - raton.i];
  active().forEach(recuperada);
  if (raton.pausa > 0 && !mouse.r) raton.pausa -= dt;
  const flechasT = ax('ArrowUp', 'ArrowDown'), flechasS = ax('ArrowLeft', 'ArrowRight'), pagina = ax('PageUp', 'PageDown');
  // Turbo de las flechas: Shift derecho. Espacio queda solo para WASD: muchos teclados no leen Espacio + ↑ + ←
  const turboF = any('ShiftRight', 'Enter') || lanzado.has('ArrowUp') || lanzado.has('ArrowDown'), flechas = any('ArrowUp', 'ArrowDown') && !any('KeyW', 'KeyS');
  I.t = clamp(ax('KeyW', 'KeyS') + (solo ? flechasT : 0), -1, 1);
  I.s = clamp(ax('KeyA', 'KeyD') + (solo ? flechasS : 0), -1, 1);
  I.lift = ax('KeyR', 'KeyF') + (solo ? pagina : 0);
  I.turbo = (!(solo && flechas) && any('Space', 'ShiftLeft')) || lanzado.has('KeyW') || lanzado.has('KeyS') || (solo && turboF);
  if (!solo) Object.assign(J, { t: flechasT, s: flechasS, lift: pagina, turbo: turboF });
  conTeclas.inp.lift = clamp(conTeclas.inp.lift + ax('KeyU', 'KeyO'), -1, 1);
  for (const p of active()) { p.inp.hold = (p === raton && mouse.l) || (p === conTeclas && down.has('KeyP')); p.inp.click = (p === raton && mouse.click) || (p === conTeclas && hits('KeyP')); }
  rueda(raton, dt);
  apuntarConTeclas(conTeclas, dt); for (const p of active()) apuntarTorre(p, dt);
  for (const p of active()) if (p.inp.click) p.quieto = false;
  const cy = ax('KeyQ', 'KeyE'); if (st.vista) { const g = (hits('KeyQ') ? 1 : 0) - (hits('KeyE') ? 1 : 0); if (g) { a.giro = diagonal(a.giro + g * CUARTO); a.manual = 0; congelarPorCamara(a); } } else if (cy) { a.yaw += cy * 1.9 * dt; a.manual = 3; congelarPorCamara(a); }
  if (hits('KeyC')) { congelarPorCamara(a); a.zoom = a.zoom < 0.9 ? 1 : a.zoom < 1.2 ? 1.5 : 0.65; }
  for (let i = 0; i < machines.length; i++) if (hits('Digit' + (i + 1), 'Numpad' + (i + 1))) a.take(machines[i]);
  if (hits('KeyG')) moon();
  const acciones = (p, cambiar, bocina, reparar, saltar) => {
    if (hits(cambiar)) for (let k = 1; k <= machines.length; k++) { const m = machines[(p.m.num - 1 + k) % machines.length]; if (!m.player) { p.take(m); break; } }
    if (hits(bocina)) audio.horn();
    if (hits(reparar)) { arreglar(p.m); congelar(p); }
    if (hits(saltar)) jump(p.m);
  };
  acciones(a, 'Tab', 'KeyH', 'KeyT', 'KeyX');
  acciones(solo ? a : b, 'KeyM', 'KeyN', 'KeyB', 'Period');
  hit.clear(); mouse.click = false; mouse.wheel = 0;
}
function moon() { st.moon = !st.moon; G.gravity = st.moon ? -4 : -20; ents.forEach((e) => e.mass && e.body.wakeUp()); active().forEach((p) => p.say(st.moon ? '¡Gravedad lunar!' : 'Gravedad normal')); menuText(); }

/* ---------- Cámara y puntería ---------- */
/* Vista desde arriba: cámara en diagonal que no gira con la máquina. Solo de a cuartos de vuelta */
const BAJA = 0.56; // inclinación
function camArriba(p, dt) {
  const m = p.m, b = m.body.position, k = p.cam, mira = p.buscar > 0 || down.has(p.i ? 'Comma' : 'KeyV') || (st.n === 1 && down.has('Comma'));
  if (p.buscar > 0) p.buscar -= dt;
  if (p.manual <= 0) { const g = wrap(p.giro - p.yaw); p.yaw = Math.abs(g) < 0.002 ? p.giro : p.yaw + g * (1 - Math.exp(-7 * dt)); }
  v3.set(b.x, b.y + 1, b.z); if (m.fixed) v3.set(3, 4, -3); if (m.crane) v3.lerp(m.hook, m.fixed ? 0.45 : 0.4);
  const q = mira && hint([m]).at; if (q) { v3.set(q.x, 1, q.z); if (!p.miraba) congelarPorCamara(p); } p.miraba = !!q;
  if (p.snap) p.focus.copy(v3); else p.focus.lerp(v3, 1 - Math.exp(-(q ? 5 : 9) * dt)); p.snap = false;
  for (const s of G.shakes) p.shake = Math.max(p.shake || 0, s.a * clamp(1.3 - Math.hypot(s.x - p.focus.x, s.z - p.focus.z) / 40, 0, 1));
  p.shake = (p.shake || 0) * Math.exp(-6 * dt);
  const alto = Math.min(62, (m.fixed ? 42 : m.crane ? 34 : 25) * p.zoom * (st.n === 2 ? 1.25 : 1)), an = (alto * p.w) / vh, c = Math.cos(BAJA) * 150;
  k.top = alto / 2; k.bottom = -alto / 2; k.right = an / 2; k.left = -an / 2; k.updateProjectionMatrix();
  v3.copy(p.focus); v3.y += Math.sin(time * 61 + p.i) * p.shake; v3.x += Math.sin(time * 47) * p.shake * 0.6;
  k.position.set(v3.x - Math.sin(p.yaw) * c, v3.y + Math.sin(BAJA) * 150, v3.z - Math.cos(p.yaw) * c); k.lookAt(v3); k.updateMatrixWorld();
}
// Marcas en el piso: un aro alrededor de cada máquina que se maneja (se ve también cuando algo la tapa) y, con carga en la grúa, el lugar donde caería
const plano = (a, b, n, c) => { const o = new THREE.Mesh(new THREE.RingGeometry(a, b, n).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false })); o.renderOrder = 8; o.visible = false; scene.add(o); return o; };
players.forEach((p) => { p.aro = plano(3.1, 3.4, 40, p.i ? '#38d0f2' : '#ffe14d'); p.sombra = plano(0.82, 1, 4, '#ffffff'); p.sombra.material.depthTest = false; p.tapT = 0; });
const toca = { x: 0, y: 0, z: 0, ent: null };
function marcas(p, dt) {
  const m = p.m, on = st.started && p.i < st.n && !!m, e = on && m.crane && m.cargo;
  p.aro.visible = on && !!st.vista && !m.fixed && !m.carrier; p.sombra.visible = !!e && (!!st.vista || Q.lv === 0);
  if (p.aro.visible) {
    const b = m.body.position; p.aro.position.set(b.x, terrain.top(b.x, b.z, b.y) + 0.15, b.z);
    if ((p.tapT -= dt) < 0) { p.tapT = 0.2; p.cam.getWorldDirection(dir); const d = (32 - b.y) / -dir.y; O.set(b.x - dir.x * d, 32, b.z - dir.z * d); castAim(O, dir, e ? [e.body] : [], toca); p.aro.material.depthTest = !(toca.ent && toca.ent !== m && toca.y > b.y + 1); }
  }
  if (p.sombra.visible) { const b = e.body.position; O.set(b.x, b.y, b.z); dir.set(0, -1, 0); castAim(O, dir, [e.body, m.body], toca); p.sombra.position.set(b.x, toca.y + 0.12, b.z); p.sombra.scale.setScalar(clamp(e.body.boundingRadius * 1.2, 1.8, 5.4)); p.sombra.rotation.y = heading(e.body) + Math.PI / 4; }
}
function cambiarVista() {
  st.vista = 1 - st.vista; try { localStorage.setItem('vista', st.vista); } catch { /* sin guardado */ }
  for (const p of active()) if (p.m) { p.yaw = st.vista ? p.giro : p.m.fixed ? 2.5 : heading(p.m.body); p.snap = true; p.manual = 0; updateCam(p, 0); }
  congelarTodo(); menuText(); render();
}
const v3 = new THREE.Vector3(), dir = new THREE.Vector3(), O = new THREE.Vector3();
function updateCam(p, dt) {
  const m = p.m, b = m.body.position;
  p.manual -= dt;
  if (st.vista) return camArriba(p, dt);
  if (!m.fixed && Math.abs(m.v) > 0.7 && p.manual < 0 && m.body.quaternion.vmult(C.Vec3.UNIT_Y).y > 0.4) {
    // Marcha atrás sostenida: la cámara da la vuelta para ver a dónde va. Una maniobra corta no la mueve
    const atras = p.inp.t < 0 && m.v < 0, antes = p.reversa > 0.6;
    p.reversa = atras ? Math.min(0.9, (p.reversa || 0) + dt) : p.inp.t > 0 ? 0 : p.reversa || 0;
    const r = p.reversa > 0.6; if (r !== antes) { p.vuelta = 1.6; if (m.crane || m.limbs) congelarPorCamara(p); } // que el brazo no siga a la cámara
    p.vuelta = (p.vuelta || 0) - dt; const v = p.vuelta > 0 ? 3 : 1.6;
    p.yaw += clamp(wrap(heading(m.body) + (r ? Math.PI : 0) - p.yaw) * (p.vuelta > 0 ? 3 : 1.8), -v, v) * dt;
  }
  // V (o coma): la cámara gira sola hacia el objetivo
  if (p.buscar > 0 || down.has(p.i ? 'Comma' : 'KeyV') || (st.n === 1 && down.has('Comma'))) { p.buscar = (p.buscar || 0) - dt; const y = haciaObjetivo(p); if (y !== null) { congelarPorCamara(p); p.yaw += clamp(wrap(y - p.yaw) * 4, -2.6, 2.6) * dt; p.manual = Math.max(p.manual, 1.5); } }
  v3.set(b.x, b.y + 1.5, b.z);
  if (m.fixed) v3.set(9, 2.5, -4);
  if (m.crane) v3.lerp(m.hook, m.fixed ? 0.22 : 0.3);
  if (p.snap) p.focus.copy(v3); else p.focus.lerp(v3, 1 - Math.exp(-9 * dt));
  p.snap = false;
  const d = m.cam[0] * p.zoom * (st.n === 2 ? 1.12 : 1), cp = Math.cos(p.pitch);
  p.cam.position.set(p.focus.x - Math.sin(p.yaw) * cp * d, p.focus.y + Math.sin(p.pitch) * d, p.focus.z - Math.cos(p.yaw) * cp * d);
  p.cam.position.y = Math.max(p.cam.position.y, terrain.height(p.cam.position.x, p.cam.position.z) + 1);
  for (const s of G.shakes) p.shake = Math.max(p.shake || 0, s.a * clamp(1.3 - Math.hypot(s.x - p.focus.x, s.z - p.focus.z) / 40, 0, 1));
  p.shake = (p.shake || 0) * Math.exp(-6 * dt);
  v3.copy(p.focus); v3.y += Math.sin(time * 61 + p.i) * p.shake; v3.x += Math.sin(time * 47) * p.shake * 0.6;
  p.cam.lookAt(v3); p.cam.updateMatrixWorld();
}
// Apuntando con teclas, el punto va pegado al vehículo: si dobla, gira con él y el brazo no cambia respecto de las orugas o las ruedas
function girarPunto(p) {
  const m = p.m, h = m.fixed ? 0 : heading(m.body), g = p.rumboDe === m ? wrap(h - p.rumbo) : 0;
  p.rumboDe = m; p.rumbo = h;
  if (!g || !p.keysAim) return;
  const s = Math.sin(g), c = Math.cos(g), { x, z } = p.off;
  p.off.x = x * c + z * s; p.off.z = z * c - x * s;
}
const agarre = new C.Vec3();
function updateAim(p) {
  const m = p.m, skip = [m.body];
  girarPunto(p);
  if (m.cargo) skip.push(m.cargo.body);
  if (p.keysAim) { const b = m.body.position; O.set(b.x + p.off.x, 60, b.z + p.off.z); dir.set(0, -1, 0); if (!m.fixed) skip.push(byId.torre.body); }
  else {
    if (p.toque) { O.copy(p.toque.desde); dir.copy(p.toque.hacia); }
    else { dir.set(((clamp(mouse.x, p.vx, p.vx + p.w) - p.vx) / p.w) * 2 - 1, -(mouse.y / vh) * 2 + 1, 0.5).unproject(p.cam); if (st.vista) { O.copy(dir); p.cam.getWorldDirection(dir); O.addScaledVector(dir, (32 - O.y) / dir.y); } else { dir.sub(p.cam.position).normalize(); O.copy(p.cam.position); } }
    if (!m.fixed) skip.push(byId.torre.body);
  }
  castAim(O, dir, skip, p.aim);
  const sirve = (e) => e && !e.fixed && (!e.slot || e.listo) && (e.root || e.listo || e.body.type === C.Body.DYNAMIC);
  if (m.crane && !m.cargo && !sirve(p.aim.ent)) p.aim.ent = buscarFino(O, dir, p.aim) || p.aim.ent;
  // El lugar queda fijo aunque se levante lo que había ahí; solo se actualiza qué objeto hay
  if (m.crane && !m.cargo) p.aim.ent = hooks.apunta(p.aim) || p.aim.ent;
  if (p.toque) { p.aim.x = p.toque.x; p.aim.z = p.toque.z; }
  else if (TACTIL && !p.keysAim) p.toque = { desde: O.clone(), hacia: dir.clone(), x: p.aim.x, z: p.aim.z };
  p.ring.visible = m.id !== 'topadora' && m.id !== 'volcador' && m.id !== 'aplanadora' && m.id !== 'asfaltadora';
  const e = p.aim.ent, t = m.id === 'cemento' ? m.target : m.crane && !m.cargo && e && !e.fixed && (!e.slot || e.listo) && (e.listo || e.body.type === C.Body.DYNAMIC) ? e : null;
  // Aro verde y grande: desde acá la herramienta funciona sobre ese objeto
  p.ring.material.color.set(t ? '#3dff7c' : p.i ? '#38d0f2' : '#ffe14d'); p.ring.scale.setScalar(t ? 2.6 : 1);
  if (t) { const q = attachPoint(t, agarre); p.ring.position.set(q.x, Math.max(q.y, t.body.position.y) + 0.2, q.z); } // aunque esté acostado, marca de dónde lo agarra la grúa
  else p.ring.position.set(p.aim.x, p.aim.y + 0.15, p.aim.z);
}

/* ---------- Interfaz ---------- */
const arrow = new THREE.Group();
{ const mt = new THREE.MeshBasicMaterial({ color: '#ff3d7f' }), c = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.3, 14), mt), s = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.2, 10), mt); c.rotation.x = Math.PI; s.position.y = 1.2; arrow.add(c, s); scene.add(arrow); }
const thumbs = [];
function makeThumbs() {
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1.12, 0.1, 200), l = new THREE.DirectionalLight('#fff', 2.5);
  l.position.set(5, 9, 7); s.add(new THREE.HemisphereLight('#fff', '#aaa', 2), l);
  renderer.setPixelRatio(1); renderer.setSize(168, 150, false); renderer.setClearColor(0, 0);
  todas.forEach((m) => {
    const x = m.model(), g = x.root; s.add(g);
    if (x.boom && x.stick) { x.boom.rotation.x = -0.75; x.stick.rotation.x = 1.6; x.bucket.rotation.x = 1.2; x.dirt.visible = false; }
    if (x.heap) x.heap.visible = false;
    if (x.inner) { x.boom.rotation.x = -0.7; x.extend(9); }
    if (x.chute) { x.chute.rotation.y = Math.PI; x.chute.scale.z = 2; }
    if (x.hyd) updateHyd(x);
    g.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(g), c = bb.getCenter(new THREE.Vector3()), r = bb.getSize(new THREE.Vector3()).length() * (m.fixed ? 0.42 : 0.5);
    cam.position.set(c.x + r * 2.3, c.y + r * 1.1, c.z + r * 2.3).multiplyScalar(1); cam.lookAt(c);
    renderer.render(s, cam); thumbs.push(cv.toDataURL()); s.remove(g);
  });
}
const bar = $('#bar');
function drawBar() {
  if (!bar.children.length) return;
  todas.forEach((m, i) => { const b = bar.children[i]; b.hidden = !machines.includes(m); b.className = m.player ? (m.player.i ? 'c' : 'a') : leccion() && active().every((p) => leccion(p.i)?.m) ? 'x' : ''; });
}
const HTMLK = (k) => `<kbd>${k}</kbd>`;
let uiT = 0;
// El tablero de la misión: barra grande en la tarea del momento y finita en las otras que ya tienen algo hecho.
// De a dos va al medio de la pantalla, con el texto centrado; en el entrenamiento, además, cada jugador tiene de su lado su barra y su tilde
function lista(titulo, ...SS) {
  const el = $('#mis'), ol = el.querySelector('ol'), par = SS.length > 1, k = SS.length + '-' + SS[0].length, B = '<div class="b"><i></i></div>';
  const cur = SS.map((S) => (S.some((s) => 'ahora' in s) ? S.findIndex((s) => s.ahora && s.p < 1) : S.findIndex((s) => s.p < 1)));
  el.querySelector('h2').textContent = titulo;
  if (ol.dataset.k !== k) {
    ol.dataset.k = k;
    ol.innerHTML = SS[0].map(() => `<li>${par ? '<div class="r"><em></em><span></span><em></em></div>' : '<span></span>'}<div class="bs">${B.repeat(SS.length)}</div></li>`).join('');
  }
  SS[0].forEach((s, i) => {
    const li = ol.children[i], n = li.querySelectorAll('em'), b = li.querySelectorAll('.b'), ok = SS.every((S) => S[i].p >= 1); let hay = false;
    SS.forEach((S, j) => {
      const { p, u } = S[i], c = cur[j] === i ? 'b' : p < 1 && p > 0.03 ? 'b fina' : 'b no';
      if (par) n[j].textContent = p >= 1 ? '✓' : '';
      hay ||= c !== 'b no'; b[j].className = c + (u > 1 ? ' u' : ''); b[j].style.setProperty('--u', u || 1); b[j].firstChild.style.width = p * 100 + '%';
    });
    li.className = (ok ? 'ok' : cur.includes(i) ? 'now' : '') + (hay ? '' : ' sin');
    li.querySelector('span').textContent = (ok && !par ? '✓ ' : '') + s.t;
  });
}
// Las ayudas hablan de clics y teclas: en el celular se usan los botones. De a dos, el que no tiene el mouse usa P y el jugador 2 cambia con M
function traducir(p, t) {
  if (TACTIL) return conDedo(t);
  if (st.n === 1) return t;
  const s = p === delMouse() ? t : conP(t);
  return p.i ? s.replace(/tecla \d/, 'cambiá con M') : s;
}
const conP = (t) => t.replace(/Hacé clic/g, 'Tocá P').replace(/hacé clic/g, 'tocá P').replace(/antené (apretado )?(el )?clic/g, 'antené P');
function updateUI(dt) {
  if ((uiT -= dt) > 0) return;
  uiT = 0.15;
  const dos = st.n === 2 && !!obra.def.escuela; document.body.classList.toggle('dos', dos);
  lista(`Misión ${obra.n}: ${obra.def.name}`, ...(dos ? [steps(0), steps(1)] : [steps(0)])); // la obra es de los dos: una sola barra. En el entrenamiento, una por jugador
  $('#next').style.display = obra.done ? 'block' : 'none'; st.tab = $('#mis').getBoundingClientRect().bottom;
  const h = hint(active().map((p) => p.m));
  arrow.visible = !!h.at; if (h.at) arrow.base = h.at;
  revisarEtapa(0.15);
  for (const p of active()) { p.meta = hint([p.m]).at; p.flecha = dos ? p.meta : h.at; }
  for (const p of active()) {
    const m = p.m, tk = TACTIL ? '🔧' : p.i ? 'B' : 'T'; p.hintEl.textContent = traducir(p, st.n === 2 ? hint([m]).text : h.text);
    if (m.fallen) p.hintEl.textContent = `¡Se cayó la grúa! Tocá ${tk} para armarla de nuevo`;
    else if (!m.fixed && !m.carrier && m.body.quaternion.vmult(C.Vec3.UNIT_Y).y < (m.volc && !m.cargo ? 0.8 : 0.4)) p.hintEl.textContent = `¡Se volcó! Tocá ${tk} para enderezar`;
    const av = avisoRoto(m);
    if (av && av.propia) p.hintEl.textContent = av.yendo ? 'Reparando…' : `¡Está rota! Tocá ${tk} para repararla`; else if (av) p.hintEl.textContent += ` · ${tk}: reparar ${av.otra}`;
    let g = null;
    if (m.id === 'excavadora') g = ['Pala', m.bucketLoad / SCOOP]; if (m.id === 'volcador') g = [m.asf ? 'Asfalto' : m.rub > m.load / 2 ? 'Escombros' : 'Tierra', m.load / TRUCK_CAP]; if (m.id === 'asfaltadora') g = ['Asfalto', m.tank / TOLVA]; if (m.id === 'cemento') g = ['Cemento', m.tank / TANK]; if (m.crane && m.cargo && m.cargo.kind === 'tolva') g = ['Tolva', m.cargo.fill]; if (m.id === 'topadora') g = [m.blade ? 'Pala abajo' : 'Pala arriba', m.carried / 8];
    const p2 = p.i === 1, soloTeclas = st.n === 2 && p !== delMouse(), key = m.id + st.n + st.mouse + !!g;
    if (p.infoKey !== key) {
      p.infoKey = key;
      if (!p2) document.body.classList.toggle('alza', !!m.crane || m.id === 'excavadora');
      const hp = (m.crane && g ? ['Mantené clic: echar cemento', ...m.help.slice(1)] : m.help).map((t) => (soloTeclas ? t.replace('Mantené clic', 'Mantené P').replace('Clic', 'P').replace('Rueda', p2 ? 'Re Pág y Av Pág' : 'R y F') : t));
      p.info.innerHTML = `<h3>${m.name}</h3>${g ? '<div class="gt"></div><div class="g"><i></i></div>' : ''}<div class="gt">Estado</div><div class="g es"><i></i></div><div class="ay">${hp.join('<br>')}<br>${soloTeclas && !m.fixed && (m.crane || m.limbs || m.id === 'cemento') ? HTMLK('I J K L') + ' apuntar<br>' : ''}${HTMLK(p2 ? 'Flechas' : 'WASD')} ${m.fixed ? 'mover el gancho' : 'manejar'}</div>`;
    }
    { const v = clamp(estado(m), 0, 1), q = p.info.querySelector('.es i'); q.style.width = v * 100 + '%'; q.style.background = color(v); }
    if (g) { p.info.querySelector('.gt').textContent = g[0]; p.info.querySelector('.g i').style.width = clamp(g[1], 0, 1) * 100 + '%'; }
  }
}
const rotulo = (id, texto, icono) => { $(id + ' span').textContent = texto; if (icono) $(id + ' use').setAttribute('href', '#i-' + icono); };
const ajuste = (id, valor, tono, icono) => { const b = $(id); b.querySelector('em').textContent = valor; b.className = 'big s ' + tono; b.querySelector('use').setAttribute('href', '#i-' + icono); };
function menuText() {
  rotulo('#mP', ...(st.n === 1 ? ['Sumar otro jugador', 'dos'] : ['Jugar de a uno', 'uno']));
  $('#mM').hidden = st.n === 1; ajuste('#mM', `Jugador ${st.mouse + 1}`, st.mouse ? 'celeste' : 'amarillo', 'mouse');
  ajuste('#mS', ...(audio.on ? ['Prendido', 'verde', 'sonido'] : ['Apagado', 'gris', 'mudo']));
  for (const id of ['#mC', '#mC2']) ajuste(id, ...[['Sin cuentas', 'gris'], ['Fáciles', 'verde'], ['Medias', 'verde'], ['Difíciles', 'verde']][st.cuentas], 'cuentas');
  ajuste('#mL', ...(st.moon ? ['Lunar', 'rojo', 'luna'] : ['Normal', 'verde', 'tierra']));
  ajuste('#mW', ...(st.vista ? ['Desde arriba', 'celeste', 'arriba'] : ['Normal', 'verde', 'camara'])); document.body.classList.toggle('arriba', !!st.vista);
  ajuste('#mQ', ...(Q.mode === 'auto' ? ['Automáticos', 'verde', 'graficos'] : [['Mínimos', 'Bajos', 'Medios', 'Altos'][Q.lv], 'amarillo', 'graficos' + Math.max(0, Q.lv - 1)]));
}
$('#mM').onclick = pasarMouse;
/* ---------- El plano: cuentas ---------- */
st.cuentas = 1; try { const c = localStorage.getItem('cuentas'); if (/^[0-3]$/.test(c)) st.cuentas = +c; } catch { /* sin guardado */ }
$('#mC').onclick = $('#mC2').onclick = () => { st.cuentas = (st.cuentas + 1) % 4; try { localStorage.setItem('cuentas', st.cuentas); } catch { /* sin guardado */ } menuText(); };
// Tres cuentas antes de la misión k y después `fn`. El aprendizaje no tiene: todavía no conocen las máquinas
function conPlano(k, fn) {
  st.etapa = 0; st.etapaT = 0;
  if (!st.cuentas || OBRAS[k].escuela) return fn();
  abrirPlano(OBRAS[k].name, OBRAS[k].puente ? ['tierra', 'cemento', 'puente'] : ['tierra', 'cemento', 'grúa'], st.cuentas, fn);
}
// Una cuenta al terminar el terreno y otra al terminar las paredes o los pilares, unos segundos después para que se vea lo que se logró
function revisarEtapa(dt) {
  const d = obra.def, e = obra.done || d.escuela ? 0 : !obra.siteReady ? 0 : steps().find((s) => s.id === 'apilar').p < 1 ? 1 : 2;
  if (e <= (st.etapa || 0)) { st.etapaT = 0; if (!obra.siteReady) st.etapa = 0; return; }
  if ((st.etapaT = (st.etapaT || 0) + dt) < 3) return;
  st.etapa = e; st.etapaT = 0; if (!st.cuentas) return;
  st.paused = true; clearInput(); [0, 1].forEach((i) => audio.engine(i, false, 0));
  abrirPlano(d.name, [e === 1 ? 'cemento' : d.puente ? 'puente' : 'grúa'], st.cuentas, () => pause(false));
}
function pause(v) { if (!v) { st.volvio = performance.now(); congelarTodo(); if (TACTIL && st.started) pantallaCompleta(); } // al volver del navegador se había perdido
  st.paused = v; clearInput(); $('#menu').classList.toggle('on', v); menuText(); [0, 1].forEach((i) => audio.engine(i, false, 0)); if (!v) { $('#win').classList.remove('on'); $('#mapa').classList.remove('on'); } }
document.querySelectorAll('#start [data-p]').forEach((b) => { b.onclick = () => { audio.start(); if (TACTIL) pantallaCompleta(); b.blur(); st.elegidos = +b.dataset.p; $('#start').classList.remove('on'); verMapa(); }; });
/* ---------- Menú de misiones ---------- */
function verMapa() {
  $('#menu').classList.remove('on'); $('#win').classList.remove('on');
  const enCurso = obra.def && !obra.done && st.started;
  $('#lista').innerHTML = OBRAS.map((o, i) => {
    const ok = progreso.hechas.includes(i), abierta = i <= progreso.max, cur = enCurso && obra.n === i;
    const estado = cur ? 'En curso' : ok ? '✓ Completada' : abierta ? '¡Jugar!' : `Completá la misión ${i - 1}`;
    return `<button class="mi ${ok ? 'ok' : abierta ? 'ab' : 'no'}${i === progreso.max && !ok ? ' sig' : ''}" data-k="${i}" ${abierta ? '' : 'disabled'}><b class="nu">${abierta ? i : '<i class="ca"></i>'}</b><span><b>${o.name}</b><em>${o.txt}</em><u>${estado}</u></span></button>`;
  }).join('');
  $('#lista').querySelectorAll('button').forEach((b) => { b.onclick = () => elegir(+b.dataset.k); });
  rotulo('#mV', ...(st.started ? ['Volver al juego', 'jugar'] : ['Atrás', 'atras']));
  menuText(); st.paused = true; clearInput(); $('#mapa').classList.add('on');
}
function elegir(k) {
  if (k > progreso.max) return;
  const sigue = obra.n === k && !obra.done;
  if (sigue && st.started) entrar(k, true); else conPlano(k, () => entrar(k, sigue));
}
function entrar(k, sigue) {
  if (!st.started) { st.started = true; $('#ui').style.visibility = ''; }
  if (!sigue) jugarObra(k);
  pause(false); if (st.elegidos) { setPlayers(st.elegidos); st.elegidos = 0; }
  if (!sigue || k === 0) asignar();
  for (const p of active()) p.snap = true;
}
$('#mV').onclick = () => { if (st.started) return pause(false); $('#mapa').classList.remove('on'); $('#start').classList.add('on'); };
$('#mE').onclick = $('#wE').onclick = verMapa;
$('#menuB').onclick = (e) => { e.currentTarget.blur(); pause(true); };
$('#cont').onclick = () => pause(false);
$('#mP').onclick = () => { setPlayers(st.n === 1 ? 2 : 1); menuText(); };
$('#mS').onclick = () => { audio.toggle(); menuText(); };
$('#mL').onclick = moon; $('#mW').onclick = cambiarVista;
$('#mQ').onclick = () => { if (Q.mode === 'auto') { Q.mode = 'fijo'; Q.lv = 0; } else if (Q.lv < 3) Q.lv++; else Q.mode = 'auto'; applyQ(); menuText(); };
$('#mH').onclick = () => { machines.forEach(sendHome); pause(false); };
$('#mR').onclick = () => { startObra(obra.n); pause(false); asignar(); };
let borrar = 0;
$('#mZ').onclick = () => {
  if (Date.now() - borrar > 4000) { borrar = Date.now(); rotulo('#mZ', '¿Seguro? Tocá otra vez'); setTimeout(() => { rotulo('#mZ', 'Borrar el progreso'); }, 4000); return; }
  try { localStorage.removeItem('progreso'); localStorage.removeItem('obra'); } catch { /* sin guardado */ }
  location.reload();
};
const next = () => { if (obra.n >= ULTIMA) return verMapa(); const k = obra.n + 1; st.paused = true; conPlano(k, () => { jugarObra(k); pause(false); }); };
$('#next').onclick = (e) => { e.currentTarget.blur(); next(); }; $('#wN').onclick = next; $('#wF').onclick = () => { $('#win').classList.remove('on'); st.paused = false; clearInput(); congelarTodo(); if (TACTIL) pantallaCompleta(); };
obra.onDone = () => { if (!obra.done) return; const fin = obra.n >= ULTIMA, s = OBRAS[obra.n + 1];
  $('#winT').textContent = (obra.n ? `${obra.def.name}: ${obra.def.puente ? 'el puente aguantó' : 'edificio terminado'}. Va a quedar en tu ciudad. ` : st.n === 2 ? 'Ya saben usar todas las máquinas. ' : 'Ya sabés usar todas las máquinas. ') + (fin ? '¡Completaste todas las misiones! Podés repetir la que quieras.' : `Se desbloqueó la misión ${obra.n + 1}: ${s.name}.`);
  rotulo('#wN', ...(fin ? ['Ver las misiones', 'mapa'] : ['Siguiente misión', 'jugar'])); $('#wE').style.display = fin ? 'none' : ''; st.paused = true; clearInput(); $('#win').classList.add('on'); };

/* ---------- Bucle ---------- */
const pv = new THREE.Vector3();
function guia(p) { // flecha en el borde de la pantalla cuando el objetivo no se ve
  const q = p.meta; let ver = false;
  if (q && !st.paused) {
    pv.set(q.x, q.y - 2, q.z).applyMatrix4(p.cam.matrixWorldInverse); const atras = pv.z > -0.5; pv.applyMatrix4(p.cam.projectionMatrix);
    let x = pv.x, y = pv.y; if (atras) { x = -x; y = -1; }
    ver = atras || Math.abs(x) > 0.96 || Math.abs(y) > 0.96;
    if (ver) { const k = Math.max(Math.abs(x), Math.abs(y), 0.01), ex = x / k, ey = clamp(y / k, st.n === 2 ? -0.15 : -0.35, 0.45); p.guia.style.left = 50 + ex * 42 + '%'; p.guia.style.top = Math.max(50 - ey * 42, st.n === 2 && (p.i ? -ex : ex) > 0.1 ? (st.tab + 48) / vh * 100 : 0) + '%'; /* sin taparse con el tablero del medio */ p.guia.querySelector('i').style.transform = `rotate(${Math.atan2(-y * vh, x * p.w)}rad)`; }
  }
  p.guia.classList.toggle('on', ver);
}
let acc = 0, time = 0;
function tick(dt) {
  time += dt; moverNubes(time);
  if (!st.paused) {
    readInput(dt);
    for (const p of active()) { updateCam(p, dt); updateAim(p); }
    players.forEach((p) => marcas(p, dt));
    G.shakes.length = 0;
    for (const m of machines) updateMachine(m, m.player, dt);
    acc = Math.min(acc + dt, DT * 3.01);
    while (acc >= DT) { stepTools(); stepWorld(preStep); acc -= DT; }
    updateDanio(dt); syncMeshes(dt);
    updateMissions(dt, machines.filter((m) => m.cargo).map((m) => m.cargo));
    updateUI(dt); active().forEach(guia);
    active().forEach((p, i) => audio.engine(i, true, clamp(Math.abs(p.m.v || 0) / 14 + Math.abs(p.m.angV) * 0.25 + (p.inp.t ? 0.2 : 0), 0, 1)));
    if (st.n === 1) audio.engine(1, false, 0);
  }
  updateParticles(st.paused ? 0 : dt);
  if (arrow.base) { arrow.position.set(arrow.base.x, arrow.base.y + 0.6 + Math.sin(time * 5) * 0.35, arrow.base.z); arrow.rotation.y = time * 2; }
  terrain.flush();
}
const intro = new THREE.PerspectiveCamera(50, 1, 0.3, 380), niebla = scene.fog, cielo = scene.background, pasto = new THREE.Color('#7cc65a');
function render() {
  const arriba = st.started && !!st.vista; scene.fog = arriba || Q.lv === 0 ? null : niebla; scene.background = arriba ? pasto : cielo; fondo(arriba ? 0 : Q.lv === 0 ? 1 : 2);
  Q.lv === 0 ? conSimples(scene, pintar) : pintar();
}
function pintar() {
  if (!st.started) {
    const a = time * 0.12 + 0.7; intro.aspect = vw / vh; intro.updateProjectionMatrix(); intro.position.set(Math.sin(a) * 42, 21, Math.cos(a) * 42); intro.lookAt(2, 4, -2);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, vw, vh); renderer.render(scene, intro); return;
  }
  renderer.setScissorTest(st.n === 2);
  active().forEach((p, i) => {
    players.forEach((o) => { o.ring.material.visible = o === p; });
    arrow.visible = !!p.flecha; if (p.flecha) { arrow.position.x = p.flecha.x; arrow.position.z = p.flecha.z; arrow.position.y = p.flecha.y + 0.6 + Math.sin(time * 5) * 0.35; } // cada uno ve la suya
    renderer.shadowMap.autoUpdate = i === 0;
    renderer.setViewport(p.vx, 0, p.w, vh); renderer.setScissor(p.vx, 0, p.w, vh); renderer.render(scene, p.cam);
  });
  renderer.shadowMap.autoUpdate = true;
}
let last = 0, ft = 0, fn = 0;
// En la pantalla de inicio se mide la velocidad: si la compu o el celular no llega, arranca con gráficos más bajos y avisa
const muestras = []; let aviso = false, medido = false, suma = 0, oculta = 0;
// Al volver de otra pestaña o de la compu suspendida, el primer cuadro parece eterno: no cuenta
document.addEventListener('visibilitychange', () => { oculta = 2; });
const volviste = () => oculta > 0 && oculta-- > 0;
function bajar(med, lv) { if (lv >= Q.lv) return; Q.lv = lv; Q.prev = med; aviso = true; if (!lv) recordar(true); applyQ(); }
const NIVELES = ['mínimos', 'bajos', 'medios'], nivel = (s) => (s > 1 / 12 ? 0 : s > 1 / 26 ? 1 : 2); // según lo que tarda cada cuadro
function medirInicio(raw) {
  if (medido || document.hidden || volviste()) return;
  // Alcanzan 60 cuadros o 5 segundos: en una compu muy lenta no se puede esperar más
  muestras.push(raw); suma += raw; if (muestras.length < 60 && (suma < 5 || muestras.length < 4)) return;
  medido = true; const m = muestras.slice(Math.min(15, muestras.length >> 1)).sort((a, b) => a - b), med = m[m.length >> 1]; // sin los primeros cuadros, que siempre son lentos
  if (med > (Q.lv ? 1 / 38 : 1 / 28)) { bajar(med, nivel(med)); if (Q.lv === 0 && !sinPlaca && !recordado && recordar(true) && !planoAbierto()) location.reload(); } // el suavizado de bordes solo se saca al cargar la página; todavía no se empezó a jugar
  else if (Q.lv === 0 && !sinPlaca) { Q.lv = med < 1 / 50 ? 3 : 1; recordar(false); applyQ(); } // ahora sí da: por ejemplo, se arregló la placa
}
let avisoT = 0;
function avisarCalidad(dt) {
  if (!aviso || st.paused) return;
  if ((avisoT += dt) < 2.6) return; // después del cartel de la misión
  aviso = false; if (Q.mode === 'auto' && Q.lv < 3) active().forEach((p) => p.say(`Puse gráficos ${NIVELES[Q.lv]} para que ande más fluido. Se cambia en el menú`));
}
function loop(t) {
  requestAnimationFrame(loop);
  const raw = (t - last) / 1000; last = t;
  if (raw <= 0) return;
  // Con pocos cuadros por segundo se avanza de a varios pasos, para que no se vea en cámara lenta
  let r = Math.min(raw, Q.lv === 0 ? 0.15 : 0.05); do { tick(Math.min(r, 0.05)); r -= 0.05; } while (r > 0.001); render();
  if (!st.started && Q.mode === 'auto') medirInicio(raw);
  avisarCalidad(raw);
  if (Q.mode === 'auto' && st.started && !volviste() && raw < 5) { ft += Math.min(raw, 1.5); /* un tirón suelto no alcanza para bajar */ if (++fn >= 90 || (ft > 6 && fn > 3)) {
    const avg = ft / fn; ft = fn = 0;
    // Si bajar la calidad no mejoró nada, la vuelve a subir y no insiste
    if (Q.prev && avg > Q.prev * 0.88) { Q.lv = Math.min(3, Q.lv + 1); if (Q.lv === 1) recordar(false); Q.stop = true; applyQ(); }
    else if (!Q.stop && avg > 1 / 38 && Q.lv > 0) { avisoT = 2; bajar(avg, Math.min(Q.lv - 1, nivel(avg))); return; }
    Q.prev = 0;
  } }
}
makeThumbs();
bar.innerHTML = todas.map((m, i) => `<button title="${m.name}" aria-label="${m.name}"><img src="${thumbs[i]}" alt=""><b>${m.num}</b></button>`).join('');
todas.forEach((m, i) => { bar.children[i].onclick = (e) => { e.currentTarget.blur(); delMouse().take(m); }; });
hooks.paisaje = () => sortear(scene);
buildScenery(); iniciarDanio(); loadCity(); startObra(Math.min(progreso.ult, progreso.max));
if (!players[0].m) players[0].take(byId.excavadora, true);
$('#ui').style.visibility = 'hidden'; players[1].ring.visible = false;
machines.forEach((m) => updateMachine(m, null, 0.016)); syncMeshes(0);
applyQ(); addEventListener('resize', () => { resize(); if (!TACTIL) congelarTodo(); });
requestAnimationFrame(loop);
window.__juego = { tick, render, players, machines, byId, obra, ents, terrain, down, hit, mouse, st, steps, hint, setPlayers, Q, renderer, next, hooks, calle, elegir, verMapa, progreso, leccion, abrirPlano, scene, sortear, rotos, G, arreglar };
