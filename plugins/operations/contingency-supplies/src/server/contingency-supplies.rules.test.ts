import { describe, expect, it } from "vitest";
import {
  averageMttrMinutes,
  decisionMatchesFailure,
  normalizeSupplyKey,
  requiresReserveUrna,
  selectLowStock,
  validateActSigners,
  validateDispatchSelection,
  validateStockScope,
} from "./contingency-supplies.rules";

describe("contingency-supplies rules", () => {
  it("exige recurso operacional no despacho", () => {
    expect(
      validateDispatchSelection({
        decision: "REPAIR_IN_PLACE",
        assetId: null,
        supplies: [],
      }),
    ).toContain("urna reserva ou pelo menos um suprimento");
    expect(
      validateDispatchSelection({
        decision: "REPLACE_URNA",
        assetId: null,
        supplies: [{ quantity: 1 }],
      }),
    ).toContain("substituição exige uma urna");
    expect(
      validateDispatchSelection({
        decision: "RESUPPLY",
        assetId: "asset-1",
        supplies: [],
      }),
    ).toContain("reposição exige");
    expect(
      validateDispatchSelection({
        decision: "REPLACE_URNA",
        assetId: "asset-1",
        supplies: [],
      }),
    ).toBeNull();
  });

  it("rejeita quantidades inválidas no despacho", () => {
    expect(
      validateDispatchSelection({
        decision: "RESUPPLY",
        assetId: null,
        supplies: [{ quantity: 0 }],
      }),
    ).toContain("quantidade inteira positiva");
    expect(
      validateDispatchSelection({
        decision: "RESUPPLY",
        assetId: null,
        supplies: [{ quantity: 1.5 }],
      }),
    ).toContain("quantidade inteira positiva");
  });

  it("normaliza chave do catálogo", () => {
    expect(normalizeSupplyKey("  bobina 58mm  ")).toBe("BOBINA-58MM");
    expect(normalizeSupplyKey("cabo___rede")).toBe("CABO___REDE");
    expect(normalizeSupplyKey("--lacre--")).toBe("LACRE");
  });

  it("valida combinação de escopo de estoque", () => {
    expect(validateStockScope({})).toBeNull();
    expect(validateStockScope({ electoralZoneId: "zone-1" })).toBeNull();
    expect(
      validateStockScope({ electoralZoneId: "zone-1", pollingPlaceId: "place-1" }),
    ).toBeNull();
    expect(validateStockScope({ pollingPlaceId: "place-1" })).toContain(
      "zona eleitoral",
    );
    expect(validateStockScope({ electoralZoneId: " " })).toContain("inválida");
  });

  it("exige aceites identificados e sem duplicidade", () => {
    expect(validateActSigners([])).toContain("pelo menos um aceite");
    expect(
      validateActSigners([{ name: "Ana", role: "Supervisora" }]),
    ).toBeNull();
    expect(
      validateActSigners([
        { name: "Ana", role: "Supervisora" },
        { name: "ana", role: "supervisora" },
      ]),
    ).toContain("repetir");
    expect(validateActSigners([{ name: "A", role: "Supervisora" }])).toContain(
      "nome",
    );
    expect(validateActSigners([{ name: "Ana", role: "" }])).toContain("função");
  });

  it("seleciona estoque no mínimo ignorando mínimo zero", () => {
    expect(
      selectLowStock([
        { quantity: 2, minimumQuantity: 2 },
        { quantity: 10, minimumQuantity: 2 },
        { quantity: 0, minimumQuantity: 0 },
      ]),
    ).toEqual([{ quantity: 2, minimumQuantity: 2 }]);
  });

  it("calcula MTTR médio ignorando chamados sem restabelecimento", () => {
    expect(
      averageMttrMinutes([
        {
          reportedAt: new Date("2026-11-30T12:00:00.000Z"),
          restoredAt: new Date("2026-11-30T12:30:00.000Z"),
        },
        {
          reportedAt: new Date("2026-11-30T12:00:00.000Z"),
          restoredAt: new Date("2026-11-30T13:00:00.000Z"),
        },
        {
          reportedAt: new Date("2026-11-30T12:00:00.000Z"),
          restoredAt: null,
        },
      ]),
    ).toBe(45);
    expect(averageMttrMinutes([])).toBeNull();
  });

  it("relaciona decisão e tipo de falha", () => {
    expect(requiresReserveUrna("REPLACE_URNA")).toBe(true);
    expect(requiresReserveUrna("RESUPPLY")).toBe(false);
    expect(decisionMatchesFailure("RESUPPLY", "SUPPLY")).toBe(true);
    expect(decisionMatchesFailure("RESUPPLY", "SEAL")).toBe(true);
    expect(decisionMatchesFailure("RESUPPLY", "POWER")).toBe(false);
    expect(decisionMatchesFailure("REPAIR_IN_PLACE", "POWER")).toBe(true);
  });
});
