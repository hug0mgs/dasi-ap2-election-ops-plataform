import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LinkButton,
  Loading,
  Pagination,
  Select,
  useAsync,
} from "@eops/ui";
import {
  CONTINGENCY_FAILURE_TYPES,
  CONTINGENCY_SEVERITIES,
  CONTINGENCY_STATUSES,
  CONTINGENCY_STATUS_LABELS,
  CONTINGENCY_SEVERITY_LABELS,
  CONTINGENCY_FAILURE_TYPE_LABELS,
  type ContingencyFailureType,
  type ContingencySeverity,
  type ContingencyStatus,
} from "@eops/shared/contingency";
import { contingencySuppliesService } from "../services/contingencySuppliesService";
import {
  FailureTypeBadge,
  SeverityBadge,
  StatusBadge,
  UrgencyBadge,
} from "../components/ContingencyBadges";
import styles from "../styles/contingency-supplies.module.css";

export function ContingencyCallListPage() {
  const [page, setPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ContingencyStatus | "">("");
  const [severity, setSeverity] = useState<ContingencySeverity | "">("");
  const [failureType, setFailureType] = useState<ContingencyFailureType | "">("");
  const [overdue, setOverdue] = useState(false);

  const { data, error, loading, reload } = useAsync(
    () =>
      contingencySuppliesService.listCalls({
        page,
        pageSize: 20,
        search: search || undefined,
        status: status || undefined,
        severity: severity || undefined,
        failureType: failureType || undefined,
        overdue: overdue || undefined,
      }),
    [page, search, status, severity, failureType, overdue],
  );

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  };

  const clearFilters = () => {
    setSearchDraft("");
    setSearch("");
    setStatus("");
    setSeverity("");
    setFailureType("");
    setOverdue(false);
    setPage(1);
  };

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>Contingência</p>
          <h1>Chamados por seção</h1>
          <p className={styles.muted}>
            Acompanhe triagem, despacho, troca de urna e restabelecimento.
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
        <form className={styles.filters} onSubmit={applyFilters}>
          <Field label="Busca">
            <Input
              placeholder="Código ou descrição"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
            />
          </Field>
          <Field label="Status">
            <Select
              value={status}
              onChange={(event) => {
                setPage(1);
                setStatus(event.target.value as ContingencyStatus | "");
              }}
            >
              <option value="">Todos</option>
              {CONTINGENCY_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {CONTINGENCY_STATUS_LABELS[item]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Severidade">
            <Select
              value={severity}
              onChange={(event) => {
                setPage(1);
                setSeverity(event.target.value as ContingencySeverity | "");
              }}
            >
              <option value="">Todas</option>
              {CONTINGENCY_SEVERITIES.map((item) => (
                <option key={item} value={item}>
                  {CONTINGENCY_SEVERITY_LABELS[item]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Falha">
            <Select
              value={failureType}
              onChange={(event) => {
                setPage(1);
                setFailureType(event.target.value as ContingencyFailureType | "");
              }}
            >
              <option value="">Todas</option>
              {CONTINGENCY_FAILURE_TYPES.map((item) => (
                <option key={item} value={item}>
                  {CONTINGENCY_FAILURE_TYPE_LABELS[item]}
                </option>
              ))}
            </Select>
          </Field>
          <label className={styles.checkboxField}>
            <input
              type="checkbox"
              checked={overdue}
              onChange={(event) => {
                setPage(1);
                setOverdue(event.target.checked);
              }}
            />
            Somente SLA vencido
          </label>
          <div className={styles.filterActions}>
            <Button type="submit">Filtrar</Button>
            <Button type="button" secondary onClick={clearFilters}>
              Limpar
            </Button>
          </div>
        </form>
      </Card>

      {loading && <Loading label="Carregando chamados…" />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && !loading && !error && (
        <Card className={styles.panel}>
          {data.items.length === 0 ? (
            <EmptyState
              title="Nenhum chamado encontrado"
              description="Ajuste os filtros ou abra um novo chamado de contingência."
              action={<LinkButton to="/contingency-supplies/calls/new">Abrir chamado</LinkButton>}
            />
          ) : (
            <>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Chamado</th>
                      <th>Seção / local</th>
                      <th>Falha</th>
                      <th>Severidade</th>
                      <th>Status</th>
                      <th>SLA</th>
                      <th>Reserva</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((call) => (
                      <tr key={call.id}>
                        <td>
                          <Link
                            className={styles.callLink}
                            to={`/contingency-supplies/calls/${call.id}`}
                          >
                            {call.code}
                          </Link>
                          <span className={styles.cellDetail}>
                            {new Date(call.reportedAt).toLocaleString("pt-BR")}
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
                          <FailureTypeBadge failureType={call.failureType} />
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
                        <td>{call.reserveAssetTag ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className={styles.tableFooter}>
                <span className={styles.muted}>
                  {data.total} chamado(s) encontrados
                </span>
                <Pagination
                  page={data.page}
                  totalPages={data.totalPages}
                  onChange={setPage}
                />
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
