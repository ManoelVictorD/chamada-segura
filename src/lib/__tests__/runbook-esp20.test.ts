// Gate ESP-20 (observabilidade/incidente, 2026-12-22): o runbook de
// operacao precisa existir com as secoes obrigatorias, a taxa de queima
// numerica do orcamento de erro e o link a partir de ESPECIALISTAS.md.
// Se uma secao sumir ou o limiar virar texto vago, o CI reprova.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = process.cwd();
const runbook = readFileSync(join(RAIZ, "docs", "RUNBOOK.md"), "utf8");
const especialistas = readFileSync(
  join(RAIZ, "docs", "ESPECIALISTAS.md"),
  "utf8",
);

const SECOES = [
  "## Sintomas e primeiros sinais",
  "## Onde olhar: logs, métricas e health",
  "## Diagnóstico passo a passo",
  "## Mitigação",
  "## Rollback",
  "## Alerta por taxa de queima do orçamento de erro",
  "## Escalação",
  "## Pós-incidente",
];

describe("runbook ESP-20", () => {
  it("tem todas as secoes obrigatorias", () => {
    for (const secao of SECOES) {
      expect(runbook, secao).toContain(secao);
    }
  });

  it("aponta o rollback e o SLO do projeto", () => {
    expect(runbook).toContain("docs/ROLLBACK.md");
    expect(runbook).toContain("docs/SLO.md");
  });

  it("define taxa de queima numerica em janela curta e longa", () => {
    expect(runbook).toContain("14,4x");
    expect(runbook).toContain("6x");
    expect(runbook).toContain("1 h");
    expect(runbook).toContain("5 min");
    expect(runbook).toContain("6 h");
    expect(runbook).toContain("30 min");
  });

  it("e alcancavel a partir de ESPECIALISTAS.md", () => {
    expect(especialistas).toContain("RUNBOOK.md");
  });

  it("nao usa travessao", () => {
    expect(runbook).not.toContain("\u2014");
  });
});
