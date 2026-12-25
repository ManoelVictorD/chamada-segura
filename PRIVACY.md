# Privacidade — Chamada Segura

- **Telemetria de terceiros: nenhuma.** Sem analytics, pixel ou fonte
  externa rastreável na demonstração.
- **Dado local fica local.** O que a interface guarda no navegador
  (localStorage/IndexedDB, quando usa) serve só ao funcionamento no
  próprio dispositivo, com expiração e caminho de apagar/exportar na
  própria interface quando há dado do usuário.
- **Minimização:** só o campo necessário à tarefa; nada de CPF, senha
  ou dado sensível em log, URL ou armazenamento em claro.
- **Base legal e finalidade:** execução da tarefa pedida pelo usuário;
  nenhum compartilhamento com terceiros além do serviço que o próprio
  usuário configurar explicitamente.
- **Direitos:** apagar os dados locais do navegador encerra o
  tratamento local; dúvidas pelo canal do SECURITY.md.

## Registro de tratamento (LGPD, ESP-13)
- Finalidade: executar a tarefa pedida pelo usuário neste produto.
- Base legal: execução de contrato/legítimo interesse conforme o uso;
  dado sensível só com base legal específica declarada na interface.
- Retenção: dado local expira/apaga pelo próprio usuário; sem cópia
  em servidor além do que o serviço configurado por ele exigir.
- Direitos: acesso, correção, exportação e eliminação pelo canal do
  SECURITY.md; encarregado/DPO responde por esse canal.
- IA Aplicada: quando houver modelo/IA, a interface declara uso,
  limites e revisão humana para decisão sobre pessoa.
- **Atualização do app desktop:** o aplicativo empacotado consulta as
  Releases do GitHub para verificar versão nova (electron-updater).
  A requisição leva o endereço IP e a versão do app ao GitHub, sem
  nenhum dado do estado local, que nunca sai da máquina. A demo web
  não faz essa consulta.

## Direitos do titular (LGPD art. 18, ESP-13, 2026-12-25)

Os dados tratados são os da escola que usa o aplicativo: nome e matrícula interna do aluno, turma, registros de chamada com status, origem e instante, tudo guardado no aparelho da escola, sem servidor do projeto. A escola é a controladora desses dados e o aplicativo apenas executa a tarefa no equipamento dela. A atualização do aplicativo desktop consulta as Releases do GitHub levando endereço IP e versão do app, sem dado do estado local.

Direitos garantidos sem custo algum para a pessoa: confirmar se há
tratamento, acessar os dados, corrigir dado incompleto, inexato ou
desatualizado, pedir anonimização, bloqueio ou eliminação de dado
desnecessário, excessivo ou tratado fora da lei, pedir portabilidade
quando aplicável, saber com quem houve compartilhamento, revogar
consentimento quando ele for a base do tratamento e se opor a
tratamento irregular. Como o dado fica no aparelho ou sob controle de
quem usa, a maior parte desses direitos se exerce direto no produto,
apagando, corrigindo ou exportando o que está guardado.

Canal nomeado para o que não se resolve no produto:
victorduarterabelo@gmail.com, o mesmo canal do SECURITY.md. O pedido
é atendido sem custo, com confirmação de recebimento e resposta sobre
o que foi feito. Registro: cada pedido recebido por esse canal é
anotado com data, direito pedido, providência tomada e data da
resposta, sem guardar cópia do dado pessoal além do necessário para
provar o atendimento.
