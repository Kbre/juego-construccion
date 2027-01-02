// Gráficos mínimos, para computadoras viejas o sin placa de video: sin sombras ni suavizado de bordes, a media resolución,
// y con la luz calculada por vértice en vez de por punto de la pantalla (que es lo que más cuesta sin placa).
import * as THREE from 'three';

// ¿El navegador dibuja sin placa de video? Ahí se arranca directo con lo mínimo
export const sinPlaca = (() => {
  try { const c = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); if (!c) return true;
    const e = c.getExtension('WEBGL_debug_renderer_info'), r = e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; c.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(r); } catch { return false; }
})();
export const recordado = (() => { try { return localStorage.getItem('liviano') === '1'; } catch { return false; } })(); // la vez pasada no dio para más
export const recordar = (si) => { try { si ? localStorage.setItem('liviano', '1') : localStorage.removeItem('liviano'); return true; } catch { return false; } }; // true: quedó guardado

const v = (c, k) => { const q = new THREE.Color(c); return `vec3(${[q.r, q.g, q.b].map((n) => (n * k / Math.PI).toFixed(4)).join()})`; };
const SOL = new THREE.Vector3(35, 70, 30).normalize(), LUZ = `{ vec3 nl = normal;
#ifdef USE_INSTANCING
  nl = mat3(instanceMatrix) * nl;
#endif
  nl = normalize(mat3(modelMatrix) * nl); vLuz = mix(${v('#b9a07a', 1.9)}, ${v('#ffffff', 1.9)}, nl.y * 0.5 + 0.5) + ${v('#fff3da', 2.3)} * max(0.0, dot(nl, vec3(${SOL.toArray().map((n) => n.toFixed(4)).join()}))); }`;
const copias = new Map();
function simple(m) {
  let b = copias.get(m); if (b) { b.opacity = m.opacity; return b; }
  b = new THREE.MeshBasicMaterial({ map: m.map, vertexColors: m.vertexColors, transparent: m.transparent, opacity: m.opacity, side: m.side, depthWrite: m.depthWrite, depthTest: m.depthTest, fog: false });
  b.color = m.color; b.clippingPlanes = m.clippingPlanes; // los mismos objetos: si cambia el original, cambia la copia
  b.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vLuz;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n' + LUZ);
    s.fragmentShader = 'varying vec3 vLuz;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vLuz;');
  };
  b.customProgramCacheKey = () => 'luz'; copias.set(m, b); return b;
}
// Dibuja cambiando los materiales solo por un momento: el resto del juego sigue viendo los de siempre
const puestos = [];
export function conSimples(scene, dibujar) {
  scene.traverseVisible((o) => { const m = o.material; if (m && (m.isMeshPhongMaterial || m.isMeshLambertMaterial)) { puestos.push(o, m); o.material = simple(m); } });
  dibujar();
  for (let i = 0; i < puestos.length; i += 2) puestos[i].material = puestos[i + 1];
  puestos.length = 0;
}
