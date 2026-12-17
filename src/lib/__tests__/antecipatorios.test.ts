// Testes antecipatórios (A109): metamórfico + combinatorial de status.
import { describe, expect, it } from 'vitest';
import { resumirAluno } from '../frequencia';
import type { Registro, StatusChamada } from '../types';

const reg = (data: string, status: StatusChamada): Registro => ({
  alunoId: 'a1', turmaId: 't1', data, status, origem: 'lista',
  registradoEm: `${data}T11:00:00.000Z`, registradoPor: 'Secretaria',
});
const STATUS: StatusChamada[] = ['presente', 'falta', 'atraso', 'justificado'];

describe('antecipatórios', () => {
  it('metamórfico: permutar registros não muda o resumo', () => {
    const registros = STATUS.map((s, i) => reg(`2026-12-0${i + 1}`, s));
    const a = resumirAluno('a1', registros);
    const b = resumirAluno('a1', [...registros].reverse());
    expect(b.percentualPresenca).toBe(a.percentualPresenca);
    expect(b.faltas).toBe(a.faltas);
  });
  it('combinatorial pairwise: status×status sempre entre 0 e 100%', () => {
    for (const s1 of STATUS) for (const s2 of STATUS) {
      const r = resumirAluno('a1', [reg('2026-12-01', s1), reg('2026-12-02', s2)]);
      expect(r.percentualPresenca).toBeGreaterThanOrEqual(0);
      expect(r.percentualPresenca).toBeLessThanOrEqual(100);
    }
  });
});
