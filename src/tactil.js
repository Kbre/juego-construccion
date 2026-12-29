// Controles para celular y tablet: los botones en pantalla aprietan las mismas teclas que usa el jugador 1.
export const TACTIL = matchMedia('(pointer: coarse)').matches;

const ZONA_MUERTA = 0.35, DIRECCIONES = ['KeyW', 'KeyS', 'KeyA', 'KeyD'];

// Las ayudas hablan de clics y teclas: en el celular se usan los botones
export const conDedo = (t) => t.replace(/Hacé clic/g, 'Tocá USAR').replace(/hacé clic/g, 'tocá USAR').replace(/antené (el )?clic/g, 'antené USAR').replace(/tecla (\d)/g, 'botón $1');

function boton(el, down, hit) {
  const c = el.dataset.tecla, soltar = () => { down.delete(c); el.classList.remove('on'); };
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); down.add(c); hit.add(c); el.classList.add('on'); });
  el.addEventListener('pointerup', soltar); el.addEventListener('pointercancel', soltar);
}

function palanca(el, down) {
  const perilla = el.querySelector('i');
  let dedo = null;
  const mover = (x, y) => {
    perilla.style.transform = `translate(${x * 50}%,${y * 50}%)`;
    [y < -ZONA_MUERTA, y > ZONA_MUERTA, x < -ZONA_MUERTA, x > ZONA_MUERTA].forEach((si, i) => (si ? down.add(DIRECCIONES[i]) : down.delete(DIRECCIONES[i])));
  };
  const seguir = (e) => {
    if (e.pointerId !== dedo) return;
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, l = Math.max(1, Math.hypot(x, y));
    mover(x / l, y / l);
  };
  const soltar = (e) => { if (e.pointerId === dedo) { dedo = null; mover(0, 0); } };
  el.addEventListener('pointerdown', (e) => { if (dedo !== null) return; e.preventDefault(); dedo = e.pointerId; el.setPointerCapture(dedo); seguir(e); });
  el.addEventListener('pointermove', seguir); el.addEventListener('pointerup', soltar); el.addEventListener('pointercancel', soltar);
}

// El dedo sobre la obra solo apunta; la máquina se usa con el botón USAR
function apuntador(cv, apuntar) {
  let dedo = null;
  const soltar = (e) => { if (e.pointerId === dedo) dedo = null; };
  cv.addEventListener('pointerdown', (e) => { if (dedo !== null) return; dedo = e.pointerId; cv.setPointerCapture(dedo); apuntar(e.clientX, e.clientY); });
  cv.addEventListener('pointermove', (e) => { if (e.pointerId === dedo) apuntar(e.clientX, e.clientY); });
  cv.addEventListener('pointerup', soltar); cv.addEventListener('pointercancel', soltar);
}

export function iniciarTactil({ cv, down, hit, apuntar }) {
  document.body.classList.add('tactil');
  document.querySelectorAll('#tactil [data-tecla]').forEach((b) => boton(b, down, hit));
  palanca(document.querySelector('#palanca'), down);
  apuntador(cv, apuntar);
}

// Pantalla completa y acostada. El iPhone no lo permite: ahí se juega igual, con la barra del navegador
export async function pantallaCompleta() {
  try { await document.documentElement.requestFullscreen(); await screen.orientation.lock('landscape'); } catch { /* el navegador no lo permite */ }
}
