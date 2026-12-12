import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../../App';

describe('App — folha de chamada', () => {
  beforeEach(() => localStorage.clear());

  it('abre na folha de chamada com a turma de demonstração', async () => {
    render(<App />);
    expect(await screen.findByText('Alice Ferreira')).toBeTruthy();
    expect(screen.getByText('Chamada Segura')).toBeTruthy();
    expect(screen.getByText(/frequência sem biometria/)).toBeTruthy();
  });

  it('mostra o alerta de faltas seguidas do aluno em risco', async () => {
    render(<App />);
    expect(await screen.findByText(/4 faltas seguidas/)).toBeTruthy();
  });

  it('carimbar presença registra e avisa', async () => {
    render(<App />);
    await screen.findByText('Alice Ferreira');
    const botoes = screen.getAllByRole('button', { name: /P\s*Presente/ });
    fireEvent.click(botoes[0]);
    expect(screen.getByText(/presente registrado/)).toBeTruthy();
  });

  it('código de cartão inválido é recusado com aviso', async () => {
    render(<App />);
    await screen.findByText('Alice Ferreira');
    fireEvent.change(screen.getByLabelText(/Código do cartão/), { target: { value: 'CS-0000000000-0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar presença' }));
    expect(screen.getByText(/Código não reconhecido/)).toBeTruthy();
  });

  it('navega para cartões, relatório, auditoria e cadastro', async () => {
    render(<App />);
    await screen.findByText('Alice Ferreira');
    fireEvent.click(screen.getByRole('button', { name: 'Cartões dos alunos' }));
    expect(screen.getByText(/Cartão imprimível/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Relatório de frequência' }));
    expect(screen.getByText('Presença nos últimos dias letivos')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Auditoria LGPD' }));
    expect(screen.getByText(/Trilha de auditoria íntegra/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Turmas e alunos' }));
    expect(screen.getByText('Importar alunos (CSV)')).toBeTruthy();
  });
});
