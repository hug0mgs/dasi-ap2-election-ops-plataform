import { useState } from "react";
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Field,
  LinkButton,
  Loading,
  Select,
  useAsync,
} from "@eops/ui";
import { contingencySuppliesService } from "../services/contingencySuppliesService";
import styles from "../styles/contingency-supplies.module.css";

export function ContingencyReservesPage() {
  const [electionId, setElectionId] = useState("");
  const [electoralZoneId, setElectoralZoneId] = useState("");
  const references = useAsync(
    () => contingencySuppliesService.references(),
    [],
  );
  const reserves = useAsync(
    () =>
      contingencySuppliesService.reserves({
        electionId: electionId || undefined,
        electoralZoneId: electoralZoneId || undefined,
      }),
    [electionId, electoralZoneId],
  );

  if (references.loading || reserves.loading) {
    return <Loading label="Carregando urnas de reserva…" />;
  }
  if (references.error) {
    return <ErrorState error={references.error} onRetry={references.reload} />;
  }
  if (reserves.error) {
    return <ErrorState error={reserves.error} onRetry={reserves.reload} />;
  }

  const zones = (references.data?.zones ?? []).filter(
    (zone) => !electionId || zone.electionId === electionId,
  );

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>Pool operacional</p>
          <h1>Urnas de reserva</h1>
          <p className={styles.muted}>
            Ativos do tipo urna disponíveis, em condição operacional e sem alocação ativa.
          </p>
        </div>
        <div className={styles.actions}>
          <LinkButton to="/contingency-supplies/calls/new">Abrir chamado</LinkButton>
          <LinkButton to="/contingency-supplies" secondary>
            Painel
          </LinkButton>
        </div>
      </header>

      <Card className={styles.panel}>
        <div className={styles.filters}>
          <Field label="Pleito">
            <Select
              value={electionId}
              onChange={(event) => {
                setElectionId(event.target.value);
                setElectoralZoneId("");
              }}
            >
              <option value="">Todos</option>
              {(references.data?.elections ?? []).map((election) => (
                <option key={election.id} value={election.id}>
                  {election.name} ({election.year})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Zona">
            <Select
              value={electoralZoneId}
              onChange={(event) => setElectoralZoneId(event.target.value)}
            >
              <option value="">Todas</option>
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.number} — {zone.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Card>

      <Card className={styles.panel}>
        {reserves.data && reserves.data.length === 0 ? (
          <EmptyState
            title="Nenhuma urna reserva disponível"
            description="Confira o inventário: o pool exige tipo urna, status disponível e condição boa ou atenção."
            action={<LinkButton to="/inventory" secondary>Ir ao inventário</LinkButton>}
          />
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Patrimônio</th>
                  <th>Urna</th>
                  <th>Condição</th>
                  <th>Zona</th>
                  <th>Local</th>
                  <th>Situação</th>
                </tr>
              </thead>
              <tbody>
                {(reserves.data ?? []).map((asset) => (
                  <tr key={asset.id}>
                    <td>
                      <strong>{asset.assetTag}</strong>
                      <span className={styles.cellDetail}>
                        {asset.serialNumber ?? "Sem série"}
                      </span>
                    </td>
                    <td>{asset.name}</td>
                    <td>
                      <Badge
                        tone={
                          asset.condition === "GOOD"
                            ? "success"
                            : asset.condition === "ATTENTION"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {asset.condition}
                      </Badge>
                    </td>
                    <td>{asset.electoralZone?.name ?? "Sem zona"}</td>
                    <td>{asset.pollingPlace?.name ?? "Pool da zona"}</td>
                    <td>
                      {asset.allocatedCallId ? (
                        <Badge tone="warning">
                          Alocada em {asset.allocatedCallCode ?? asset.allocatedCallId}
                        </Badge>
                      ) : (
                        <Badge tone="success">Livre</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
