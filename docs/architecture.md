# Arquitetura — Chamada Segura

## Visão geral

Um único núcleo puro em TypeScript (`src/lib/`) roda em três lugares: a
demonstração web (GitHub Pages), o renderer do Electron e os testes. Não há
back-end: o estado é um objeto `Estado` versionado, validado por schema Zod
em toda fronteira (formulário, CSV, `localStorage`, IPC, disco).

```
┌─────────────────────────────┐      ┌──────────────────────────────┐
│ Renderer (React)            │ IPC  │ Main (Electron)              │
│ folha de chamada, cartões,  │◄────►│ janela sandbox, CSP header,  │
│ relatório, auditoria,       │ 3 fn │ estado JSON atômico 0600,    │
│ cadastro                    │      │ validação Zod                │
└──────────────┬──────────────┘      └──────────────────────────────┘
               │ importa
┌──────────────▼──────────────┐
│ src/lib (puro, testado)     │
│ sha256 · cartao · auditoria │
│ frequencia · validate · demo│
└─────────────────────────────┘
```

## Decisões

- **Idempotência da chamada**: um registro por (aluno, dia); registrar de novo
  é correção auditada, nunca duplicata.
- **Auditoria encadeada**: cada evento carrega `hashAnterior`; a verificação
  recalcula a cadeia inteira e aponta o primeiro elo rompido.
- **Código do cartão**: `SHA-256(domínio ‖ segredo ‖ matrícula)` → 6 caracteres
  base32 Crockford + dígito verificador. Separação de domínio entre cartão,
  código do dia e barras.
- **Frequência**: atraso conta presença; justificado não. Alerta de evasão com
  3+ faltas consecutivas; mínimo legal de 75% (LDB art. 24, VI) só com pelo
  menos 4 dias letivos, para não alarmar no primeiro dia.
- **Persistência**: desktop em arquivo JSON atômico na pasta do usuário; demo
  em `localStorage`. Migração futura por `versao` do estado.
- **Zero rede**: CSP `connect-src 'none'`; o console-check do CI falha com
  qualquer requisição externa ou mensagem no console (A39).
