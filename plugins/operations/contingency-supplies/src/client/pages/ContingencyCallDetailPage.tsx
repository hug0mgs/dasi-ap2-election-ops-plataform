import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LinkButton,
  Loading,
  Select,
  useAsync,
} from "@eops/ui";
import {
  CONTINGENCY_DECISION_LABELS,
  CONTINGENCY_DECISIONS,
  CONTINGENCY_FAILURE_TYPE_LABELS,
  CRITICAL_SUPPLY_MOVEMENT_LABELS,
  type ContingencyDecision,
  type CriticalSupplyMovementKind,
} from "@eops/shared/contingency";
import { contingencySuppliesService } from "../services/contingencySuppliesService";
import {
  FailureTypeBadge,
  SeverityBadge,
  StatusBadge,
  UrgencyBadge,
} from "../components/ContingencyBadges";
import type {
  ContingencyCallDetail,
  CriticalSupplyRecord,
  ReserveUrnaRecord,
} from "../../types";
import styles from "../styles/contingency-supplies.module.css";

function formatDate(value: string | null | undefined) {
  return value ? new Date(value).toLocaleString("pt-BR") : "—";
}

function formatMinutes(value: number | null) {
  if (value === null) return "—";
  if (value < 60) return `${value} min`;
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

function ActionCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card className={styles.panel}>
      <h2>{title}</h2>
      <p className={styles.muted}>{description}</p>
      {children}
    </Card>
  );
}

function useActionState(onDone: () => void) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const run = async (action: () => Promise<unknown>) => {
    setSaving(true);
    setError(null);
    try {
      await action();
      onDone();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason : new Error("Falha ao executar a ação."),
      );
    } finally {
      setSaving(false);
    }
  };
  return { saving, error, run };
}

