// Controles para celular y tablet: los botones en pantalla aprietan las mismas teclas que usa el jugador 1.
export const TACTIL = matchMedia('(pointer: coarse)').matches;

const ZONA_MUERTA = 0.35, DIRECCIONES = ['KeyW', 'KeyS', 'KeyA', 'KeyD'];
const ESPERA_GESTO = 300; // milisegundos entre el primer dedo y el segundo para que cuente como un solo gesto

// Las ayudas hablan de clics y teclas: en el celular se usan los botones
export const conDedo = (t) => t.replace(/Hacé clic/g, 'Tocá USAR').replace(/hacé clic/g, 'tocá USAR').replace(/antené (apretado )?(el )?clic/g, 'antené USAR').replace(/tecla (\d)/g, 'botón $1');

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

// Un dedo sobre la obra apunta (la máquina se usa con el botón USAR); dos dedos mueven la cámara
function gestos(cv, { apuntar, recordar, moverCamara }) {
  const dedos = new Map();
  let volver = null, inicio = 0, conCamara = false;
  const medir = () => { const [a, b] = [...dedos.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) }; };
  const soltar = (e) => { dedos.delete(e.pointerId); if (!dedos.size) conCamara = false; };
  cv.addEventListener('pointerdown', (e) => {
    if (dedos.size === 2) return;
    cv.setPointerCapture(e.pointerId); dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dedos.size === 2) {
      // El primer dedo era parte del gesto: se vuelve a apuntar adonde se apuntaba antes
      if (!conCamara && e.timeStamp - inicio < ESPERA_GESTO) volver();
      conCamara = true;
    } else if (!conCamara) { inicio = e.timeStamp; volver = recordar(); apuntar(e.clientX, e.clientY); }
  });
  cv.addEventListener('pointermove', (e) => {
    if (!dedos.has(e.pointerId)) return;
    const antes = dedos.size === 2 && medir();
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (antes) { const m = medir(); moverCamara(m.x - antes.x, m.y - antes.y, antes.d / m.d); }
    else if (!conCamara) apuntar(e.clientX, e.clientY);
  });
  cv.addEventListener('pointerup', soltar); cv.addEventListener('pointercancel', soltar);
}

export function iniciarTactil({ cv, down, hit, ...camara }) {
  document.body.classList.add('tactil');
  document.querySelectorAll('#tactil [data-tecla]').forEach((b) => boton(b, down, hit));
  palanca(document.querySelector('#palanca'), down);
  gestos(cv, camara);
}

// Pantalla completa y acostada. El iPhone no lo permite: ahí se juega igual, con la barra del navegador
export async function pantallaCompleta() {
  if (document.fullscreenElement) return;
  try { await document.documentElement.requestFullscreen(); await screen.orientation.lock('landscape'); } catch { /* el navegador no lo permite */ }
}
