import type { PrismaClient } from "@prisma/client";

export const LEGACY_DEMO_NAME = "Eleições Gerais 2026 — Região Demonstração";
export const PAYSANDU_DEMO_NAME = "Eleição para Presidência do Paysandu Sport Club";
export const PAYSANDU_DEMO_DESCRIPTION =
  "Simulação acadêmica de eleição interna em Belém (PA), com locais de votação fictícios e sem vínculo oficial com o clube.";

const areas = [
  { number: 76, name: "Nazaré", latitude: -1.4515, longitude: -48.4868 },
  { number: 77, name: "Guamá", latitude: -1.4705, longitude: -48.4628 },
  { number: 91, name: "Cidade Velha", latitude: -1.4585, longitude: -48.5035 },
  { number: 104, name: "Marco", latitude: -1.4325, longitude: -48.4630 },
] as const;

export async function configurePaysanduDemo(prisma: PrismaClient) {
  return prisma.$transaction(async (tx) => {
    const elections = await tx.election.findMany({
      where: { year: 2026, name: { in: [LEGACY_DEMO_NAME, PAYSANDU_DEMO_NAME] } },
      include: { zones: { include: { pollingPlaces: { orderBy: { name: "asc" } } } } },
    });
    const [election] = elections;
    if (!election || elections.length !== 1) {
      throw new Error("Esperado um único pleito de demonstração de 2026.");
    }

    for (const area of areas) {
      const zone = election.zones.find((entry) => entry.number === area.number);
      if (!zone || zone.pollingPlaces.length !== 8) {
        throw new Error(`A estrutura demonstrativa da zona ${area.number} difere da esperada.`);
      }

      await tx.electoralZone.update({
        where: { id: zone.id },
        data: { name: `Zona ${area.name}`, municipality: "Belém" },
      });
      for (const [index, place] of zone.pollingPlaces.entries()) {
        await tx.pollingPlace.update({
          where: { id: place.id },
          data: {
            city: "Belém",
            district: area.name,
            address: `Ponto simulado ${index + 1} · ${area.name}, Belém/PA`,
            latitude: area.latitude + (Math.floor(index / 4) - 0.5) * 0.003,
            longitude: area.longitude + ((index % 4) - 1.5) * 0.002,
          },
        });
      }
    }

    await tx.election.update({
      where: { id: election.id },
      data: { name: PAYSANDU_DEMO_NAME, description: PAYSANDU_DEMO_DESCRIPTION },
    });
    return election.id;
  }, { timeout: 60_000 });
}
