# Chamada Segura

**Frequência escolar sem biometria** — lista de chamada, cartão do aluno com
código verificável offline, relatório de frequência com alerta de evasão e
trilha de auditoria LGPD encadeada por hash. **Local, gratuito, em pt-BR.**
A única requisição de rede do app empacotado é a checagem de
atualização nas Releases do GitHub, sem dado de aluno.

▶ **Demonstração no navegador:** https://manoelvictord.github.io/chamada-segura/
(dados 100% fictícios, ficam só no seu navegador)

## Captura de tela

![Captura de tela da interface do projeto](tests/visual-baselines/desktop.png)

## Por que este projeto existe

Em novembro de 2026, a **ANPD suspendeu o uso de biometria para registro de
frequência nas escolas do Paraná (Despacho 2/2026)**: dado biométrico de
criança e adolescente é dado pessoal sensível (LGPD art. 11), e a coleta em
massa nas escolas não tinha base legal nem salvaguardas suficientes. A escola
ficou com um problema prático e imediato: **como registrar a chamada todo dia
sem biometria, sem voltar ao papel solto e sem entregar os dados dos alunos
para uma nuvem qualquer?**

O Chamada Segura é a resposta completa:

- **Folha de chamada digital** — presença, falta, atraso e justificado com um
  toque (carimbos P/F/A/J), correção auditada, histórico por dia letivo.
- **Cartão do aluno sem biometria** — cartão imprimível com código
  `CS-XXXXXX-C` derivado da matrícula com um segredo que só existe na máquina
  da escola. O aluno apresenta o cartão, a secretaria digita ou usa um leitor
  USB comum (que emula teclado) e a presença é registrada. Código de outra
  escola não funciona; foto do cartão não revela dado de ninguém. Há também o
  **código do dia**, rotativo, para portaria/lousa.
- **Relatório de frequência** — percentual por aluno e turma, mapa de calor de
  presença por dia, exportação CSV que abre direto no Excel, alerta de
  **risco de evasão** (3+ faltas seguidas) e de frequência **abaixo dos 75%**
  mínimos da LDB (art. 24, VI) — para a escola fazer busca ativa cedo.
- **Trilha de auditoria LGPD** — todo registro, correção, exportação, importação
  e expurgo entra numa cadeia append-only com hash SHA-256 encadeado: alterar,
  apagar ou reordenar qualquer evento quebra a cadeia e o app aponta o elo.
- **LGPD na prática** — minimização (só nome, matrícula interna e turma; sem
  CPF, sem foto, sem localização, sem biometria), base legal registrada,
  exportação dos dados do titular (art. 18) e expurgo por retenção (art. 15/16).

## Como rodar

### Demonstração web (sem instalar nada)

Abra https://manoelvictord.github.io/chamada-segura/ — a escola de
demonstração já vem com 2 turmas, 20 alunos fictícios e 20 dias letivos de
histórico, incluindo um aluno em risco de evasão para você ver o alerta.

### Aplicativo desktop (Electron — Linux, Windows, macOS)

```bash
npm ci
npm run build
npm start          # abre o app desktop
npm run dist       # gera AppImage + .deb (Linux) em release/
```

No desktop, o estado vive num único arquivo JSON na pasta de dados do usuário
(gravado de forma atômica, permissão 0600), validado por schema a cada leitura
e escrita no processo main. O renderer nunca toca o disco diretamente.

### Desenvolvimento

```bash
npm ci
npm run dev        # Vite em http://127.0.0.1:5173
npm test           # Vitest (unidade, fuzz e interface)
npm run lint       # ESLint
npm run typecheck  # TypeScript strict
npm run build      # Electron (tsc) + Vite
```

Requer Node ≥ 24.24.0 (patch de segurança vigente). `scripts/setup-env.sh`
prepara o runtime quando o Node do sistema está abaixo.

## Arquitetura

```
src/lib/        núcleo puro e testável (sem rede, sem disco)
  sha256.ts     SHA-256 síncrono (vetores NIST nos testes)
  cartao.ts     código do cartão + código do dia + barras
  auditoria.ts  trilha append-only encadeada por hash
  frequencia.ts chamada idempotente, estatísticas, alertas, CSV, expurgo
  validate.ts   schemas Zod de toda entrada (form, CSV, IPC, disco)
  demo.ts       escola fictícia determinística da demonstração
src/App.tsx     interface (folha pautada + lousa verde)
electron/       main (janela segura, IPC validado, arquivo atômico) + preload
scripts/        console-check A39 (Chromium headless, 0 mensagens)
```

Detalhes em [docs/architecture.md](docs/architecture.md) e o modelo de ameaças
em [THREAT-MODEL.md](THREAT-MODEL.md).

## Segurança e Cybersecurity

Este projeto segue uma baseline de segurança completa (a mesma de todos os
projetos do autor): Gitleaks com trava de configuração + TruffleHog com
verificação de validade, Semgrep + CodeQL `security-extended` com SARIF,
`npm audit` bloqueante em HIGH/CRITICAL, Trivy, OSSF Scorecard, Socket.dev,
OWASP ZAP contra o site publicado, actions fixadas por SHA com
`actions.lock`, permissões mínimas de CI, zizmor nos workflows, Dependabot
(alerts + security updates), secret scanning + push protection, branch
protection, private vulnerability reporting, `security.txt`, CSP restritiva
(`connect-src 'none'` — o app não fala com a rede) e console do navegador
totalmente silencioso verificado em Chromium headless a cada CI.

Para reportar uma vulnerabilidade, veja [SECURITY.md](SECURITY.md).

- **Canary token (A49):** tripwire de detecção — https://canarytokens.com/traffic/stuff/4r54bukefagfmmr6ojdl44xx0/submit.aspx — PLANTADA 12/12/2026; se alguém acessar essa URL, um alerta vai para o e-mail de monitoramento. Nunca acesse a URL plantada.

## O que este projeto NÃO faz

- Não coleta biometria de ninguém (é o ponto do projeto).
- Não envia dado para nuvem, servidor ou terceiro — não há back-end.
- Não substitui o sistema oficial da rede de ensino nem o diário de classe
  exigido pela secretaria de educação; é a ferramenta local da escola para a
  chamada do dia a dia e para a evidência de frequência.
- Não faz reconhecimento facial, geolocalização nem controle de acesso físico.

## Próximos passos / Roadmap

- Leitura do cartão por câmera (QR) como alternativa ao leitor USB, mantendo
  o processamento 100% local e sem armazenar imagem.
- Diário de classe imprimível por bimestre (PDF local).
- Múltiplos operadores com PIN individual na trilha de auditoria.
- Backup cifrado do arquivo de estado com senha da escola.

## Licença

MIT — veja [LICENSE](LICENSE). Feito por Manoel Victor Duarte.
IA Aplicada, Dados, Cloud, LGPD e Cybersecurity, sem complicar: aqui, a
tecnologia certa é a que coleta o mínimo.


Matriz de camadas de testes (baseline A65): [docs/MATRIZ-TESTES.md](docs/MATRIZ-TESTES.md).

## Como usar

```bash
npm ci --ignore-scripts
npm start
npm run dev
```

Testes: rode a suíte do repositório antes de qualquer mudança (comando no `package.json`/CI). Contribuição: veja `CONTRIBUTING.md`.
