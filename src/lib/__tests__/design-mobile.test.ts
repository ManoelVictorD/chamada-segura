/** Regressão design 16/12/2026: tabela cortada no mobile, botão do
 * leitor cortado, números do topo empilhados e data mm/dd/yyyy. */
import { describe, expect, it } from 'vitest';
import app from '../../App.tsx?raw';
import { readFileSync } from 'node:fs';
const css = readFileSync('src/index.css', 'utf8');
describe('design: mobile e data pt-BR', () => {
  it('tabela com rolagem própria e leitor que quebra', () => {
    expect(app).toContain('tabela-rolavel');
    expect(css).toContain('.tabela-rolavel { overflow-x: auto;');
    expect(css).toContain('.leitor > div { flex-wrap: wrap; }');
  });
  it('dia letivo em dd/mm/aaaa', () => {
    expect(app).not.toContain('type="date"');
    expect(app).toContain('placeholder="dd/mm/aaaa"');
  });
});
