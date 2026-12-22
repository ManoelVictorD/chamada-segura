# Produto - Chamada Segura

Chamada escolar sem biometria (lista e cartão com código verificável offline), relatório de frequência com alerta de evasão e trilha de auditoria LGPD encadeada por hash, 100% local, grátis, em pt-BR.

## Persona
Quem sente a dor que este projeto resolve, no contexto de uso real
descrito no README. Sem persona inventada além do uso documentado.

## Métrica de sucesso
A tarefa principal conclui sem erro e sem vazamento: suíte verde,
console limpo, demonstração abrindo e fluxo principal executável de
ponta a ponta por um usuário novo seguindo o "Como usar".

## Critérios de aceite
- Fluxo principal funciona como documentado, com estados de erro claros.
- Nenhum dado sai do dispositivo/serviço sem necessidade declarada
  (ver PRIVACY.md quando aplicável).
- Acessível por teclado, com foco visível e movimento reduzido.
- Regressão coberta por teste automatizado no CI.

## Árvore de oportunidade e solução (OST)

Método de Teresa Torres (Product Talk), baseline A131, registrado em
2026-12-22 na passada ESP-01. Este documento ainda não nomeava North
Star; ela fica registrada aqui a partir da métrica de sucesso já
declarada e da dor do README, como definição registrada e sem
telemetria: dias letivos com chamada registrada e relatório de
frequência lido pela escola, sem biometria e sem dado de aluno fora
da máquina da escola. Resultado buscado: a escola registra presença
todo dia depois da suspensão da biometria no Paraná, enxerga risco
de evasão cedo e prova cada correção na trilha de auditoria.

Oportunidades do cliente, derivadas da dor documentada:

1. Com a biometria suspensa por ser dado sensível de criança e
   adolescente sem base legal suficiente, a chamada diária ficou sem
   instrumento.
2. Voltar ao papel solto perde o alerta de evasão: 3 ou mais faltas
   seguidas e frequência abaixo dos 75% mínimos da LDB aparecem
   tarde demais para a busca ativa.
3. Entregar a frequência para uma nuvem qualquer repete o problema
   de proteção de dados que suspendeu a biometria.

Soluções comparadas para a oportunidade principal (a primeira):

| Solução | Como atacaria | Decisão e motivo |
|---|---|---|
| Folha digital com carimbos P, F, A e J, cartão do aluno com código verificável offline e trilha encadeada por hash (adotada) | Presença com um toque ou pelo cartão sem biometria, relatório com alerta de evasão e auditoria LGPD local | Adotada: resolve a chamada diária sem dado sensível, 100% local e com prova de cada correção |
| Voltar à lista de papel com planilha no fim do mês | Chamada manual e consolidação mensal pela secretaria | Descartada: o alerta de evasão chega depois do mês, correção não deixa trilha e o papel se perde |
| Plataforma em nuvem com reconhecimento facial ou biometria | Presença automática por câmera ou digital, com painel hospedado | Descartada: é exatamente a coleta suspensa pela ANPD, com dado sensível de menor fora da escola |

Teste de suposição antes da próxima evolução: a suposição mais
arriscada é que o cartão com código verificável é aceito na portaria
sem virar fila nem ser confundido com biometria disfarçada. Antes de
ampliar relatórios, testar com a escola de demonstração e cartões de
exemplo em sessões acompanhadas. Limiar declarado como hipótese,
antes do teste: pelo menos 8 de 10 participantes registram a
presença pelo cartão e explicam por que foto do cartão não revela
dado de ninguém. Abaixo disso, corrige-se a explicação do cartão
antes de adicionar funcionalidade nova.

## Classificação de Kano das funcionalidades

Método de Kano e outros (1984), baseline A158. Origem desta
classificação: hipótese registrada com evidência do README e do
código, sem amostra de usuários; nenhum coeficiente de satisfação ou
de insatisfação é afirmado, e coeficientes só entram quando houver
amostra com o par de perguntas funcional e disfuncional. Regra de
decisão: funcionalidade obrigatória incompleta reprova o lançamento;
indiferente e reversa não entram sem justificativa registrada neste
documento.

| Funcionalidade | Classe | Justificativa |
|---|---|---|
| Chamada sem biometria, com minimização de nome, matrícula interna e turma | Obrigatória | Coletar dado sensível de menor é a prática suspensa; sem minimização não há produto |
| Folha de chamada com presença, falta, atraso e justificado, correção auditada e histórico por dia letivo | Obrigatória | É a tarefa diária que a suspensão deixou sem instrumento |
| Trilha de auditoria append-only com hash encadeado que aponta o elo quebrado | Obrigatória | Correção sem prova não sustenta frequência oficial nem a LGPD |
| Relatório com percentual por aluno e turma, mapa de calor e exportação CSV | Desempenho | Quanto mais legível o relatório, mais cedo a escola age |
| Alerta de risco de evasão e de frequência abaixo dos 75% da LDB | Desempenho | Busca ativa cedo é o ganho sobre o papel; alerta tardio vale pouco |
| Cartão do aluno com código verificável offline e código do dia rotativo | Atrativa | Presença rápida na portaria sem câmera, sem digital e sem rede |
| Exportação dos dados do titular e expurgo por retenção | Atrativa | Direitos da LGPD viram botão, não processo manual |
| Reconhecimento facial ou biometria para marcar presença | Reversa | Recria a coleta suspensa pela ANPD; fora, sem justificativa que supere esse custo |
| Rede social da turma dentro do aplicativo | Indiferente | Não registra presença nem protege dado; fora até haver evidência de demanda |
