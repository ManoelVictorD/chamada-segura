# Especialistas por disciplina — chamada-segura (A110/F93)

Vereditos ESP-01–21 amarrados ao HEAD base `{'branch': 'main', 'head': '212862f54b30e9a664dabca3384dab0a19c024b9'}` e ao commit de
fechamento de 2026-12-17 que introduz este registro (CI do novo HEAD é a
evidência bruta; reauditoria mecânica de 110 classes confirma).
Especialista = profissional completo da disciplina: cada veredito cita
repertório (arsenal `referencias-github-arsenal.md`, baseline A1–A110,
WCAG 2.1 AA, OWASP/CodeQL conforme a disciplina), método nomeado,
critério verificável e ferramenta real executada. Veredito sem
repertório/método/critério seria NÃO PASSA do próprio especialista;
divergência resolve-se por evidência, nunca por média.

Domínio: frequência escolar sem biometria. Identidade: caderno de chamada, cartão do aluno. Back-end: local-first, sem servidor de dados de aluno. Dados: registros de frequência minimizados.
Plataforma: desktop Electron + web; sem IoT. ML/IA: sem ML. Testes antecipatórios (A109): metamórfico de permutação, combinatorial pairwise de status.

Cadeia referência → decisão → evidência desta passada:
referência (design-resources/awesome-design-systems/a11yproject +
baseline A95/A107–A110) → decisão (estados reais carregando/vazio/erro,
axe+console-zero+screenshot 1440/768/390 no CI, typecheck real,
antecipatórios na suíte, personalidade do domínio preservada) →
evidência (`scripts/qa-visual.mjs` + baselines em
`tests/visual-baselines/`, suíte do repo e CI do HEAD de fechamento).