function TriageForm({
  call,
  onDone,
}: {
  call: ContingencyCallDetail;
  onDone: () => void;
}) {
  const [decision, setDecision] = useState<ContingencyDecision>("REPLACE_URNA");
  const [notes, setNotes] = useState("");
  const { saving, error, run } = useActionState(onDone);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(() =>
      contingencySuppliesService.triage(call.id, { decision, notes }),
    );
  };
  return (
    <ActionCard
      title="Triagem técnica"
      description="Defina a decisão operacional que orienta o atendimento."
    >
      <form className={styles.formGrid} onSubmit={submit}>
        <Field label="Decisão">
          <Select
            value={decision}
            onChange={(event) =>
              setDecision(event.target.value as ContingencyDecision)
            }
          >
            {CONTINGENCY_DECISIONS.map((item) => (
              <option key={item} value={item}>
                {CONTINGENCY_DECISION_LABELS[item]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Notas da triagem" className={styles.fullWidth}>
          <textarea
            className={styles.textarea}
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Diagnóstico, equipe acionada ou restrição identificada."
          />
        </Field>
        {error && <p className={styles.formError}>{error.message}</p>}
        <div className={styles.formActions}>
          <Button type="submit" disabled={saving}>
            {saving ? "Triando…" : "Registrar triagem"}
          </Button>
        </div>
      </form>
    </ActionCard>
  );
}

function DispatchForm({
  call,
  reserves,
  supplies,
  onDone,
}: {
  call: ContingencyCallDetail;
  reserves: ReserveUrnaRecord[];
  supplies: CriticalSupplyRecord[];
  onDone: () => void;
}) {
  const [assetId, setAssetId] = useState("");
  const [lines, setLines] = useState<Array<{ supplyId: string; quantity: string }>>(
    [],
  );
  const [notes, setNotes] = useState("");
  const { saving, error, run } = useActionState(onDone);

  useEffect(() => {
    if (!assetId && reserves[0]) setAssetId(reserves[0].id);
  }, [assetId, reserves]);

  const addLine = () =>
    setLines((current) => [...current, { supplyId: "", quantity: "1" }]);
  const updateLine = (index: number, patch: Partial<{ supplyId: string; quantity: string }>) =>
    setLines((current) =>
      current.map((line, lineIndex) =>
        lineIndex === index ? { ...line, ...patch } : line,
      ),
    );
  const removeLine = (index: number) =>
    setLines((current) => current.filter((_, lineIndex) => lineIndex !== index));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const selectedSupplies = lines
      .filter((line) => line.supplyId && Number(line.quantity) > 0)
      .map((line) => ({
        supplyId: line.supplyId,
        quantity: Number(line.quantity),
      }));
    void run(() =>
      contingencySuppliesService.dispatch(call.id, {
        assetId: assetId || undefined,
        supplies: selectedSupplies,
        notes,
      }),
    );
  };

  return (
    <ActionCard
      title="Despacho de recursos"
      description="Aloque uma urna reserva e/ou consuma suprimentos críticos do estoque."
    >
      <form className={styles.formGrid} onSubmit={submit}>
        <Field label="Urna reserva" className={styles.fullWidth}>
          <Select value={assetId} onChange={(event) => setAssetId(event.target.value)}>
            <option value="">Sem urna reserva</option>
            {reserves.map((asset) => (
              <option key={asset.id} value={asset.id}>
                {asset.assetTag} · {asset.name} ({asset.condition})
              </option>
            ))}
          </Select>
        </Field>
        <div className={styles.fullWidth}>
          <div className={styles.inlineHeader}>
            <strong>Suprimentos</strong>
            <Button type="button" secondary onClick={addLine}>
              Adicionar item
            </Button>
          </div>
          {lines.length === 0 && (
            <p className={styles.muted}>
              Nenhum suprimento selecionado. A urna reserva é suficiente para substituição.
            </p>
          )}
          {lines.map((line, index) => (
            <div className={styles.supplyLine} key={`${index}-${line.supplyId}`}>
              <Select
                value={line.supplyId}
                onChange={(event) =>
                  updateLine(index, { supplyId: event.target.value })
                }
              >
                <option value="">Suprimento</option>
                {supplies
                  .filter((supply) => supply.active)
                  .map((supply) => (
                    <option key={supply.id} value={supply.id}>
                      {supply.name} · saldo {supply.totalQuantity} {supply.unit}
                    </option>
                  ))}
              </Select>
              <Input
                type="number"
                min={1}
                value={line.quantity}
                onChange={(event) =>
                  updateLine(index, { quantity: event.target.value })
                }
              />
              <Button type="button" secondary onClick={() => removeLine(index)}>
                Remover
              </Button>
            </div>
          ))}
        </div>
        <Field label="Notas do despacho" className={styles.fullWidth}>
          <textarea
            className={styles.textarea}
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Equipe, horário de saída ou instrução operacional."
          />
        </Field>
        {error && <p className={styles.formError}>{error.message}</p>}
        <div className={styles.formActions}>
          <Button type="submit" disabled={saving}>
            {saving ? "Despachando…" : "Confirmar despacho"}
          </Button>
        </div>
      </form>
    </ActionCard>
  );
}

function SwapForm({
  call,
  onDone,
}: {
  call: ContingencyCallDetail;
  onDone: () => void;
}) {
  const activeAllocation = call.allocations.find((item) => !item.releasedAt);
  const [fromAssetId, setFromAssetId] = useState("");
  const [toAssetId, setToAssetId] = useState(activeAllocation?.assetId ?? "");
  const [brokenSealNumber, setBrokenSealNumber] = useState("");
  const [newSealNumber, setNewSealNumber] = useState("");
  const [mrTransferred, setMrTransferred] = useState(true);
  const [mrTransferNotes, setMrTransferNotes] = useState("");
  const { saving, error, run } = useActionState(onDone);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(() =>
      contingencySuppliesService.swap(call.id, {
        fromAssetId,
        toAssetId,
        brokenSealNumber,
        newSealNumber,
        mrTransferred,
        mrTransferNotes,
      }),
    );
  };

  return (
    <ActionCard
      title="Troca de urna"
      description="Registre a urna titular, a substituta, os lacres e a declaração de MR."
    >
      <form className={styles.formGrid} onSubmit={submit}>
        <Field label="ID da urna titular">
          <Input
            value={fromAssetId}
            onChange={(event) => setFromAssetId(event.target.value)}
            placeholder="ID do ativo da seção"
            required
          />
        </Field>
        <Field label="ID da urna substituta">
          <Input
            value={toAssetId}
            onChange={(event) => setToAssetId(event.target.value)}
            required
          />
        </Field>
        <Field label="Lacre rompido">
          <Input
            value={brokenSealNumber}
            onChange={(event) => setBrokenSealNumber(event.target.value)}
            required
          />
        </Field>
        <Field label="Novo lacre">
          <Input
            value={newSealNumber}
            onChange={(event) => setNewSealNumber(event.target.value)}
            required
          />
        </Field>
        <label className={styles.checkboxField}>
          <input
            type="checkbox"
            checked={mrTransferred}
            onChange={(event) => setMrTransferred(event.target.checked)}
          />
          Memória de resultado transferida
        </label>
        <Field label="Observações da MR" className={styles.fullWidth}>
          <textarea
            className={styles.textarea}
            rows={2}
            value={mrTransferNotes}
            onChange={(event) => setMrTransferNotes(event.target.value)}
            placeholder="Procedimento, testemunha ou justificativa."
          />
        </Field>
        {error && <p className={styles.formError}>{error.message}</p>}
        <div className={styles.formActions}>
          <Button type="submit" disabled={saving}>
            {saving ? "Registrando…" : "Registrar troca"}
          </Button>
        </div>
      </form>
    </ActionCard>
  );
}

function RestoreForm({
  call,
  onDone,
}: {
  call: ContingencyCallDetail;
  onDone: () => void;
}) {
  const [notes, setNotes] = useState("");
  const { saving, error, run } = useActionState(onDone);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(() => contingencySuppliesService.restore(call.id, { notes }));
  };
  return (
    <ActionCard
      title="Restabelecimento"
      description="Confirme que a seção voltou a operar e registre a evidência textual."
    >
      <form className={styles.formGrid} onSubmit={submit}>
        <Field label="Observação do restabelecimento" className={styles.fullWidth}>
          <textarea
            className={styles.textarea}
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            minLength={5}
            required
          />
        </Field>
        {error && <p className={styles.formError}>{error.message}</p>}
        <div className={styles.formActions}>
          <Button type="submit" disabled={saving}>
            {saving ? "Confirmando…" : "Confirmar restabelecimento"}
          </Button>
        </div>
      </form>
    </ActionCard>
  );
}

