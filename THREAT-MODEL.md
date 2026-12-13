# Modelo de Ameaças — Chamada Segura

## 1. Contexto e ativos

Aplicativo desktop (Electron) + demonstração web estática para registro de
frequência escolar **sem biometria**, criado após a suspensão da biometria nas
escolas do Paraná pela ANPD (Despacho 2/2026). Ativos:

- **Dados pessoais de crianças e adolescentes** (nome, matrícula interna,
  turma, frequência) — proteção integral (ECA art. 17; LGPD art. 14).
- **Integridade do registro de frequência** — a frequência afeta aprovação,
  bolsa/benefícios e busca ativa; adulteração silenciosa é o risco central.
- **Segredo do cartão** — deriva os códigos; vazamento permite forjar cartão.
- **Trilha de auditoria** — a evidência de quem fez o quê.

Não há servidor, conta, nuvem nem rede: a superfície é a máquina da escola e
o código publicado.

## 2. Ameaças e mitigações

| Ameaça | Mitigação |
|---|---|
| Coleta excessiva / biometria de menor | Por desenho: só nome, matrícula interna e turma. Sem CPF, foto, localização ou biometria (minimização, LGPD art. 6º III) |
| Adulteração silenciosa da chamada | Trilha append-only encadeada por SHA-256; correção é evento novo, nunca edição; verificação aponta o primeiro elo rompido |
| Cartão forjado / código de outra escola | Código derivado com segredo local de 32 bytes (CSPRNG); comparação em tempo constante; dígito verificador contra erro de digitação |
| Foto do código do dia reutilizada | Código do dia rotativo por data; o de ontem não registra hoje |
| Vazamento pela rede | Nenhuma requisição: CSP `connect-src 'none'`, CI falha com requisição externa, sem analytics/telemetria |
| XSS na demonstração web | React (escape por padrão), CSP restritiva sem `unsafe-inline`/`unsafe-eval`, sem `dangerouslySetInnerHTML`, validação Zod de toda entrada |
| Clickjacking da demo | Frame-buster em JS (Pages não permite header `frame-ancestors`; diretiva fora da meta CSP — baseline A39) |
| Renderer comprometido no desktop | `contextIsolation`, `sandbox`, `nodeIntegration` desligado, preload mínimo (3 funções), IPC revalidado com Zod no main, navegação e `window.open` negados |
| Estado corrompido/adulterado no disco | Schema Zod na leitura (hash inválido recusa), escrita atômica (tmp + rename), permissão 0600, limite de tamanho |
| CSV malicioso na importação | Validação linha a linha, limite de linhas, duplicidade recusada, erro reportado sem quebrar a importação |
| Segredo vazado no repositório | Gitleaks (histórico completo) + trava A51 de configuração, TruffleHog com verificação, secret scanning + push protection, pre-commit |
| Dependência vulnerável/maliciosa | `npm audit` HIGH/CRITICAL bloqueante, Trivy, Socket.dev, dependency review, Dependabot, actions por SHA + `actions.lock`, zizmor |
| Retenção além do necessário | Expurgo por retenção configurável com registro na auditoria (LGPD art. 15/16) |
| Acesso físico à máquina da secretaria | Fora do alcance do app: conta do SO com senha e bloqueio de tela (registrado no README/SECURITY). O arquivo 0600 e a auditoria limitam e evidenciam o dano |

## 3. Decisões registradas

- **SHA-256 próprio síncrono** em vez de WebCrypto assíncrono: o mesmo código
  roda em renderer, main e testes; conferido contra vetores NIST. Não é
  criptografia de confidencialidade — é integridade (cadeia) e derivação de
  código com segredo. O estado em si não é cifrado nesta versão (ver roadmap:
  backup cifrado); a proteção é a conta do SO + permissão 0600.
- **Código do cartão não é senha**: é identificador verificável. Quem fotografa
  o cartão de um aluno pode registrar presença por ele — o mesmo risco do
  cartão físico de qualquer escola. A mitigação é operacional (conferência
  visual na portaria) + código do dia rotativo quando o risco importar.
- **GitHub Pages sem headers**: CSP via meta (sem `frame-ancestors`, que só
  vale por header e sujaria o console — A39) + frame-buster. No desktop, a CSP
  completa vai também por header de sessão, incluindo `frame-ancestors 'none'`.
- **Sem service worker**: a demo não cacheia nada; nenhum dado de aluno real
  deve ser digitado na demonstração pública (a tela avisa que é demonstração).

## 4. Baseline aplicada

