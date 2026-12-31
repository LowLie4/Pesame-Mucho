// Servidor estático mínimo para desarrollo: node herramientas/servidor.mjs [puerto]
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(fileURLToPath(import.meta.url), '../..');
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };

export function servir(puerto = 8080) {
  const s = http.createServer(async (req, res) => {
    const ruta = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    try {
      const datos = await readFile(join(raiz, ruta.endsWith('/') ? `${ruta}index.html` : ruta));
      res.writeHead(200, { 'content-type': tipos[extname(ruta) || '.html'] || 'application/octet-stream', 'cache-control': 'no-store' }).end(datos);
    } catch { res.writeHead(404).end('No encontrado'); }
  });
  return new Promise((ok) => s.listen(puerto, () => ok(s)));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const p = +process.argv[2] || 8080;
  await servir(p); console.log(`Pésame Mucho en http://localhost:${p}`);
}