function CloseForm({
  call,
  onDone,
}: {
  call: ContingencyCallDetail;
  onDone: () => void;
}) {
  const [summary, setSummary] = useState("");
  const [decisions, setDecisions] = useState("");
  const [signers, setSigners] = useState([{ name: "", role: "" }]);
  const { saving, error, run } = useActionState(onDone);
  const updateSigner = (
    index: number,
    patch: Partial<{ name: string; role: string }>,
  ) =>
    setSigners((current) =>
      current.map((signer, signerIndex) =>
        signerIndex === index ? { ...signer, ...patch } : signer,
      ),
    );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(() =>
      contingencySuppliesService.close(call.id, {
        summary,
        decisions,
        signers: signers.filter((signer) => signer.name && signer.role),
      }),
    );
  };
  return (
    <ActionCard
      title="Encerrar com ata"
      description="A ata registra o resumo, as decisões e os aceites dos responsáveis."
    >
      <form className={styles.formGrid} onSubmit={submit}>
        <Field label="Resumo" className={styles.fullWidth}>
          <textarea
            className={styles.textarea}
            rows={3}
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            minLength={10}
            required
          />
        </Field>
        <Field label="Decisões" className={styles.fullWidth}>
          <textarea
            className={styles.textarea}
            rows={3}
            value={decisions}
            onChange={(event) => setDecisions(event.target.value)}
            minLength={5}
            required
          />
        </Field>
        <div className={styles.fullWidth}>
          <div className={styles.inlineHeader}>
            <strong>Aceites</strong>
            <Button
              type="button"
              secondary
              onClick={() =>
                setSigners((current) => [...current, { name: "", role: "" }])
              }
            >
              Adicionar aceite
            </Button>
          </div>
          {signers.map((signer, index) => (
            <div className={styles.supplyLine} key={index}>
              <Input
                placeholder="Nome"
                value={signer.name}
                onChange={(event) =>
                  updateSigner(index, { name: event.target.value })
                }
              />
              <Input
                placeholder="Função"
                value={signer.role}
                onChange={(event) =>
                  updateSigner(index, { role: event.target.value })
                }
              />
              {signers.length > 1 && (
                <Button
                  type="button"
                  secondary
                  onClick={() =>
                    setSigners((current) =>
                      current.filter((_, signerIndex) => signerIndex !== index),
                    )
                  }
                >
                  Remover
                </Button>
              )}
            </div>
          ))}
        </div>
        {error && <p className={styles.formError}>{error.message}</p>}
        <div className={styles.formActions}>
          <Button type="submit" disabled={saving}>
            {saving ? "Encerrando…" : "Encerrar chamado"}
          </Button>
        </div>
      </form>
    </ActionCard>
  );
}

