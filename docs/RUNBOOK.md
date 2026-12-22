# Runbook de operação: Chamada Segura

Superfície: aplicativo desktop em Electron e React (`electron/main.ts`, `electron/preload.ts`, interface em `src/`), com frequência e trilha de auditoria LGPD encadeada por hash em `src/lib/`, dado local no aparelho da escola e página de apresentação no GitHub Pages. A única requisição de rede do aplicativo empacotado é a checagem de atualização nas Releases do GitHub, sem dado de aluno.

Este runbook é o procedimento de incidente deste projeto (ESP-20,
observabilidade e incidente). O objetivo de disponibilidade e o
orçamento de erro estão em `docs/SLO.md`; a resposta a incidente de
segurança, quando existir, está em `docs/INCIDENT-RESPONSE.md`.

## Sintomas e primeiros sinais

- Aplicativo instalado não abre, abre em tela branca ou fecha ao registrar a chamada em algum sistema operacional.
- Frequência registrada some, relatório de evasão diverge da lista ou o cartão do aluno não valida offline.
- Trilha de auditoria com hash que não encadeia, ou verificação de integridade reprovando dado que ninguém alterou.
- Atualização não é detectada, baixa e não instala, ou a página publicada sai do ar com uptime vermelho.
- Qualquer requisição de rede além da checagem de atualização: tratar como incidente de privacidade na hora.

## Onde olhar: logs, métricas e health

- Actions: `uptime.yml` (página, horário), `ci.yml` (matriz Windows, macOS e Linux de build e fumaça) e `release.yml` com somas SHA256 e assinatura.
- No aparelho afetado: versão instalada, sistema operacional e log do processo principal do Electron, sem copiar dado de aluno para fora da escola.
- Regra e trilha: `src/lib/frequencia.ts`, `src/lib/auditoria.ts`, `src/lib/cartao.ts` e os testes em `src/lib/__tests__/`.
- Local: `npm run test:coverage`, `npm run build:web` e a fumaça do pacote do sistema afetado.
- Alerta nunca fecha por silêncio: só fecha com a recuperação
  verificada ao vivo, do mesmo jeito que um usuário veria.

## Diagnóstico passo a passo

1. Confirme versão e sistema operacional antes de tudo: defeito de um pacote só não se corrige mexendo nos três.
2. Reproduza com a base de demonstração, nunca com dado real de aluno, e compare relatório e lista no mesmo recorte.
3. Se a cadeia de hash reprova, pare de gravar na trilha, preserve uma cópia do estado e identifique o primeiro elo divergente antes de qualquer reparo.
4. Se a atualização falha, confira a Release publicada, as somas e a assinatura antes de culpar a instalação.
5. Registre versão, HEAD da Release, horário e sintoma exato, sem dado pessoal no registro.

## Mitigação

- Versão instalada quebrada: oriente voltar para a Release anterior boa pelo rollback abaixo, preservando o dado local da escola.
- Trilha sob suspeita: contenha gravando o mínimo, preserve evidência e siga `docs/INCIDENT-RESPONSE.md`; nunca reescreva a trilha para ela voltar a fechar.
- Página fora do ar: rollback da publicação; o aplicativo instalado não depende da página para a chamada do dia.
- Contenha antes de corrigir a causa: serviço de pé com a última
  versão boa vale mais que diagnóstico rápido com o serviço fora.

## Rollback

O procedimento completo está em `docs/ROLLBACK.md`. Resumo de
incidente: identifique a última versão boa pelo histórico de
publicações e Releases, volte para ela sem apagar dado local de
usuário, confirme ao vivo como espectador e só então investigue a
versão quebrada fora do ar. Rollback não é correção: a causa volta
como item rastreado com teste de regressão antes de republicar.

## Alerta por taxa de queima do orçamento de erro

SLO vigente em `docs/SLO.md`: 99% em janela móvel de 30 dias, ou
seja, orçamento de erro de 1% das verificações. A taxa de queima é
a taxa de erro observada dividida por 1%: queima de 1x consome o
orçamento exatamente no ritmo do mês; acima disso, o orçamento
acaba antes do fim da janela.

SLI medido: verificações horárias do workflow `.github/workflows/uptime.yml` sobre a página publicada https://manoelvictord.github.io/chamada-segura/, somadas às falhas de atualização relatadas pelas instalações.

| Severidade | Queima | Janela longa | Janela curta | Orçamento consumido | Ação |
|---|---|---|---|---|---|
| Página imediata | 14,4x | 1 h | 5 min | 2% em 1 h | acordar o dono e mitigar agora |
| Página | 6x | 6 h | 30 min | 5% em 6 h | mitigar no mesmo turno |
| Ticket | 3x | 24 h | 2 h | 10% em 24 h | corrigir com prazo no dia seguinte |
| Ticket | 1x | 3 dias | 6 h | 10% em 3 dias | planejar a correção na semana |

A janela curta confirma que a queima continua agora e evita alerta
por um pico já resolvido: as duas janelas precisam estar acima do
limiar ao mesmo tempo. Com SLO de 99%, queima de 14,4x significa
taxa de erro de 14,4% sustentada; 6x significa 6%; 3x significa 3%.

Tradução para a medição real deste projeto: com probe horário são cerca de 720 verificações no mês e o orçamento de 1% tolera cerca de 7 falhas da página. Falha no aplicativo instalado, perda de frequência ou quebra da cadeia de auditoria não esperam taxa de queima: são incidentes imediatos, porque o dado é de aluno e a trilha precisa continuar íntegra.

Orçamento estourado no mês congela publicação de funcionalidade
nova até a confiabilidade voltar: só entra correção de incidente,
segurança e dado errado, registrada no CHANGELOG.

## Escalação

- Dono do projeto: Manoel Victor Duarte. Incidente de página
  imediata, veredito ou dado errado no ar e suspeita de segurança
  sobem para ele na hora, com sintoma, horário da primeira falha,
  HEAD publicado e o que já foi tentado.
- Quem detectar abre issue no repositório com esses quatro dados e
  mantém a issue como registro único do incidente até o fechamento.
- Suspeita de segurança segue também `SECURITY.md` e, quando
  existir, `docs/INCIDENT-RESPONSE.md`, sem esperar o fim do
  diagnóstico de disponibilidade.

## Pós-incidente

Sem culpa e na mesma passada do fechamento: causa, impacto com
horário de início e fim, orçamento de erro consumido, correção
aplicada, teste de regressão que reprova o defeito antigo e trava
nova no checklist ou no CI quando o defeito puder voltar. O resumo
vai para a issue do incidente e para o CHANGELOG quando o usuário
foi afetado. Se o runbook não cobriu o caso, ele é atualizado no
mesmo commit da correção.