Seção 1 (todos os projetos) + itens de Desktop da baseline de segurança do
autor: CI com lint/testes/build, pacote Electron com teste de fumaça do
AppImage, Gitleaks+A51, TruffleHog, Semgrep, CodeQL `security-extended`,
`npm audit`, Trivy, SBOM CycloneDX, `actions.lock`, zizmor, console silencioso
A39, dependency review, Scorecard, Socket, ZAP, uptime, Dependabot alerts +
security updates, secret scanning + push protection, branch protection sem
exigência de PR, private vulnerability reporting, `security.txt`, `.nojekyll`,
pre-commit com Gitleaks, fuzzing dos parsers (fast-check).

Itens não aplicáveis por natureza (sem servidor/banco/nuvem): autenticação de
usuário, RLS, headers de servidor próprio (compensados acima), container,
modelo de ML. Nenhuma exceção de item aplicável.

## 5. Teste adversário

Resumo em [docs/TESTE-ADVERSARIO.md](docs/TESTE-ADVERSARIO.md): vetores
tentados contra código do cartão, trilha de auditoria, importação CSV, estado
adulterado e interface — com o resultado de cada um.

## Canary token (A49) — plantado 12/12/2026

- **URL:** https://canarytokens.com/traffic/stuff/4r54bukefagfmmr6ojdl44xx0/submit.aspx — alerta para victorduarterabelo@gmail.com. Tipo URL (nunca credencial): se a URL for acessada, um alerta vai para o e-mail de monitoramento.
- **Nunca canary do tipo credencial:** tripularia o A1 (Gitleaks) e enfraqueceria a detecção de segredos reais.

## Auditoria 12/12 — passadas 3/4

- Carga sem corrida: nada é salvo antes de carregar; arquivo corrompido
  ganha cópia `.corrompido-<data>` e nunca é sobrescrito pela demo.
- Reset exige digitar APAGAR, baixa backup automático e preserva a
  trilha de auditoria (evento `dados-reiniciados`).
- Trilha: hash canônico v2 + âncora externa (arquivo separado assinado
  com HMAC de chave fora do estado no desktop; exportável na interface).
  Sem a âncora, quem edita o arquivo inteiro pode recomputar a cadeia —
  limite declarado na interface, não escondido.
- Cartão de 10 caracteres (50 bits), revogação por aluno (versão na
  derivação), trava após 5 falhas, presença por cartão só no dia de
  hoje e conferência por índice O(1). Cartões antigos de 6 caracteres
  precisam ser reimpressos.
- Desktop não usa localStorage; web guarda só envelope AES-GCM com
  chave não-extraível no IndexedDB.
- Estatísticas agrupadas por aluno, deduplicadas, com recência no
  risco de evasão; CSV sem injeção de fórmula; schema com integridade
  referencial e cadeia verificada na carga.
- Electron: remetente IPC validado, tamanho checado antes de ler,
  escrita atômica com fsync e temporário único 0600, instância única,
  navegação externa por URL parseada.

## Cobertura por catálogo de ameaças (A57–A64) — 13/12/2026

Fechamento da auditoria integral: cobertura declarada **por catálogo e por
superfície**, nunca absoluta. Catálogos: OWASP Top10 2025/ASVS 5/API 2023/
LLM+Agentic 2026/MCP, MITRE ATT&CK/ATLAS, CWE Top25 2025, NIST CSF2/SSDF/
AI RMF, CIS v8.1, CISA KEV, STRIDE/LINDDUN, SLSA v1.2, LGPD/ANPD.
Superfície deste repo: desktop, web.
Nível ASVS (A58): L1 aplicável (estático/sem login). Achado mapeia ASVS+OWASP+CWE.
Evidência automatizada presente: Gitleaks+TruffleHog `--results=verified,unknown` (action injeta `--fail`; repetir a flag quebra o CLI — provado em log 13/12); SBOM CycloneDX em CI; ZAP baseline agendado; fuzz em CI; uptime horário Pages (A28); console silencioso A39 em CI.
KEV∩inventário (A60): catálogo CISA KEV 2026.12.11 (11/12/2026) × alertas
Dependabot abertos = **0 matches** em 13/12/2026 (alertas abertos: 0).
SLSA (A61): sem release pública binária: N/A registrado (A61); SBOM em CI cobre o inventário. LLM/agente (A59): sem LLM/agente/MCP neste repo: linhas 14–17/36–37 N/A por superfície (A59).
Humano (A63): callback em número conhecido + dupla aprovação para mudança
sensível; voz/vídeo/rosto não autenticam. Resposta (A64): plano em
`INCIDENT-RESPONSE.md`; tabletop simulado registrado em 13/12/2026,
próximo trimestral até 2027-03-13; restore drill onde houver dados
persistentes (ver exceções/gatilhos neste documento, se houver).
Toda vulnerabilidade, ainda que improvável, entra na matriz ou é N/A por
superfície inexistente — probabilidade baixa nunca exclui ameaça.

