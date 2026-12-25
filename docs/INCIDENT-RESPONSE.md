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

Referência: Google SRE Workbook, capítulo de gestão de incidentes.
Vale para o incidente típico deste produto: segredo do cartão de chamada vazado, estado local de uma escola corrompido, dependência do Electron comprometida ou atualização desktop adulterada.

| Papel | Quem assume | Responsabilidade neste produto |
|---|---|---|
| Comandante do incidente | Manoel Victor Duarte, mantenedor | Abre o incidente, classifica a gravidade, decide conter, corrigir ou tirar do ar e declara o encerramento |
| Operações | Manoel Victor Duarte, em turno separado do comando | Executa a contenção e a correção, roda os testes e confere o resultado ao vivo |
| Comunicação | Manoel Victor Duarte, em turno separado da operação | Avisa quem usa pelo canal do SECURITY.md e pelo registro público do repositório, dizendo o que houve, o que já foi feito e o que a pessoa deve fazer |

Como é uma pessoa só, os três papéis nunca são exercidos ao mesmo
tempo: primeiro o comando decide e registra, depois a operação
executa, depois a comunicação avisa. Se outra pessoa entrar no
projeto, cada papel passa a ter nome próprio nesta tabela antes de
qualquer incidente.

Documento vivo do estado: enquanto o incidente estiver aberto, o
comandante mantém uma única nota datada no repositório, com hora de
abertura, fato confirmado na fonte, gravidade, decisão tomada,
próxima ação e hora da próxima atualização. Alerta de ferramenta não
abre incidente sozinho: o fato é confirmado na fonte antes de
qualquer comunicação. O encerramento exige correção publicada,
conferência ao vivo e registro de causa e prevenção nova, se houver.
