import { describe, expect, it } from 'vitest';
import { HASH_GENESIS, registrarEvento, verificarTrilha } from '../auditoria';
import type { EventoAuditoria } from '../types';

function trilhaExemplo(): EventoAuditoria[] {
  let t = registrarEvento([], 'turma-criada', 'Secretaria', 'Turma 6º ano A criada.', '2026-12-01T10:00:00.000Z');
  t = registrarEvento(t, 'chamada-registrada', 'Secretaria', 'Chamada de 01/12/2026 registrada.', '2026-12-01T11:00:00.000Z');
  t = registrarEvento(t, 'relatorio-exportado', 'Direção', 'Relatório exportado em CSV.', '2026-12-02T09:00:00.000Z');
  return t;
}

describe('registrarEvento', () => {
  it('primeiro evento aponta para o hash gênesis', () => {
    expect(trilhaExemplo()[0].hashAnterior).toBe(HASH_GENESIS);
  });
  it('sequência começa em 1 e incrementa', () => {
    expect(trilhaExemplo().map((e) => e.seq)).toEqual([1, 2, 3]);
  });
  it('cada evento encadeia no hash do anterior', () => {
    const t = trilhaExemplo();
    expect(t[1].hashAnterior).toBe(t[0].hash);
    expect(t[2].hashAnterior).toBe(t[1].hash);
  });
  it('não muta a trilha original (append-only)', () => {
    const t = trilhaExemplo();
    const nova = registrarEvento(t, 'expurgo-executado', 'Secretaria', 'Expurgo.');
    expect(t).toHaveLength(3);
    expect(nova).toHaveLength(4);
  });
  it('ator e detalhe são truncados (minimização)', () => {
    const t = registrarEvento([], 'turma-criada', 'x'.repeat(200), 'y'.repeat(500));
    expect(t[0].ator).toHaveLength(80);
    expect(t[0].detalhe).toHaveLength(300);
  });
});

describe('verificarTrilha', () => {
  it('trilha íntegra passa', () => {
    const r = verificarTrilha(trilhaExemplo());
    expect(r.integra).toBe(true);
    expect(r.primeiroRompido).toBeNull();
  });
  it('trilha vazia é íntegra', () => {
    expect(verificarTrilha([]).integra).toBe(true);
  });
  it('conteúdo alterado é detectado no elo certo', () => {
    const t = trilhaExemplo().map((e) => ({ ...e }));
    t[1].detalhe = 'Chamada adulterada.';
    const r = verificarTrilha(t);
    expect(r.integra).toBe(false);
    expect(r.primeiroRompido).toBe(2);
  });
  it('evento removido é detectado', () => {
    const t = trilhaExemplo().filter((e) => e.seq !== 2);
    expect(verificarTrilha(t).integra).toBe(false);
  });
  it('eventos reordenados são detectados', () => {
    const t = trilhaExemplo();
    const r = verificarTrilha([t[0], t[2], t[1]]);
    expect(r.integra).toBe(false);
  });
  it('hash forjado é detectado', () => {
    const t = trilhaExemplo().map((e) => ({ ...e }));
    t[2].hash = 'f'.repeat(64);
    expect(verificarTrilha(t).integra).toBe(false);
  });
  it('ator alterado é detectado', () => {
    const t = trilhaExemplo().map((e) => ({ ...e }));
    t[0].ator = 'Invasor';
    expect(verificarTrilha(t).primeiroRompido).toBe(1);
  });
});
