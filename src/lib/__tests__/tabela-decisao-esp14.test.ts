// ESP-14 (ISTQB 4.2.3, 2026-12-25): tabela de decisão de resumirAluno.
// Condições: pelo menos 4 dias letivos, presença abaixo de 75 por cento,
// sequência atual de pelo menos 3 faltas e última falta recente em até
// 30 dias da referência. Cobertura medida: 8/8 colunas viáveis.
// Também confere a lista nomeada de abertura externa (ESP-08).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resumirAluno } from '../frequencia';
import type { Registro, StatusChamada } from '../types';

function registros(status: StatusChamada[], inicio = '2026-12-01'): Registro[] {
  const base = Date.parse(`${inicio}T00:00:00Z`);
  return status.map((s, i) => ({
    alunoId: 'a1',
    turmaId: 't1',
    data: new Date(base + i * 86400000).toISOString().slice(0, 10),
    status: s,
    origem: 'lista',
    registradoEm: '2026-12-01T12:00:00Z',
    registradoPor: 'teste',
  }));
}

describe('tabela de decisão de resumirAluno (ESP-14)', () => {
  it('coluna 1: presença cheia, nenhum alerta', () => {
    const r = resumirAluno('a1', registros(['presente', 'presente', 'presente', 'presente']));
    expect(r.abaixoDoMinimoLegal).toBe(false);
    expect(r.riscoEvasao).toBe(false);
  });

  it('coluna 2: abaixo de 75 por cento sem sequência de faltas', () => {
    const r = resumirAluno('a1', registros(
      ['falta', 'presente', 'falta', 'presente', 'falta', 'presente', 'falta', 'presente'],
    ));
    expect(r.percentualPresenca).toBe(50);
    expect(r.abaixoDoMinimoLegal).toBe(true);
    expect(r.riscoEvasao).toBe(false);
  });

  it('coluna 3: sequência recente de 3 faltas com presença ainda alta', () => {
    const lista = registros([
      ...Array<StatusChamada>(17).fill('presente'), 'falta', 'falta', 'falta',
    ]);
    const r = resumirAluno('a1', lista);
    expect(r.percentualPresenca).toBe(85);
    expect(r.abaixoDoMinimoLegal).toBe(false);
    expect(r.riscoEvasao).toBe(true);
  });

  it('coluna 4: os dois alertas juntos', () => {
    const r = resumirAluno('a1', registros(['presente', 'falta', 'falta', 'falta']));
    expect(r.abaixoDoMinimoLegal).toBe(true);
    expect(r.riscoEvasao).toBe(true);
  });

  it('coluna 5: sequência antiga sem recência não acende evasão', () => {
    const lista = registros(['falta', 'falta', 'falta'], '2026-09-01');
    const r = resumirAluno('a1', lista, '2026-12-25');
    expect(r.faltasConsecutivasAtuais).toBe(3);
    expect(r.riscoEvasao).toBe(false);
  });

  it('coluna 6: menos de 4 dias não acende o mínimo legal', () => {
    const r = resumirAluno('a1', registros(['falta', 'falta']));
    expect(r.percentualPresenca).toBe(0);
    expect(r.abaixoDoMinimoLegal).toBe(false);
  });

  it('coluna 7: atraso conta como presença e justificado não é falta', () => {
    const r = resumirAluno('a1', registros(['atraso', 'justificado', 'presente', 'presente']));
    expect(r.percentualPresenca).toBe(75);
    expect(r.abaixoDoMinimoLegal).toBe(false);
    expect(r.riscoEvasao).toBe(false);
  });

  it('coluna 8: sem registro nenhum, resumo zerado e sem alerta', () => {
    const r = resumirAluno('a1', []);
    expect(r.diasLetivos).toBe(0);
    expect(r.abaixoDoMinimoLegal).toBe(false);
    expect(r.riscoEvasao).toBe(false);
  });
});

describe('abertura externa nomeada (ESP-08)', () => {
  it('electron/main.ts só abre https no caminho exato do repositório', () => {
    const main = readFileSync(join(process.cwd(), 'electron/main.ts'), 'utf8');
    expect(main).toContain("parsed.protocol === 'https:'");
    expect(main).toContain("parsed.hostname === 'github.com'");
    expect(main).toContain("parsed.pathname === '/ManoelVictorD/chamada-segura'");
    expect(main).toContain("parsed.pathname.startsWith('/ManoelVictorD/chamada-segura/')");
    expect(main).toContain("return { action: 'deny' }");
  });
});
