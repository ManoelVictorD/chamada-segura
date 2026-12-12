# Changelog — Chamada Segura

## 1.0.0 — 2026-12-12

Primeira versão pública.

- Folha de chamada digital (presente/falta/atraso/justificado) com correção
  auditada e registro idempotente por aluno/dia.
- Cartão do aluno imprimível com código verificável offline
  (`CS-XXXXXX-C`, derivado com segredo local) e código do dia rotativo —
  frequência sem biometria, como exigiu a ANPD (Despacho 2/2026, Paraná).
- Relatório de frequência com mapa de calor, exportação CSV, alerta de risco
  de evasão (3+ faltas seguidas) e de frequência abaixo dos 75% da LDB.
- Trilha de auditoria LGPD append-only encadeada por SHA-256, com verificação
  de integridade na tela.
- Cadastro de turmas e alunos, importação CSV validada linha a linha,
  exportação dos dados do titular (LGPD art. 18) e expurgo por retenção.
- Aplicativo desktop Electron (AppImage + .deb) com estado local atômico e
  demonstração web com dados fictícios no GitHub Pages.
- Baseline de segurança completa no CI (Gitleaks+A51, TruffleHog, Semgrep,
  CodeQL, Trivy, Socket, ZAP, Scorecard, console silencioso A39).
