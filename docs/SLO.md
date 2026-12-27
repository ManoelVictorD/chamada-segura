# SLO e recuperação: Chamada Segura

- **Objetivo:** demonstração/serviço disponível e íntegro; orçamento
  de erro mensal de 1% das verificações de uptime (quando há uptime).
- **Detecção:** workflow de uptime/console do CI; falha abre alerta e
  só fecha com recuperação verificada, nunca por silêncio.
- **Recuperação:** rollback pela release anterior (docs/ROLLBACK.md);
  dado local do usuário não é tocado pela recuperação.
- **Revisão:** SLO e orçamento revistos a cada rotação de especialistas.

## Quando chamar uma pessoa (ESP-20, 2026-12-27)

Numa escola, alerta bom é o que protege a folha de chamada do dia.
Chama uma pessoa se a demonstração cair de forma confirmada pela
sonda ou se a conferência automática mostrar a tela de chamada sem
abrir, porque aí a secretaria perde o registro da manhã. A ação de
quem responde está escrita no RUNBOOK: voltar para a release
anterior e verificar a abertura antes de liberar. Barulho de sonda
sem repetição e aviso de atualização do aplicativo não acordam
ninguém, pois não tiram a chamada do ar.
