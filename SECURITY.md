# Política de Segurança — Chamada Segura

## Como reportar uma vulnerabilidade

Use o **private vulnerability reporting** do GitHub deste repositório:
https://github.com/ManoelVictorD/chamada-segura/security/advisories/new

Não abra issue pública com detalhes de uma falha ainda não corrigida.
Prazo de primeira resposta: até 72 horas. Correção de falha crítica: meta de
7 dias, com release e nota no CHANGELOG.

O site publicado também expõe `/.well-known/security.txt` (RFC 9116) com o
mesmo canal.

## O que o projeto faz com dados

- **Nenhum dado sai da máquina.** Não há back-end, nuvem, analytics nem
  telemetria. A CSP da demo é `connect-src 'none'` e o CI falha se o app
  tentar qualquer requisição externa.
- Dados tratados: nome do aluno, matrícula interna, turma e registros de
  frequência. **Sem biometria, sem CPF, sem foto, sem localização.**
- No desktop, o estado fica num arquivo JSON na pasta de dados do usuário
  (permissão 0600, escrita atômica). Na demonstração web, fica no
  `localStorage` do navegador, com alunos fictícios.
- O segredo que deriva o código do cartão é gerado localmente com CSPRNG e
  nunca é transmitido. Quem tem acesso ao arquivo de estado tem acesso aos
  dados — proteja a conta do sistema operacional da secretaria como protegeria
  o diário de classe em papel, com a vantagem da trilha de auditoria.

## Versões suportadas

A versão mais recente da branch `main` recebe correções de segurança.
Dependências são monitoradas por Dependabot (alerts + security updates) e o
CI bloqueia vulnerabilidade HIGH/CRITICAL conhecida.
