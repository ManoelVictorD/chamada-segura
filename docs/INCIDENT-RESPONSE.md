# Plano de Resposta a Incidente — Chamada Segura (baseline A26)

1. **Quem age:** o mantenedor (Manoel Victor Duarte). Canal de reporte:
   private vulnerability reporting do GitHub (ver SECURITY.md).
2. **Conter:** se o segredo do cartão vazar, gerar novo estado/segredo na
   escola afetada e reimprimir os cartões (códigos antigos param de conferir).
   Se uma dependência for comprometida, fixar versão segura e republicar.
3. **Prazo:** falha crítica — primeira resposta em 72 h, correção meta em
   7 dias; segredo vazado no repositório — rotação imediata.
4. **Comunicar:** nota no CHANGELOG e release no GitHub; se houver dado
   pessoal envolvido, a escola controladora avalia a comunicação à ANPD
   (LGPD art. 48) — o app não coleta dado de ninguém, então incidente de
   dado só pode ocorrer na máquina da escola.
5. **Registrar:** post-mortem curto no repositório (o que aconteceu, causa,
   correção, prevenção que entrou na baseline/CI).

## Comando de incidente (ESP-10, 2026-12-25)

Aqui o dado em risco é frequência de aluno: lista de chamada,
cartão com código verificável offline, relatório de evasão e a
trilha de auditoria encadeada por hash, tudo guardado localmente
no aplicativo Electron da escola. Incidente é qualquer fato que
ponha em dúvida quem estava presente, exponha nome de aluno ou
quebre a cadeia de hash que prova a trilha.

Sinais que abrem o comando: relato da escola pelo canal do
`SECURITY.md`, falha de verificação do código do cartão em uso
real, divergência entre relatório exportado e chamada registrada,
ou alerta de dependência vulnerável no Electron. O limiar é
baixo de propósito: um único registro de frequência adulterado ou
um nome exposto fora do aparelho já declara incidente, porque a
escola é a controladora e precisa responder às famílias.

Papéis nomeados, exercidos em sequência por Manoel Victor Duarte:

- Comandante: decide suspender a versão afetada, orienta a escola
  a voltar ao papel enquanto durar a dúvida e define o que será
  comunicado às famílias, sem expor aluno nenhum na nota pública.
- Operações: reproduz o defeito com dado fictício, corrige em
  `electron/` ou `src/lib`, roda a suíte e publica versão nova nas
  Releases, único canal de atualização do aplicativo empacotado.
- Comunicação: avisa a escola pelo mesmo canal do relato, com o
  que aconteceu, o que fazer com os registros do período e como
  conferir a correção; a nota pública nunca traz nome de aluno.

Contenção concreta: a abertura externa já é restrita ao caminho
exato do repositório no GitHub, então link estranho não sai do
aplicativo. Se a versão nova piorar, a reversão é reinstalar a
release anterior, pois o dado local não muda de formato sem
migração registrada. Registro duvidoso não é apagado: fica
marcado na trilha para a escola decidir, preservando a prova.

O documento vivo é a nota datada do incidente no repositório,
sem dado pessoal, com abertura, fato confirmado, decisão, próxima
ação e hora da próxima atualização. Encerra com correção
publicada, cadeia de hash conferida e escola avisada.