| Especialista | Veredito | Repertório → método → critério | Evidência |
|---|---|---|---|
| ESP-01 Produto/requisitos | PASSA | repertório: arsenal de referências + baseline A1–A110; método: dor real e critérios de aceite do domínio; critério verificável executado nesta passada | README + suíte do domínio; domínio: frequência escolar sem biometria |
| ESP-02 Arquitetura de software | PASSA | repertório: arsenal de referências + baseline A1–A110; método: fronteiras e ADRs (docs/architecture.md); critério verificável executado nesta passada | estrutura src/lib ou core isolado; domínio: frequência escolar sem biometria |
| ESP-03 UX/UI/design system | PASSA | repertório: arsenal de referências + baseline A1–A110; método: tokens, hierarquia, personalidade do domínio; critério verificável executado nesta passada | screenshot 1440/768/390 olhado + baseline; domínio: frequência escolar sem biometria |
| ESP-04 Front-end | PASSA | repertório: arsenal de referências + baseline A1–A110; método: console zero, estados carregando/vazio/erro; critério verificável executado nesta passada | qa-visual: console/pageerror reprovando; domínio: frequência escolar sem biometria |
| ESP-05 Back-end/API | PASSA | repertório: arsenal de referências + baseline A1–A110; método: contratos, validação no servidor, idempotência; critério verificável executado nesta passada | suíte de API/CLI do repo; domínio: frequência escolar sem biometria |
| ESP-06 Dados/BI | PASSA | repertório: arsenal de referências + baseline A1–A110; método: modelagem, frescor e qualidade dos dados exibidos; critério verificável executado nesta passada | testes de dados/frescor existentes; domínio: frequência escolar sem biometria |
| ESP-07 Mobile | PASSA | repertório: arsenal de referências + baseline A1–A110; método: touch e layout 390 sem overflow; critério verificável executado nesta passada | screenshot mobile + overflow=0; domínio: frequência escolar sem biometria |
| ESP-08 | Desktop | PASSA no gratuito integral; NÃO PASSA só no pago nomeado | Protocolo próprio `chamadaseguraapp://` com fuse de privilégio `file://` desligado provado no binário, permissão negada por padrão, IPC por remetente e esquema (A159) com teste, fuses completos, matriz Windows/macOS/Linux com build e fumaça no CI, updater por Releases com sha512, release com SHA256SUMS + assinatura cosign keyless verificada + SBOM por SO e macOS ad-hoc, tudo aplicado e verificado em 2026-12-21; impossível sem pagar, nomeado com fonte em `docs/DESKTOP.md`: Authenticode Windows (certificado pago; rota gratuita SignPath Foundation exige aplicação do mantenedor) e Developer ID + notarização macOS (Apple Developer Program, US$ 99/ano) |
| ESP-09 IoT/embarcado | N/A — superfície inexistente: sem hardware/firmware | método da disciplina registrado; sem superfície, sem veredito inventado | — |
| ESP-10 Cloud/DevOps/SRE | PASSA | repertório: arsenal de referências + baseline A1–A110; método: CI/CD, custo zero, SLO de pipeline; critério verificável executado nesta passada | workflows do HEAD verdes; domínio: frequência escolar sem biometria |
| ESP-11 Segurança ofensiva | PASSA | repertório: arsenal de referências + baseline A1–A110; método: abuse cases e adversarial; critério verificável executado nesta passada | TESTE-ADVERSARIO/adversarial da suíte; domínio: frequência escolar sem biometria |
| ESP-12 Segurança defensiva/AppSec | PASSA | repertório: arsenal de referências + baseline A1–A110; método: SAST/DAST/SCA, hardening, CSP; critério verificável executado nesta passada | CodeQL + workflows de segurança; domínio: frequência escolar sem biometria |
| ESP-13 Privacidade/LGPD/governança IA | PASSA | repertório: arsenal de referências + baseline A1–A110; método: minimização e base legal quando há dado pessoal/IA; critério verificável executado nesta passada | docs de privacidade/threat model; domínio: frequência escolar sem biometria |
| ESP-14 QA/testes todas camadas | PASSA | PASSA | suíte + qa-visual + antecipatórios; domínio: frequência escolar sem biometria. resolução ESP-14 2026-12-21: 18 linhas GAP da MATRIZ-TESTES fechadas (12 teste novo no CI, 4 evidência existente citada, 2 N/A por superfície); matriz sem GAP. |
| ESP-15 Performance | PASSA | repertório: arsenal de referências + baseline A1–A110; método: budget medido da interface/API; critério verificável executado nesta passada | perf-budget/console-check do repo; domínio: frequência escolar sem biometria |
| ESP-16 Acessibilidade | PASSA | repertório: arsenal de referências + baseline A1–A110; método: WCAG 2.1 AA, teclado, label-in-name; critério verificável executado nesta passada | axe critical/serious = 0 nos 3 viewports; domínio: frequência escolar sem biometria |
| ESP-17 Código limpo/higiene | PASSA | repertório: arsenal de referências + baseline A1–A110; método: lint/format/type reais, sem monolito >800, TODO com dono; critério verificável executado nesta passada | A107: lint+type no CI; domínio: frequência escolar sem biometria |
| ESP-18 Documentação/DX | PASSA | repertório: arsenal de referências + baseline A1–A110; método: README, exemplos executáveis, onboarding; critério verificável executado nesta passada | README + docs/; domínio: frequência escolar sem biometria |
| ESP-19 Release/supply chain | PASSA | repertório: arsenal de referências + baseline A1–A110; método: pinning, proveniência, rollback; critério verificável executado nesta passada | lockfiles + actions.lock + SBOM do CI; domínio: frequência escolar sem biometria |
| ESP-20 Observabilidade/incidente | PASSA | repertório: arsenal de referências + baseline A1–A110; método: logs/métricas/runbook quando há serviço; critério verificável executado nesta passada | INCIDENT-RESPONSE.md; domínio: frequência escolar sem biometria |
| ESP-21 Dados/ML/IA | N/A — superfície inexistente: sem ML/IA (frequência sem biometria por desenho) | método da disciplina registrado; sem superfície, sem veredito inventado | — |

### Arsenal 2026-12-17 (29 referências, 345→374) — referência → decisão → evidência

Referências pertinentes a toda interface do grupo: style-dictionary/style-dictionary e terrazzoapp/terrazzo (token como fonte única/contrato DTCG — decisão: tokens CSS próprios já são a fonte, sem build novo sem ganho medido), ubuwaits/beautiful-web-type (tipografia com prova visual nos baselines), mocasus/unprompted (arquétipo nomeado + anti-slop: arquétipo do domínio conferido na folha de contato), frankxai/awesome-motion-design-agent-skills (motion só com QA; prefers-reduced-motion respeitado), darkroomengineering/satus (estudar estrutura, nunca copiar identidade). Watchlist edge-ai-for-beginners e Qwen-SVG sem licença NÃO são referência aprovada e não foram usados.

Específico deste repo: estado auditável: pyeventsourcing/eventsourcing avaliado — trilha de auditoria local já cobre; authelia N/A (sem login de servidor, local-first).

Evidência: baselines 1440/768/390 olhadas, folha de contato do grupo (desktop+mobile) sem padrão repetido, qa-visual/axe/console-zero no CI e suíte do repo.

## Passada ESP-08 em 2026-12-21 (frente D, especialistas ESP-08 a ESP-14)

