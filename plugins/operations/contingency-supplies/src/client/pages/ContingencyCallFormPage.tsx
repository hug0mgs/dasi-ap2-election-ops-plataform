import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Button,
  Card,
  ErrorState,
  Field,
  Input,
  LinkButton,
  Loading,
  Select,
  useAsync,
} from "@eops/ui";
import {
  CONTINGENCY_FAILURE_TYPES,
  CONTINGENCY_SEVERITIES,
  CONTINGENCY_FAILURE_TYPE_LABELS,
  CONTINGENCY_SEVERITY_LABELS,
  type ContingencyFailureType,
  type ContingencySeverity,
} from "@eops/shared/contingency";
import { contingencySuppliesService } from "../services/contingencySuppliesService";
import styles from "../styles/contingency-supplies.module.css";

function localDateTime(value: Date) {
  const offset = value.getTimezoneOffset() * 60_000;
  return new Date(value.getTime() - offset).toISOString().slice(0, 16);
}

export function ContingencyCallFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const references = useAsync(
    () => contingencySuppliesService.references(),
    [],
  );
  const detail = useAsync(
    () => (id ? contingencySuppliesService.detail(id) : Promise.resolve(null)),
    [id],
  );
  const [electionId, setElectionId] = useState("");
  const [pollingSectionId, setPollingSectionId] = useState("");
  const [failureType, setFailureType] = useState<ContingencyFailureType>("HARDWARE");
  const [severity, setSeverity] = useState<ContingencySeverity>("HIGH");
  const [description, setDescription] = useState("");
  const [incidentId, setIncidentId] = useState("");
  const [reportedAt, setReportedAt] = useState(localDateTime(new Date()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!references.data) return;
    if (!electionId && references.data.elections[0]) {
      setElectionId(references.data.elections[0].id);
    }
    if (!pollingSectionId && references.data.pollingSections[0]) {
      setPollingSectionId(references.data.pollingSections[0].id);
    }
  }, [references.data, electionId, pollingSectionId]);

  useEffect(() => {
    if (!detail.data) return;
    setElectionId(detail.data.electionId);
    setPollingSectionId(detail.data.pollingSectionId);
    setFailureType(detail.data.failureType);
    setSeverity(detail.data.severity);
    setDescription(detail.data.description);
    setIncidentId(detail.data.incidentId ?? "");
    setReportedAt(localDateTime(new Date(detail.data.reportedAt)));
  }, [detail.data]);

  const sections = useMemo(() => {
    const items = references.data?.pollingSections ?? [];
    return items.filter((section) => section.electionId === electionId);
  }, [references.data, electionId]);

  const groupedSections = useMemo(() => {
    const groups = new Map<string, typeof sections>();
    for (const section of sections) {
      const key = `${section.electoralZoneName} — ${section.pollingPlaceName}`;
      groups.set(key, [...(groups.get(key) ?? []), section]);
    }
    return [...groups.entries()];
  }, [sections]);

  const incidents = references.data?.incidents ?? [];

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (id) {
        await contingencySuppliesService.updateCall(id, {
          description,
          failureType,
          severity,
          incidentId: incidentId || null,
        });
        navigate(`/contingency-supplies/calls/${id}`);
      } else {
        const created = await contingencySuppliesService.createCall({
          electionId,
          pollingSectionId,
          failureType,
          severity,
          description,
          incidentId: incidentId || undefined,
          reportedAt: reportedAt ? new Date(reportedAt).toISOString() : undefined,
        });
        navigate(`/contingency-supplies/calls/${created.id}`);
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason
          : new Error("Não foi possível salvar o chamado."),
      );
    } finally {
      setSaving(false);
    }
  };

  if (references.loading || detail.loading) {
    return <Loading label="Carregando formulário…" />;
  }
  if (references.error) {
    return <ErrorState error={references.error} onRetry={references.reload} />;
  }
  if (detail.error) {
    return <ErrorState error={detail.error} onRetry={detail.reload} />;
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>Contingência</p>
          <h1>{id ? "Editar chamado" : "Abrir chamado"}</h1>
          <p className={styles.muted}>
            O SLA é calculado automaticamente a partir da severidade e da abertura.
          </p>
        </div>
        <div className={styles.actions}>
          <LinkButton to="/contingency-supplies/calls" secondary>
            Voltar
          </LinkButton>
        </div>
      </header>

      <Card className={styles.panel}>
        <form className={styles.formGrid} onSubmit={submit}>
          <Field label="Pleito">
            <Select
              value={electionId}
              disabled={Boolean(id)}
              onChange={(event) => {
                setElectionId(event.target.value);
                setPollingSectionId("");
              }}
              required
            >
              <option value="">Selecione</option>
              {(references.data?.elections ?? []).map((election) => (
                <option key={election.id} value={election.id}>
                  {election.name} ({election.year})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Seção eleitoral">
            <Select
              value={pollingSectionId}
              disabled={Boolean(id)}
              onChange={(event) => setPollingSectionId(event.target.value)}
              required
            >
              <option value="">Selecione</option>
              {groupedSections.map(([group, items]) => (
                <optgroup key={group} label={group}>
                  {items.map((section) => (
                    <option key={section.id} value={section.id}>
                      Seção {section.number} · {section.registeredVoters} eleitores
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Field>
          <Field label="Tipo de falha">
            <Select
              value={failureType}
              onChange={(event) =>
                setFailureType(event.target.value as ContingencyFailureType)
              }
            >
              {CONTINGENCY_FAILURE_TYPES.map((item) => (
                <option key={item} value={item}>
                  {CONTINGENCY_FAILURE_TYPE_LABELS[item]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Severidade">
            <Select
              value={severity}
              onChange={(event) =>
                setSeverity(event.target.value as ContingencySeverity)
              }
            >
              {CONTINGENCY_SEVERITIES.map((item) => (
                <option key={item} value={item}>
                  {CONTINGENCY_SEVERITY_LABELS[item]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Incidente relacionado" className={styles.fullWidth}>
            <Select
              value={incidentId}
              onChange={(event) => setIncidentId(event.target.value)}
            >
              <option value="">Sem vínculo</option>
              {incidents.map((incident) => (
                <option key={incident.id} value={incident.id}>
                  {incident.code} · {incident.title} ({incident.severity})
                </option>
              ))}
            </Select>
          </Field>
          {!id && (
            <Field label="Abertura" className={styles.fullWidth}>
              <Input
                type="datetime-local"
                value={reportedAt}
                onChange={(event) => setReportedAt(event.target.value)}
              />
            </Field>
          )}
          <Field label="Descrição operacional" className={styles.fullWidth}>
            <textarea
              className={styles.textarea}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              minLength={5}
              maxLength={4000}
              rows={6}
              placeholder="Descreva o sintoma, o impacto na seção e o que já foi verificado."
              required
            />
          </Field>
          {error && (
            <p className={styles.formError} role="alert">
              {error.message}
            </p>
          )}
          <div className={styles.formActions}>
            <Button type="submit" disabled={saving}>
              {saving ? "Salvando…" : id ? "Salvar alterações" : "Abrir chamado"}
            </Button>
            <LinkButton to="/contingency-supplies/calls" secondary>
              Cancelar
            </LinkButton>
          </div>
        </form>
      </Card>
    </div>
  );
}
