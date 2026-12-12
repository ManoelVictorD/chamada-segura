# Teste Adversário — Chamada Segura (baseline A21)

Vetores tentados contra a versão 1.0.0 antes da publicação, com o resultado
de cada um. Os vetores automatizáveis viraram testes permanentes
(`src/lib/__tests__/`).

| # | Vetor | Resultado |
|---|---|---|
| 1 | Forjar código de cartão de outro aluno sem o segredo | Bloqueado: código deriva do segredo local; fuzz prova que código de uma matrícula nunca confere para outra |
| 2 | Usar cartão de outra escola (segredo diferente) | Bloqueado: código não confere |
| 3 | Reutilizar foto do código do dia de ontem | Bloqueado: código rotativo por data |
| 4 | Alterar um evento da trilha de auditoria | Detectado: verificação aponta o elo rompido |
| 5 | Apagar ou reordenar eventos da auditoria | Detectado: sequência e encadeamento quebram |
| 6 | Editar o arquivo de estado à mão (hash inválido) | Recusado na leitura pelo schema Zod |
| 7 | CSV com script no nome (`<script>…`), duplicidade, linha quebrada | Recusado linha a linha com motivo; importação não quebra |
| 8 | Nome/matrícula com caracteres de injeção no formulário | Recusado pelos schemas; React escapa a renderização |
| 9 | Registrar a mesma chamada 30 vezes (duplicidade) | Idempotente: 1 registro, última correção vale, tudo auditado |
| 10 | Entrada aleatória nos parsers (fuzz fast-check) | Nenhum crash; percentual sempre em 0–100 |
| 11 | Embutir a demo em iframe de outro site | Frame-buster quebra para fora; CSP restritiva |
| 12 | Renderer tentar ler arquivo arbitrário (desktop) | Sem acesso: sandbox + preload mínimo + IPC validado; caminho do estado é fixo no main |
| 13 | Exfiltrar dado pela rede | Impossível por desenho: `connect-src 'none'`; CI falha com requisição externa |
| 14 | Timing attack na conferência do código | Comparação em tempo constante (`igualSeguro`) |

Risco residual registrado: acesso físico à máquina desbloqueada da secretaria
e foto do cartão permanente de um aluno — mitigações operacionais no
THREAT-MODEL.md §2/§3.
