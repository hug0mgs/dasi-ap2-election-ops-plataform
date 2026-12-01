import { describe, expect, it } from "vitest";
import {
  CONTINGENCY_SLA_MINUTES,
  availableContingencyActions,
  canPerformContingencyAction,
  canTransitionContingency,
  contingencyCode,
  contingencyMttrMinutes,
  contingencySlaDeadline,
  deriveContingencyUrgency,
  isCriticalStockLow,
  isOpenContingencyStatus,
  isTerminalContingencyStatus,
  summarizeSupplyMovements,
  supplyBalanceAfter,
  supplyScopeKey,
  validateSealNumbers,
  validateSwapAssets,
} from "./contingency";

describe("contingency contract", () => {
  it("define o SLA por severidade e calcula o prazo a partir da abertura", () => {
    const reportedAt = new Date("2026-11-30T12:00:00.000Z");
    expect(CONTINGENCY_SLA_MINUTES).toEqual({
      CRITICAL: 30,
      HIGH: 60,
      MEDIUM: 120,
      LOW: 240,
    });
    expect(contingencySlaDeadline(reportedAt, "CRITICAL").toISOString()).toBe(
      "2026-11-30T12:30:00.000Z",
    );
    expect(contingencySlaDeadline(reportedAt, "LOW").toISOString()).toBe(
      "2026-11-30T16:00:00.000Z",
    );
  });

  it("gera código sequencial com quatro dígitos", () => {
    expect(contingencyCode(2026, 1)).toBe("CT-2026-0001");
    expect(contingencyCode(2026, 12345)).toBe("CT-2026-12345");
  });

  it("respeita a tabela de transições e identifica status terminais", () => {
    expect(canTransitionContingency("OPEN", "TRIAGED")).toBe(true);
    expect(canTransitionContingency("TRIAGED", "DISPATCHED")).toBe(true);
    expect(canTransitionContingency("DISPATCHED", "SWAPPED")).toBe(true);
    expect(canTransitionContingency("DISPATCHED", "RESTORED")).toBe(true);
    expect(canTransitionContingency("SWAPPED", "RESTORED")).toBe(true);
    expect(canTransitionContingency("RESTORED", "CLOSED")).toBe(true);
    expect(canTransitionContingency("OPEN", "CLOSED")).toBe(false);
    expect(canTransitionContingency("CLOSED", "OPEN")).toBe(false);
    expect(isTerminalContingencyStatus("CLOSED")).toBe(true);
    expect(isTerminalContingencyStatus("CANCELLED")).toBe(true);
    expect(isTerminalContingencyStatus("RESTORED")).toBe(false);
    expect(isOpenContingencyStatus("RESTORED")).toBe(true);
    expect(isOpenContingencyStatus("CANCELLED")).toBe(false);
  });

  it("deriva urgência sem mascarar deadline ausente ou inválido", () => {
    const now = new Date("2026-11-30T12:00:00.000Z");
    expect(
      deriveContingencyUrgency({
        status: "OPEN",
        slaDeadline: "2026-11-30T13:00:00.000Z",
        now,
      }),
    ).toBe("ON_TRACK");
    expect(
      deriveContingencyUrgency({
        status: "OPEN",
        slaDeadline: "2026-11-30T12:20:00.000Z",
        now,
      }),
    ).toBe("DUE_SOON");
    expect(
      deriveContingencyUrgency({
        status: "OPEN",
        slaDeadline: "2026-11-30T11:59:00.000Z",
        now,
      }),
    ).toBe("OVERDUE");
    expect(
      deriveContingencyUrgency({
        status: "CLOSED",
        slaDeadline: "2026-11-30T11:59:00.000Z",
        now,
      }),
    ).toBe("COMPLETED");
    expect(
      deriveContingencyUrgency({
        status: "OPEN",
        slaDeadline: null,
        now,
      }),
    ).toBe("ON_TRACK");
    expect(
      deriveContingencyUrgency({
        status: "OPEN",
        slaDeadline: "data-invalida",
        now,
      }),
    ).toBe("ON_TRACK");
  });

  it("calcula MTTR apenas com restabelecimento válido", () => {
    expect(
      contingencyMttrMinutes({
        reportedAt: "2026-11-30T12:00:00.000Z",
        restoredAt: "2026-11-30T12:45:00.000Z",
      }),
    ).toBe(45);
    expect(
      contingencyMttrMinutes({
        reportedAt: "2026-11-30T12:00:00.000Z",
        restoredAt: null,
      }),
    ).toBeNull();
    expect(
      contingencyMttrMinutes({
        reportedAt: "2026-11-30T12:00:00.000Z",
        restoredAt: "2026-11-30T11:50:00.000Z",
      }),
    ).toBe(0);
  });

  it("deriva chave canônica de escopo de estoque", () => {
    expect(supplyScopeKey({})).toBe("GLOBAL");
    expect(supplyScopeKey({ electoralZoneId: "zone-1" })).toBe("ZONE:zone-1");
    expect(
      supplyScopeKey({ electoralZoneId: "zone-1", pollingPlaceId: "place-1" }),
    ).toBe("PLACE:place-1");
  });

  it("calcula saldo de entrada, saída e ajuste absoluto", () => {
    expect(
      supplyBalanceAfter({ kind: "IN", quantity: 10, currentQuantity: 5 }),
    ).toBe(15);
    expect(
      supplyBalanceAfter({ kind: "OUT", quantity: 3, currentQuantity: 5 }),
    ).toBe(2);
    expect(
      supplyBalanceAfter({ kind: "ADJUSTMENT", quantity: 8, currentQuantity: 5 }),
    ).toBe(8);
    expect(() =>
      supplyBalanceAfter({ kind: "OUT", quantity: -1, currentQuantity: 5 }),
    ).toThrow(RangeError);
  });

  it("expõe ações conforme status e permissões", () => {
    expect(
      availableContingencyActions({
        status: "OPEN",
        permissions: [
          "contingency.create",
          "contingency.triage",
          "contingency.close",
        ],
      }),
    ).toEqual(["edit", "triage", "cancel"]);
    expect(
      canPerformContingencyAction("close", "RESTORED", ["contingency.close"]),
    ).toBe(true);
    expect(
      canPerformContingencyAction("close", "DISPATCHED", ["contingency.close"]),
    ).toBe(false);
    expect(
      canPerformContingencyAction("dispatch", "TRIAGED", ["contingency.read"]),
    ).toBe(false);
  });

  it("sinaliza estoque no mínimo somente quando há mínimo configurado", () => {
    expect(isCriticalStockLow({ quantity: 2, minimumQuantity: 2 })).toBe(true);
    expect(isCriticalStockLow({ quantity: 3, minimumQuantity: 2 })).toBe(false);
    expect(isCriticalStockLow({ quantity: 0, minimumQuantity: 0 })).toBe(false);
  });

  it("valida urnas e lacres da troca", () => {
    expect(
      validateSwapAssets({ fromAssetId: "a", toAssetId: "b" }),
    ).toBeNull();
    expect(
      validateSwapAssets({ fromAssetId: "a", toAssetId: "a" }),
    ).toContain("diferentes");
    expect(
      validateSwapAssets({ fromAssetId: " ", toAssetId: "b" }),
    ).toContain("Informe");
    expect(
      validateSealNumbers({ brokenSealNumber: "L-1", newSealNumber: "L-2" }),
    ).toBeNull();
    expect(
      validateSealNumbers({ brokenSealNumber: "L-1", newSealNumber: "L-1" }),
    ).toContain("diferente");
  });

  it("resume movimentos sem inferir saldo", () => {
    expect(
      summarizeSupplyMovements([
        { kind: "IN", quantity: 10 },
        { kind: "OUT", quantity: 4 },
        { kind: "ADJUSTMENT", quantity: 7 },
      ]),
    ).toEqual({ inbound: 10, outbound: 4, adjustments: 1 });
  });
});
