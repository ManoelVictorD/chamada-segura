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
