// Lanza las pruebas a la vez, cada una en su puerto. Con un argumento, solo las que empiecen así.
import { readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const carpeta = new URL('.', import.meta.url);
if (process.argv[2] === '--una') {
  try { await (await import(`./${process.argv[3]}`)).default(); process.exit(0); } catch (e) { console.log(`  ✘ ${e.message}`); process.exit(1); }
}
const lista = readdirSync(carpeta).filter((x) => x.endsWith('.mjs') && !['todo.mjs', 'comun.mjs'].includes(x) && (!process.argv[2] || x.startsWith(process.argv[2])));
const r = await Promise.all(lista.map((f) => new Promise((ok) => {
  const h = spawn(process.execPath, [fileURLToPath(import.meta.url), '--una', f]); let t = '';
  h.stdout.on('data', (d) => { t += d; }); h.stderr.on('data', (d) => { t += d; });
  h.on('close', (c) => { console.log(`${f}\n${t.trimEnd()}`); ok(c); });
})));
process.exit(r.some(Boolean) ? 1 : 0);