| # | Ameaça (catálogo) | Aplicação | Prevenção/detecção/teste/evidência ou motivo do N/A |
|---|---|---|---|
| 1 | Broken Access Control/IDOR/BOLA | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 2 | Misconfiguration/headers/CSP | aplicável | controles da baseline + evidência em CI (ver acima) |
| 3 | Supply chain/pacote malicioso | aplicável | controles da baseline + evidência em CI (ver acima) |
| 4 | Injection | N/A | superfície inexistente neste repo (backend/ia/mcp) — nunca por improbabilidade |
| 5 | XSS | aplicável | controles da baseline + evidência em CI (ver acima) |
| 6 | SSRF | N/A | superfície inexistente neste repo (backend/mcp) — nunca por improbabilidade |
| 7 | Auth quebrada/credential stuffing | N/A | superfície inexistente neste repo (auth) — nunca por improbabilidade |
| 8 | Phishing/deepfake IA (humano) | aplicável | controles da baseline + evidência em CI (ver acima) |
| 9 | Segredo vazado | aplicável | controles da baseline + evidência em CI (ver acima) |
| 10 | Crypto fraca/JWT | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 11 | Desserialização/upload/path traversal | aplicável | controles da baseline + evidência em CI (ver acima) |
| 12 | XXE/zip-slip | aplicável | controles da baseline + evidência em CI (ver acima) |
| 13 | Rate limit/custo/DoS | N/A | superfície inexistente neste repo (backend/ia/mcp) — nunca por improbabilidade |
| 14 | Prompt injection | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 15 | Excessive agency/tool misuse MCP | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 16 | Tool poisoning/memória/RAG | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 17 | Vazamento prompt/PII em LLM | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 18 | Modelo ML malicioso/pickle | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 19 | CI/CD poisoning/PPE | aplicável | controles da baseline + evidência em CI (ver acima) |
| 20 | Conta bot/GitHub roubada | aplicável | controles da baseline + evidência em CI (ver acima) |
| 21 | KEV sem patch | aplicável | controles da baseline + evidência em CI (ver acima) |
| 22 | Container/K8s privilegiado | N/A | superfície inexistente neste repo (docker/k8s) — nunca por improbabilidade |
| 23 | Cloud IAM/rede exposta | N/A | superfície inexistente neste repo (cloud/k8s) — nunca por improbabilidade |
| 24 | IoT credencial/OTA/debug | N/A | superfície inexistente neste repo (iot) — nunca por improbabilidade |
| 25 | Mobile storage/pinning | N/A | superfície inexistente neste repo (mobile) — nunca por improbabilidade |
| 26 | Desktop auto-update/segredo binário | aplicável | controles da baseline + evidência em CI (ver acima) |
| 27 | Insider/offboarding | aplicável | controles da baseline + evidência em CI (ver acima) |
| 28 | Físico: tela/dispositivo | aplicável | controles da baseline + evidência em CI (ver acima) |
| 29 | Privacidade/LGPD/RIPD | N/A | superfície inexistente neste repo (auth/backend/dados) — nunca por improbabilidade |
| 30 | Webhook replay/pagamento | N/A | superfície inexistente neste repo (pagamento) — nunca por improbabilidade |
| 31 | Race/TOCTOU | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 32 | DNS takeover/email spoof | aplicável | controles da baseline + evidência em CI (ver acima) |
| 33 | Localhost/dev server exposto | aplicável | controles da baseline + evidência em CI (ver acima) |
| 34 | Extensão editor/navegador maliciosa | aplicável | controles da baseline + evidência em CI (ver acima) |
| 35 | Malware que chama LLM/agente atacante | aplicável | controles da baseline + evidência em CI (ver acima) |
| 36 | Data poisoning/backdoor | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 37 | Roubo de modelo/inferência | N/A | superfície inexistente neste repo (ia) — nunca por improbabilidade |
| 38 | Backup/ransomware/restore | N/A | superfície inexistente neste repo (backend/dados) — nunca por improbabilidade |
| 39 | Log forjado/ausente | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 40 | Licença/acessibilidade/performance | aplicável | controles da baseline + evidência em CI (ver acima) |
