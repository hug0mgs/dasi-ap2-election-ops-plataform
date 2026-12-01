import { Link } from "react-router-dom";
import {
  Card,
  EmptyState,
  ErrorState,
  LinkButton,
  Loading,
  useAsync,
} from "@eops/ui";
import { contingencySuppliesService } from "../services/contingencySuppliesService";
import {
  SeverityBadge,
  StatusBadge,
  UrgencyBadge,
} from "../components/ContingencyBadges";
import { MetricCard } from "../components/MetricCard";
import styles from "../styles/contingency-supplies.module.css";

function formatMinutes(value: number | null) {
  if (value === null) return "—";
  if (value < 60) return `${value} min`;
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

export function ContingencyDashboardPage() {
  const { data, error, loading, reload } = useAsync(
    () => contingencySuppliesService.dashboard(),
    [],
  );

  if (loading) return <Loading label="Carregando painel de contingência…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <EmptyState title="Sem dados" description="Nenhum painel disponível." />;

  const totalCalls =
    data.totals.open +
    data.totals.triaged +
    data.totals.dispatched +
    data.totals.swapped +
    data.totals.restored +
    data.totals.closed +
    data.totals.cancelled;

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>Operação eleitoral</p>
          <h1>Contingência e suprimentos</h1>
          <p className={styles.muted}>
            Chamados por seção, urnas de reserva, lacres, MR e estoque crítico.
          </p>
        </div>
        <div className={styles.actions}>
          <LinkButton to="/contingency-supplies/calls/new">Abrir chamado</LinkButton>
          <LinkButton to="/contingency-supplies/supplies" secondary>
            Suprimentos
          </LinkButton>
          <LinkButton to="/contingency-supplies/reserves" secondary>
            Reservas
          </LinkButton>
        </div>
      </header>

      <section className={styles.metrics}>
        <MetricCard
          label="Chamados ativos"
          value={
            data.totals.open +
            data.totals.triaged +
            data.totals.dispatched +
            data.totals.swapped +
            data.totals.restored
          }
          detail={`${totalCalls} no histórico`}
          tone="info"
        />
        <MetricCard
          label="SLA vencido"
          value={data.totals.overdueSla}
          detail="Chamados abertos fora do prazo"
          tone={data.totals.overdueSla > 0 ? "danger" : "success"}
        />
        <MetricCard
          label="Críticos abertos"
          value={data.totals.criticalOpen}
          detail="Severidade crítica em atendimento"
          tone={data.totals.criticalOpen > 0 ? "danger" : "success"}
        />
        <MetricCard
          label="Seções interrompidas"
          value={data.totals.interruptedSections}
          detail="Sem restabelecimento registrado"
          tone={data.totals.interruptedSections > 0 ? "warning" : "success"}
        />
        <MetricCard
          label="Urnas reserva livres"
          value={data.reservesAvailable}
          detail="Disponíveis e sem alocação ativa"
          tone="info"
        />
        <MetricCard
          label="MTTR médio"
          value={formatMinutes(data.averageMttrMinutes)}
          detail="Abertura até restabelecimento"
          tone="default"
        />
      </section>

      <div className={styles.twoColumns}>
        <Card className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h2>Fila operacional</h2>
              <p className={styles.muted}>Chamados mais recentes por abertura.</p>
            </div>
            <Link className={styles.textLink} to="/contingency-supplies/calls">
              Ver todos
            </Link>
          </div>
          {data.recentCalls.length === 0 ? (
            <EmptyState
              title="Nenhum chamado"
              description="Abra o primeiro chamado de contingência para iniciar a fila."
              action={<LinkButton to="/contingency-supplies/calls/new">Abrir chamado</LinkButton>}
            />
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Chamado</th>
                    <th>Seção</th>
                    <th>Severidade</th>
                    <th>Status</th>
                    <th>SLA</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentCalls.map((call) => (
                    <tr key={call.id}>
                      <td>
                        <Link className={styles.callLink} to={`/contingency-supplies/calls/${call.id}`}>
                          {call.code}
                        </Link>
                        <span className={styles.cellDetail}>
                          {call.electionName ?? "Pleito"} · {call.electoralZoneName ?? "Zona"}
                        </span>
                      </td>
                      <td>
                        {call.pollingSectionNumber
                          ? `Seção ${call.pollingSectionNumber}`
                          : "—"}
                        <span className={styles.cellDetail}>
                          {call.pollingPlaceName ?? "Local não informado"}
                        </span>
                      </td>
                      <td>
                        <SeverityBadge severity={call.severity} />
                      </td>
                      <td>
                        <StatusBadge status={call.status} />
                      </td>
                      <td>
                        <UrgencyBadge urgency={call.urgency} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className={styles.stack}>
          <Card className={styles.panel}>
            <h2>Distribuição por severidade</h2>
            <div className={styles.breakdown}>
              {data.bySeverity.map((item) => (
                <div className={styles.breakdownRow} key={item.key}>
                  <span>{item.label}</span>
                  <strong>{item.count}</strong>
                </div>
              ))}
            </div>
          </Card>
          <Card className={styles.panel}>
            <h2>Distribuição por falha</h2>
            <div className={styles.breakdown}>
              {data.byFailureType.map((item) => (
                <div className={styles.breakdownRow} key={item.key}>
                  <span>{item.label}</span>
                  <strong>{item.count}</strong>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <div className={styles.twoColumns}>
        <Card className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h2>Estoque crítico baixo</h2>
              <p className={styles.muted}>Saldos no mínimo configurado.</p>
            </div>
            <Link className={styles.textLink} to="/contingency-supplies/supplies">
              Gerenciar
            </Link>
          </div>
          {data.lowStock.length === 0 ? (
            <EmptyState
              title="Estoque saudável"
              description="Nenhum suprimento está no mínimo configurado."
            />
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Suprimento</th>
                    <th>Escopo</th>
                    <th>Saldo</th>
                    <th>Mínimo</th>
                  </tr>
                </thead>
                <tbody>
                  {data.lowStock.map((stock) => (
                    <tr key={stock.id}>
                      <td>{stock.supply?.name ?? stock.supplyId}</td>
                      <td>{stock.scopeKey}</td>
                      <td className={styles.dangerText}>{stock.quantity}</td>
                      <td>{stock.minimumQuantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className={styles.panel}>
          <h2>Chamados por zona</h2>
          {data.byZone.length === 0 ? (
            <EmptyState title="Sem chamados" description="Nenhuma zona possui chamados registrados." />
          ) : (
            <div className={styles.breakdown}>
              {data.byZone.map((item) => (
                <div className={styles.breakdownRow} key={item.key}>
                  <span>{item.label}</span>
                  <strong>{item.count}</strong>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <p className={styles.generatedAt}>
        Painel gerado em {new Date(data.generatedAt).toLocaleString("pt-BR")}.
      </p>
    </div>
  );
}