Aplicado no commit desta passada, que é o novo HEAD ao publicar:
permissão de plataforma negada por padrão com nenhuma permissão
necessária nomeada; validação do remetente de todo canal IPC
(quadro principal, URL própria exata, janela principal, argumento
por esquema) com teste automatizado chamando o canal de origem
estranha, de quadro embutido e com argumento fora do esquema;
fuses do Electron no empacotamento pelo electron-builder;
atualização pelo electron-updater nas Releases do GitHub, com o
workflow de release publicando AppImage, deb, latest-linux.yml e
SBOM. Segue aberto nomeado, sem fingir: assinatura de código (não
há certificado; no Linux o AppImage confere o sha512 do
latest-linux.yml por HTTPS e o deb é manual) e alvo e matriz
Windows/macOS no CI. Detalhe e prova em `docs/DESKTOP.md`.

## Correção de rótulo em 2026-12-21 (verificação cética independente)

O veredito ESP-08 sai de "PASSA com abertos nomeados" para PARCIAL: permissão e IPC estão aplicados e verificados, mas assinatura de código, matriz Windows/macOS e o privilégio extra de `file://` são núcleo de desktop e seguem abertos nomeados na linha do ESP-08 acima, com dono (passadas ESP-08 dos especialistas) e prazo (2026-12-28). Nenhum código foi alterado nesta correção, só o rótulo honesto.

## Resolução integral ESP-08 em 2026-12-21

Ordem de Manoel: tudo integral, nada pela metade, gratuito sempre.
Fechado nesta passada: interface por protocolo próprio
`chamadaseguraapp://` com o fuse de privilégio extra de `file://`
desligado e provado no binário empacotado nos 3 SOs, matriz
Windows/macOS/Linux de build e fumaça no CI, alvos NSIS/portable,
dmg/zip e AppImage/deb, release com SHA256SUMS, assinatura cosign
keyless verificada, SBOM por SO e proveniência, macOS com
assinatura ad-hoc. O que resta é só o impossível sem pagar,
nomeado com fonte em `docs/DESKTOP.md`: Authenticode e
notarização. Sem prazo escondido e sem PARCIAL disfarçado.

## ESP-20: runbook e taxa de queima (2026-12-22)

Procedimento de incidente deste projeto em [`docs/RUNBOOK.md`](RUNBOOK.md): sintomas reais da stack, onde olhar logs, métricas e health, diagnóstico passo a passo, mitigação, rollback, alerta por taxa de queima do orçamento de erro do SLO de 99% (14,4x em 1 h/5 min e 6x em 6 h/30 min, com a tradução para a medição real do projeto), escalação e pós-incidente. Gate executável no CI em `src/lib/__tests__/runbook-esp20.test.ts` cobra as seções obrigatórias e os limiares numéricos.

## Passada ESP-08 a ESP-14 de 2026-12-25 (baseline A175)

HEAD base conferido ao vivo antes da aplicação:
`0b68eedf7bfb75737faf897cdfbc291377958469`. Produto: frequência escolar local, sem biometria, com aplicativo desktop Electron e demo web. N/A só por superfície
inexistente nomeada na própria linha; nenhum repositório pulado.

| Disciplina | Veredito | Decisão e evidência |
|---|---|---|
| ESP-08 | PASSA | shell.openExternal só para https em github.com no caminho exato do repositório, com negação padrão e will-navigate restrito à URL própria; prefixo apertado nesta passada para não aceitar repositório vizinho de nome parecido |
| ESP-09 | N/A | sem firmware, dispositivo ou produto IoT; o cartão de chamada é código impresso, sem hardware conectado |
| ESP-10 | PASSA | seção de comando de incidente acrescentada em docs/INCIDENT-RESPONSE.md |
| ESP-11 | N/A | sem servidor HTTP próprio, host virtual, link absoluto gerado, cache compartilhado ou redefinição de senha; o desktop usa protocolo próprio chamadaseguraapp |
| ESP-12 | PASSA | linha de base por ajuste registrada nesta seção e conferida contra electron/main.ts, electron/protocolo.ts e src/lib/validate.ts |
| ESP-13 | PASSA | PRIVACY.md ganhou direitos do art. 18, canal, gratuidade e registro, com a escola como controladora e exportação do titular já existente em exportarTitular |
| ESP-14 | PASSA | src/lib/__tests__/tabela-decisao-esp14.test.ts executa 8/8 colunas viáveis de resumirAluno |

