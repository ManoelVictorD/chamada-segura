// Dados de demonstração 100% fictícios (nenhum aluno real) para a demo
// do GitHub Pages e para o primeiro uso. Determinísticos: mesma escola,
// mesmas turmas e o mesmo histórico a cada abertura — a demo conta a
// história inteira (chamada, alerta de evasão, relatório, auditoria).

import { registrarEvento } from './auditoria';
import { gerarSegredo } from './cartao';
import type { Aluno, Estado, Registro, StatusChamada, Turma } from './types';

const NOMES_6A = [
  'Alice Ferreira', 'Bruno Carvalho', 'Clara Nogueira', 'Diego Santos',
  'Elisa Prado', 'Felipe Rocha', 'Gabriela Luz', 'Heitor Melo',
  'Isabela Cruz', 'João Pedro Alves', 'Larissa Dias', 'Miguel Torres',
];
const NOMES_7B = [
  'Natália Vieira', 'Otávio Ramos', 'Paula Mendes', 'Rafael Costa',
  'Sofia Almeida', 'Thiago Barros', 'Valentina Reis', 'William Pinto',
];

/** PRNG determinístico (mulberry32) — demo estável entre aberturas. */
function rng(semente: number): () => number {
  let a = semente;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function diasUteisAtras(quantidade: number, hoje: Date): string[] {
  const dias: string[] = [];
  const cursor = new Date(hoje);
  while (dias.length < quantidade) {
    cursor.setDate(cursor.getDate() - 1);
    const dow = cursor.getDay();
    if (dow === 0 || dow === 6) continue;
    const iso = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
    dias.unshift(iso);
  }
  return dias;
}

export function estadoDemo(hoje: Date = new Date()): Estado {
  const turmas: Turma[] = [
    { id: 'turma-6a', nome: '6º ano A', turno: 'manha', anoLetivo: hoje.getFullYear() },
    { id: 'turma-7b', nome: '7º ano B', turno: 'tarde', anoLetivo: hoje.getFullYear() },
  ];
  const alunos: Aluno[] = [
    ...NOMES_6A.map((nome, i) => ({
      id: `aluno-6a-${i + 1}`, nome, matricula: `2026-6A${String(i + 1).padStart(2, '0')}`,
      turmaId: 'turma-6a', ativo: true,
    })),
    ...NOMES_7B.map((nome, i) => ({
      id: `aluno-7b-${i + 1}`, nome, matricula: `2026-7B${String(i + 1).padStart(2, '0')}`,
      turmaId: 'turma-7b', ativo: true,
    })),
  ];

  const aleatorio = rng(20261212);
  const dias = diasUteisAtras(20, hoje);
  const registros: Registro[] = [];
  for (const aluno of alunos) {
    dias.forEach((data, indiceDia) => {
      let status: StatusChamada;
      const sorteio = aleatorio();
      // Um aluno em risco de evasão (4 faltas seguidas no fim) para a
      // demo mostrar o alerta funcionando de verdade.
      if (aluno.id === 'aluno-6a-4' && indiceDia >= dias.length - 4) status = 'falta';
      else if (sorteio < 0.86) status = 'presente';
      else if (sorteio < 0.92) status = 'falta';
      else if (sorteio < 0.97) status = 'atraso';
      else status = 'justificado';
      registros.push({
        alunoId: aluno.id,
        turmaId: aluno.turmaId,
        data,
        status,
        origem: indiceDia % 3 === 0 ? 'cartao' : 'lista',
        registradoEm: `${data}T11:05:00.000Z`,
        registradoPor: 'Secretaria (demo)',
      });
    });
  }

  let auditoria = registrarEvento([], 'turma-criada', 'Secretaria (demo)', 'Turma 6º ano A criada (demonstração).', `${dias[0]}T10:00:00.000Z`);
  auditoria = registrarEvento(auditoria, 'importacao-csv', 'Secretaria (demo)', '20 alunos importados por CSV (demonstração).', `${dias[0]}T10:02:00.000Z`);
  auditoria = registrarEvento(auditoria, 'chamada-registrada', 'Secretaria (demo)', `Chamada de ${dias[dias.length - 1]} registrada para 2 turmas.`, `${dias[dias.length - 1]}T11:05:00.000Z`);

  return {
    versao: 1,
    escola: 'Escola Municipal Horizonte (demonstração)',
    segredoCartao: gerarSegredo(),
    turmas,
    alunos,
    registros,
    auditoria,
    retencaoDias: 1825,
  };
}

export function estadoVazio(): Estado {
  return {
    versao: 1,
    escola: 'Minha escola',
    segredoCartao: gerarSegredo(),
    turmas: [],
    alunos: [],
    registros: [],
    auditoria: [],
    retencaoDias: 1825,
  };
}
