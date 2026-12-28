// Misión 0: qué lección le toca a cada uno. De a dos aprenden a la vez, así que no pueden coincidir las que usan la misma máquina o el mismo lugar.
const USA = [['volcador', 'oeste'], ['excavadora', 'volcador', 'empuje', 'rodillo'], ['volcador'], ['topadora', 'empuje'], ['aplanadora', 'rodillo'], ['cemento', 'bloque'], ['grua', 'oeste'], ['torre', 'empuje', 'rodillo', 'bloque']];
const ORDEN = [7, 1, 0, 5, 4, 2, 3, 6]; // primero las que más se estorban, para no dejarlas todas juntas al final (probado simulando partidas)
export const TOTAL = USA.length;
export const usa = (k, que) => k >= 0 && USA[k].includes(que);
const chocan = (a, b) => USA[a].some((u) => USA[b].includes(u));
// hechas: Set con las que ya hizo; otro: { act, hechas } del compañero, o nada si juega solo. Devuelve -1 si tiene que esperar
export function proxima(hechas, otro, primera) {
  const faltan = USA.map((_, k) => k).filter((k) => !hechas.has(k));
  if (!otro) return faltan.length ? faltan[0] : -1;
  const libres = faltan.filter((k) => otro.act < 0 || !chocan(k, otro.act));
  if (primera !== undefined && libres.includes(primera)) return primera; // una fácil para arrancar
  return ORDEN.find((k) => libres.includes(k)) ?? -1;
}
