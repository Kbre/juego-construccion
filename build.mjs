// Une todo en un solo archivo: "Jugar.html" (funciona con doble clic, sin internet).
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
const make = async () => {
  const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none' });
  const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  const html = readFileSync('src/index.html', 'utf8').replace('/*JUEGO*/', () => js);
  writeFileSync('Jugar.html', html);
  writeFileSync('index.html', html); // la misma página, para GitHub Pages
  console.log('Listo: Jugar.html', Math.round(js.length / 1024) + ' KB');
};
await make();
if (process.argv.includes('--serve')) http.createServer(async (q, s) => { if (q.url === '/') { try { await make(); } catch (e) { console.error(e.message); } } const js = q.url === '/prueba.js'; s.setHeader('content-type', js ? 'text/javascript' : 'text/html; charset=utf-8'); s.setHeader('cache-control', 'no-store'); s.end(js ? readFileSync('prueba.js') : q.url === '/' ? readFileSync('Jugar.html') : ''); }).listen(5178, '127.0.0.1', () => console.log('http://localhost:5178'));
