// Estados da UI (A95): carregando/vazio/erro reais e testados.
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../../App';

describe('estados da UI — carregando, vazio e erro', () => {
  beforeEach(() => localStorage.clear());

  it('carregando: anuncia role=status/aria-busy e sai ao montar a folha', async () => {
    render(<App />);
    const carregando = screen.getByText(/Carregando os dados desta máquina/);
    expect(carregando.getAttribute('role')).toBe('status');
    expect(carregando.getAttribute('aria-busy')).toBe('true');
    expect(await screen.findByText('Alice Ferreira')).toBeTruthy();
    expect(screen.queryByText(/Carregando os dados/)).toBeNull();
  });

  it('erro: código de cartão inválido é recusado com aviso de recuperação', async () => {
    render(<App />);
    await screen.findByText('Alice Ferreira');
    fireEvent.change(screen.getByLabelText(/Código do cartão/), { target: { value: 'CS-0000000000-0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar presença' }));
    expect(screen.getByText(/Código não reconhecido/)).toBeTruthy();
  });

  it('vazio: relatório sem registros além do prazo é estado explícito', async () => {
    render(<App />);
    await screen.findByText('Alice Ferreira');
    fireEvent.click(screen.getByRole('button', { name: 'Relatório de frequência' }));
    expect(screen.getByText(/Presença nos últimos dias letivos/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Auditoria LGPD' }));
    fireEvent.click(screen.getByRole('button', { name: 'Executar expurgo por retenção' }));
    expect(await screen.findByText(/Nenhum registro além do prazo de retenção/)).toBeTruthy();
  });
});
