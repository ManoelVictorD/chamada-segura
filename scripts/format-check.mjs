// Format check (ESP-17): espaco no fim de linha e quebra final.
// Exclui dado gerado/snapshot/lockfile (nao e codigo-fonte).
import { closeSync, fstatSync, openSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const pular = new Set(['node_modules','.git','coverage','dist','data','visual-baselines','visual-regression-snapshots','__snapshots__','target']);
let erros = 0, total = 0;
(function andar(d){ for (const n of readdirSync(d)) { if (pular.has(n)) continue;
  const p = join(d,n); const fd = openSync(p,'r');
  try { if (fstatSync(fd).isDirectory()) andar(p);
  else if (/\.(mjs|js|cjs|json|md|html|css|yml|yaml)$/.test(n) && !/lock|sbom/i.test(n)) {
    total++; const t = readFileSync(fd,'utf8');
    if (/[ \t]+\n/.test(t)) { console.error('espaco no fim:', p); erros++; }
    if (t && !t.endsWith('\n')) { console.error('sem quebra final:', p); erros++; }
  } } finally { closeSync(fd); } } })('.');
if (erros) process.exit(1);
console.log(`format ok: ${total} arquivos`);