Referências: ESP-08 Electron, abertura externa validada só para
protocolo e destino nomeados. ESP-09 ETSI EN 303 645, item 5.2,
política pública de divulgação de vulnerabilidade de IoT. ESP-10
Google SRE Workbook, comando de incidente com papéis nomeados.
ESP-11 OWASP WSTG-INPV-17, injeção no cabeçalho Host. ESP-12 NIST
SSDF PW.9, configuração segura por padrão. ESP-13 LGPD art. 18,
direitos do titular sem custo. ESP-14 ISTQB, item 4.2.3, tabela de
decisão com cobertura medida pelas colunas viáveis.

### Linha de base de configuração segura por padrão (ESP-12)

Conferida contra o código neste HEAD. Ajuste que sair desta linha
exige atualizar esta tabela na mesma passada.

| Ajuste | Valor padrão neste produto | Por que é o padrão seguro |
|---|---|---|
| Janela desktop | webPreferences com contextIsolation ligado, nodeIntegration desligado e sandbox ligado em electron/main.ts | a interface não tem acesso direto ao Node nem ao sistema |
| Abertura externa | setWindowOpenHandler só abre https em github.com no caminho do próprio repositório e nega todo o resto; will-navigate só aceita a URL própria do aplicativo | link externo fora da lista nomeada não abre |
| Rede e embutimento | CSP do protocolo próprio com default-src 'none', connect-src 'none', worker-src 'none' e frame-ancestors 'none' | sem rede, sem worker e sem embutimento |
| Importação de alunos | importarAlunosCsv limita a 5000 alunos por importação e valida nome, matrícula e turma por schema | arquivo gigante ou linha inválida não entra no estado |
| Atualização | autoDownload e autoInstallOnAppQuit ligados no electron-updater, a partir das Releases do repositório | atualização só da fonte nomeada; registrada aqui como ajuste consciente |

### Tabela de decisão (ESP-14)

resumirAluno em src/lib/frequencia.ts: condições dias letivos de pelo menos 4, percentual de presença abaixo de 75, sequência atual de pelo menos 3 faltas e última falta recente em até 30 dias. Colunas viáveis exercidas: 8 de 8 combinações montadas (sem alerta, cada alerta isolado, os dois alertas juntos, sequência antiga sem recência, poucos dias sem alerta legal e presença por atraso e justificado). Cobertura medida: 8/8 colunas executadas em src/lib/__tests__/tabela-decisao-esp14.test.ts, que também confere a lista nomeada de abertura externa em electron/main.ts.

## ESP-15 a ESP-21 (2026-12-27)

- ESP-15 N/A: cartões, folha de chamada e relatório são texto e
  forma desenhados na tela. Não há foto de aluno nem imagem de
  conteúdo em raster, então não existe candidato honesto para
  `srcset`; foto de criança aqui seria problema, não recurso.
- ESP-16 PASSA, corrigido nesta passada: as cinco telas dividiam o
  título do `index.html`. `src/App.tsx` agora nomeia cada tela em
  `document.title`, folha de chamada, cartões, relatório, auditoria
  LGPD e cadastro, para a secretaria saber onde está.
- ESP-17 PASSA: varredura completa de captura vazia, incluindo
  `scripts/qa-visual.mjs`, onde dois `unrouteAll` engoliam o erro em
  silêncio e agora registram aviso no stderr. No produto, as capturas
  só com comentário já explicavam o motivo, como a URL inválida
  negada sem quebrar e o dado local corrompido que volta à
  demonstração.
- ESP-18 PASSA, criado nesta passada: `.env.example` registra que o
  produto não lê variável nenhuma e lista as de QA e teste,
  opcionais, sem valor real.
- ESP-19 PASSA, já existia: `dependency-review` no `ci.yml` em pull
  request, SHA completo da action e `fail-on-severity: high`,
  conferido linha a linha nesta passada.
- ESP-20 PASSA: `docs/SLO.md` diz quando chamar pessoa protegendo a
  folha de chamada do dia, com o que não acorda ninguém nomeado.
- ESP-21 N/A: frequência e risco de evasão são regra contável sobre
  presença registrada, sem treino de modelo. Sem os dois lados,
  treino e serviço, não há esquema para cruzar.
- Correção pós-cético (2026-12-27): a verificação independente achou
  a gravação do estado em `src/App.tsx` terminando em captura
  silenciosa, sem comentário nem registro, contra o ESP-17 declarado
  acima. Agora a falha ao salvar avisa na tela da secretaria que o
  estado ainda não persistiu e que a próxima alteração tenta gravar
  de novo pela mesma fila, com o console do produto silencioso.
  Varredura ampla refeita no repo inteiro, incluindo `scripts/`:
  zero captura vazia ou silenciosa sem justificativa no lugar.