function CancelForm({
  call,
  onDone,
}: {
  call: ContingencyCallDetail;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const { saving, error, run } = useActionState(onDone);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(() => contingencySuppliesService.cancel(call.id, { reason }));
  };
  return (
    <ActionCard
      title="Cancelar chamado"
      description="Use quando não houver mais necessidade operacional; a justificativa é obrigatória."
    >
      <form className={styles.formGrid} onSubmit={submit}>
        <Field label="Justificativa" className={styles.fullWidth}>
          <textarea
            className={styles.textarea}
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            minLength={5}
            required
          />
        </Field>
        {error && <p className={styles.formError}>{error.message}</p>}
        <div className={styles.formActions}>
          <Button type="submit" disabled={saving} secondary>
            {saving ? "Cancelando…" : "Cancelar chamado"}
          </Button>
        </div>
      </form>
    </ActionCard>
  );
}

export function ContingencyCallDetailPage() {
  const { id } = useParams<{ id: string }>();
  const detail = useAsync(
    () =>
      id
        ? contingencySuppliesService.detail(id)
        : Promise.reject(new Error("Chamado não informado.")),
    [id],
  );
  const reserves = useAsync(
    () =>
      contingencySuppliesService.reserves({
        electoralZoneId: detail.data?.electoralZoneId,
      }),
    [detail.data?.electoralZoneId],
  );
  const supplies = useAsync(() => contingencySuppliesService.supplies(), []);

  if (detail.loading) return <Loading label="Carregando chamado…" />;
  if (detail.error) return <ErrorState error={detail.error} onRetry={detail.reload} />;
  if (!detail.data) {
    return <EmptyState title="Chamado não encontrado" description="Verifique o identificador." />;
  }
  const call = detail.data;
  const actions = call.availableActions;
  const activeAllocation = call.allocations.find((item) => !item.releasedAt);

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>
            {call.election?.name ?? "Pleito"} · {call.electoralZone?.name ?? "Zona"}
          </p>
          <h1>
            {call.code} <StatusBadge status={call.status} />
          </h1>
          <p className={styles.muted}>
            Seção {call.pollingSection?.number ?? "—"} ·{" "}
            {call.pollingPlace?.name ?? "Local não informado"} ·{" "}
            {call.pollingSection?.registeredVoters ?? 0} eleitores
          </p>
        </div>
        <div className={styles.actions}>
          {actions.includes("edit") && (
            <LinkButton to={`/contingency-supplies/calls/${call.id}/edit`}>
              Editar
            </LinkButton>
          )}
          <LinkButton to="/contingency-supplies/calls" secondary>
            Voltar
          </LinkButton>
        </div>
      </header>

      <section className={styles.metrics}>
        <div className={styles.metric}>
          <span className={styles.metricLabel}>Severidade</span>
          <strong className={styles.metricValue}>
            <SeverityBadge severity={call.severity} />
          </strong>
          <span className={styles.metricDetail}>
            {CONTINGENCY_FAILURE_TYPE_LABELS[call.failureType]}
          </span>
        </div>
        <div className={styles.metric}>
          <span className={styles.metricLabel}>SLA</span>
          <strong className={styles.metricValue}>
            <UrgencyBadge urgency={call.urgency} />
          </strong>
          <span className={styles.metricDetail}>
            Limite: {formatDate(call.slaDeadline)}
          </span>
        </div>
        <div className={styles.metric}>
          <span className={styles.metricLabel}>MTTR</span>
          <strong className={styles.metricValue}>
            {formatMinutes(call.mttrMinutes)}
          </strong>
          <span className={styles.metricDetail}>
            {call.restoredAt
              ? `Restabelecido em ${formatDate(call.restoredAt)}`
              : "Aguardando restabelecimento"}
          </span>
        </div>
        <div className={styles.metric}>
          <span className={styles.metricLabel}>Urna reserva</span>
          <strong className={styles.metricValue}>
            {activeAllocation?.asset?.assetTag ?? "—"}
          </strong>
          <span className={styles.metricDetail}>
            {activeAllocation
              ? activeAllocation.asset?.name ?? "Alocada"
              : "Nenhuma alocação ativa"}
          </span>
        </div>
      </section>

      <div className={styles.twoColumns}>
        <Card className={styles.panel}>
          <h2>Relato e contexto</h2>
          <p className={styles.descriptionText}>{call.description}</p>
          <dl className={styles.detailList}>
            <div>
              <dt>Falha</dt>
              <dd>
                <FailureTypeBadge failureType={call.failureType} />
              </dd>
            </div>
            <div>
              <dt>Decisão</dt>
              <dd>
                {call.decision
                  ? CONTINGENCY_DECISION_LABELS[call.decision]
                  : "Não triada"}
              </dd>
            </div>
            <div>
              <dt>Abertura</dt>
              <dd>{formatDate(call.reportedAt)}</dd>
            </div>
            <div>
              <dt>Reportado por</dt>
              <dd>{call.reportedBy?.name ?? "—"}</dd>
            </div>
            <div>
              <dt>Incidente</dt>
              <dd>
                {call.incident ? (
                  <Link to={`/incidents/${call.incident.id}`}>
                    {call.incident.code}
                  </Link>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div>
              <dt>Triagem</dt>
              <dd>
                {call.triagedAt
                  ? `${formatDate(call.triagedAt)} · ${call.triagedBy?.name ?? "—"}`
                  : "Pendente"}
              </dd>
            </div>
          </dl>
          {call.triageNotes && (
            <div className={styles.noteBox}>
              <strong>Notas da triagem</strong>
              <p>{call.triageNotes}</p>
            </div>
          )}
          {call.dispatchNotes && (
            <div className={styles.noteBox}>
              <strong>Notas do despacho</strong>
              <p>{call.dispatchNotes}</p>
            </div>
          )}
          {call.restorationNotes && (
            <div className={styles.noteBox}>
              <strong>Restabelecimento</strong>
              <p>{call.restorationNotes}</p>
            </div>
          )}
          {call.cancellationReason && (
            <div className={styles.noteBoxDanger}>
              <strong>Cancelamento</strong>
              <p>{call.cancellationReason}</p>
            </div>
          )}
        </Card>

        <Card className={styles.panel}>
          <h2>Linha do tempo</h2>
          <ol className={styles.timeline}>
            <li>
              <strong>Abertura</strong>
              <span>{formatDate(call.reportedAt)}</span>
            </li>
            <li>
              <strong>Triagem</strong>
              <span>{formatDate(call.triagedAt)}</span>
            </li>
            <li>
              <strong>Despacho</strong>
              <span>{formatDate(call.dispatchedAt)}</span>
            </li>
            <li>
              <strong>Troca de urna</strong>
              <span>{formatDate(call.swappedAt)}</span>
            </li>
            <li>
              <strong>Restabelecimento</strong>
              <span>{formatDate(call.restoredAt)}</span>
            </li>
            <li>
              <strong>Encerramento</strong>
              <span>{formatDate(call.closedAt ?? call.cancelledAt)}</span>
            </li>
          </ol>
        </Card>
      </div>

      <div className={styles.twoColumns}>
        <Card className={styles.panel}>
          <h2>Alocações de reserva</h2>
          {call.allocations.length === 0 ? (
            <p className={styles.muted}>Nenhuma urna reserva alocada.</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Urna</th>
                    <th>Responsável</th>
                    <th>Alocação</th>
                    <th>Liberação</th>
                  </tr>
                </thead>
                <tbody>
                  {call.allocations.map((allocation) => (
                    <tr key={allocation.id}>
                      <td>{allocation.asset?.assetTag ?? allocation.assetId}</td>
                      <td>{allocation.reservedBy?.name ?? "—"}</td>
                      <td>{formatDate(allocation.allocatedAt)}</td>
                      <td>{formatDate(allocation.releasedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card className={styles.panel}>
          <h2>Trocas e lacres</h2>
          {call.swaps.length === 0 ? (
            <p className={styles.muted}>Nenhuma troca registrada.</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Titular → substituta</th>
                    <th>Lacres</th>
                    <th>MR</th>
                    <th>Execução</th>
                  </tr>
                </thead>
                <tbody>
                  {call.swaps.map((swap) => (
                    <tr key={swap.id}>
                      <td>
                        {swap.fromAsset?.assetTag ?? swap.fromAssetId} →{" "}
                        {swap.toAsset?.assetTag ?? swap.toAssetId}
                      </td>
                      <td>
                        {swap.brokenSealNumber} → {swap.newSealNumber}
                      </td>
                      <td>{swap.mrTransferred ? "Transferida" : "Não transferida"}</td>
                      <td>{formatDate(swap.performedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card className={styles.panel}>
        <h2>Movimentos de suprimentos do chamado</h2>
        {call.supplyMovements.length === 0 ? (
          <p className={styles.muted}>Nenhum suprimento consumido.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Suprimento</th>
                  <th>Movimento</th>
                  <th>Quantidade</th>
                  <th>Saldo após</th>
                  <th>Responsável</th>
                  <th>Data</th>
                </tr>
              </thead>
              <tbody>
                {call.supplyMovements.map((movement) => (
                  <tr key={movement.id}>
                    <td>{movement.supply?.name ?? movement.supplyId}</td>
                    <td>
                      {CRITICAL_SUPPLY_MOVEMENT_LABELS[
                        movement.kind as CriticalSupplyMovementKind
                      ]}
                    </td>
                    <td>{movement.quantity}</td>
                    <td>{movement.balanceAfter}</td>
                    <td>{movement.actor?.name ?? "—"}</td>
                    <td>{formatDate(movement.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {call.act && (
        <Card className={styles.panel}>
          <h2>Ata de contingência</h2>
          <p className={styles.descriptionText}>{call.act.summary}</p>
          <div className={styles.noteBox}>
            <strong>Decisões</strong>
            <p>{call.act.decisions}</p>
          </div>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Responsável</th>
                  <th>Função</th>
                  <th>Aceite</th>
                </tr>
              </thead>
              <tbody>
                {call.act.signers.map((signer) => (
                  <tr key={`${signer.name}-${signer.role}`}>
                    <td>{signer.name}</td>
                    <td>{signer.role}</td>
                    <td>{formatDate(signer.acceptedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {actions.length > 0 && (
        <div className={styles.actionGrid}>
          {actions.includes("triage") && (
            <TriageForm call={call} onDone={detail.reload} />
          )}
          {actions.includes("dispatch") && (
            <DispatchForm
              call={call}
              reserves={reserves.data ?? []}
              supplies={supplies.data ?? []}
              onDone={detail.reload}
            />
          )}
          {actions.includes("swap") && (
            <SwapForm call={call} onDone={detail.reload} />
          )}
          {actions.includes("restore") && (
            <RestoreForm call={call} onDone={detail.reload} />
          )}
          {actions.includes("close") && (
            <CloseForm call={call} onDone={detail.reload} />
          )}
          {actions.includes("cancel") && (
            <CancelForm call={call} onDone={detail.reload} />
          )}
        </div>
      )}
    </div>
  );
}
