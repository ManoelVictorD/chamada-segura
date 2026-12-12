// Formatação pt-BR e datas — sem depender de locale do sistema nos testes.

export function dataBr(dataIso: string): string {
  const [ano, mes, dia] = dataIso.split('-');
  if (!ano || !mes || !dia) return dataIso;
  return `${dia}/${mes}/${ano}`;
}

export function dataCurta(dataIso: string): string {
  const [, mes, dia] = dataIso.split('-');
  return dia && mes ? `${dia}/${mes}` : dataIso;
}

export function hojeIso(agora: Date = new Date()): string {
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function instanteBr(instanteIso: string): string {
  const d = new Date(instanteIso);
  if (Number.isNaN(d.getTime())) return instanteIso;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function percentualBr(valor: number): string {
  return `${valor.toFixed(1).replace('.', ',')}%`;
}

export const TURNO_ROTULO: Record<string, string> = {
  manha: 'Manhã',
  tarde: 'Tarde',
  noite: 'Noite',
  integral: 'Integral',
};
