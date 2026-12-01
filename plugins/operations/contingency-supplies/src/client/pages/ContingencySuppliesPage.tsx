import { useMemo, useState, type FormEvent } from "react";
import {
  Badge,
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
  CRITICAL_SUPPLY_MOVEMENT_KINDS,
  CRITICAL_SUPPLY_MOVEMENT_LABELS,
  type CriticalSupplyMovementKind,
} from "@eops/shared/contingency";
import { contingencySuppliesService } from "../services/contingencySuppliesService";
import type { CriticalSupplyRecord } from "../../types";
import styles from "../styles/contingency-supplies.module.css";

function scopeLabel(stock: {
  scopeKey: string;
  electoralZone?: { name: string } | null;
  pollingPlace?: { name: string } | null;
}) {
  if (stock.pollingPlace) return stock.pollingPlace.name;
  if (stock.electoralZone) return `Zona ${stock.electoralZone.name}`;
  return stock.scopeKey === "GLOBAL" ? "Global" : stock.scopeKey;
}

function CreateSupplyForm({ onDone }: { onDone: () => void }) {
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("un");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await contingencySuppliesService.createSupply({ key, name, unit });
      setKey("");
      setName("");
      setUnit("un");
      onDone();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason : new Error("Falha ao criar suprimento."),
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card className={styles.panel}>
      <h2>Novo suprimento crítico</h2>
      <p className={styles.muted}>
        Cadastre bobinas, cabos, baterias, lacres numerados e outros itens controlados.
      </p>
      <form className={styles.formGrid} onSubmit={submit}>
        <Field label="Chave">
          <Input
            value={key}
            onChange={(event) => setKey(event.target.value)}
            placeholder="BOBINA_58MM"
            minLength={2}
            required
          />
        </Field>
        <Field label="Nome">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Bobina 58 mm"
            minLength={2}
            required
          />
        </Field>
        <Field label="Unidade">
          <Input
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
            placeholder="un"
            required
          />
        </Field>
        {error && <p className={styles.formError}>{error.message}</p>}
        <div className={styles.formActions}>
          <Button type="submit" disabled={saving}>
            {saving ? "Criando…" : "Criar suprimento"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function StockForm({
  supply,
  zones,
  places,
  onDone,
}: {
  supply: CriticalSupplyRecord;
  zones: Array<{ id: string; name: string; number: number }>;
  places: Array<{ id: string; name: string; electoralZoneId?: string }>;
  onDone: () => void;
}) {
  const [quantity, setQuantity] = useState("0");
  const [minimumQuantity, setMinimumQuantity] = useState("0");
  const [electoralZoneId, setElectoralZoneId] = useState("");
  const [pollingPlaceId, setPollingPlaceId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const filteredPlaces = useMemo(
    () =>
      places.filter(
        (place) =>
          !electoralZoneId || place.electoralZoneId === electoralZoneId,
      ),
    [places, electoralZoneId],
  );
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await contingencySuppliesService.upsertStock(supply.id, {
        quantity: Number(quantity),
        minimumQuantity: Number(minimumQuantity),
        electoralZoneId: electoralZoneId || undefined,
        pollingPlaceId: pollingPlaceId || undefined,
      });
      onDone();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason : new Error("Falha ao configurar estoque."),
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className={styles.formGrid} onSubmit={submit}>
      <Field label="Zona">
        <Select
          value={electoralZoneId}
          onChange={(event) => {
            setElectoralZoneId(event.target.value);
            setPollingPlaceId("");
          }}
        >
          <option value="">Global</option>
          {zones.map((zone) => (
            <option key={zone.id} value={zone.id}>
              {zone.number} — {zone.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Local">
        <Select
          value={pollingPlaceId}
          onChange={(event) => setPollingPlaceId(event.target.value)}
        >
          <option value="">Toda a zona</option>
          {filteredPlaces.map((place) => (
            <option key={place.id} value={place.id}>
              {place.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Saldo">
        <Input
          type="number"
          min={0}
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          required
        />
      </Field>
      <Field label="Mínimo">
        <Input
          type="number"
          min={0}
          value={minimumQuantity}
          onChange={(event) => setMinimumQuantity(event.target.value)}
          required
        />
      </Field>
      {error && <p className={styles.formError}>{error.message}</p>}
      <div className={styles.formActions}>
        <Button type="submit" disabled={saving}>
          {saving ? "Salvando…" : "Definir estoque"}
        </Button>
      </div>
    </form>
  );
}

function MovementForm({
  supply,
  zones,
  places,
  onDone,
}: {
  supply: CriticalSupplyRecord;
  zones: Array<{ id: string; name: string; number: number }>;
  places: Array<{ id: string; name: string; electoralZoneId?: string }>;
  onDone: () => void;
}) {
  const [kind, setKind] = useState<CriticalSupplyMovementKind>("IN");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const [electoralZoneId, setElectoralZoneId] = useState("");
  const [pollingPlaceId, setPollingPlaceId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const filteredPlaces = useMemo(
    () =>
      places.filter(
        (place) =>
          !electoralZoneId || place.electoralZoneId === electoralZoneId,
      ),
    [places, electoralZoneId],
  );
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await contingencySuppliesService.recordMovement(supply.id, {
        kind,
        quantity: Number(quantity),
        reason,
        electoralZoneId: electoralZoneId || undefined,
        pollingPlaceId: pollingPlaceId || undefined,
      });
      setReason("");
      onDone();
    } catch (reasonValue) {
      setError(
        reasonValue instanceof Error
          ? reasonValue
          : new Error("Falha ao registrar movimento."),
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className={styles.formGrid} onSubmit={submit}>
      <Field label="Tipo">
        <Select
          value={kind}
          onChange={(event) =>
            setKind(event.target.value as CriticalSupplyMovementKind)
          }
        >
          {CRITICAL_SUPPLY_MOVEMENT_KINDS.map((item) => (
            <option key={item} value={item}>
              {CRITICAL_SUPPLY_MOVEMENT_LABELS[item]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Quantidade">
        <Input
          type="number"
          min={0}
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          required
        />
      </Field>
      <Field label="Zona">
        <Select
          value={electoralZoneId}
          onChange={(event) => {
            setElectoralZoneId(event.target.value);
            setPollingPlaceId("");
          }}
        >
          <option value="">Global</option>
          {zones.map((zone) => (
            <option key={zone.id} value={zone.id}>
              {zone.number} — {zone.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Local">
        <Select
          value={pollingPlaceId}
          onChange={(event) => setPollingPlaceId(event.target.value)}
        >
          <option value="">Toda a zona</option>
          {filteredPlaces.map((place) => (
            <option key={place.id} value={place.id}>
              {place.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Motivo" className={styles.fullWidth}>
        <Input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Reposição, perda, conferência ou consumo operacional."
          minLength={3}
          required
        />
      </Field>
      {error && <p className={styles.formError}>{error.message}</p>}
      <div className={styles.formActions}>
        <Button type="submit" disabled={saving}>
          {saving ? "Registrando…" : "Registrar movimento"}
        </Button>
      </div>
    </form>
  );
}

export function ContingencySuppliesPage() {
  const supplies = useAsync(() => contingencySuppliesService.supplies(), []);
  const references = useAsync(
    () => contingencySuppliesService.references(),
    [],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"stock" | "movement" | null>(null);
  const selected = supplies.data?.find((supply) => supply.id === selectedId) ?? null;
  const zones = references.data?.zones ?? [];
  const places = references.data?.pollingPlaces ?? [];

  const toggleActive = async (supply: CriticalSupplyRecord) => {
    await contingencySuppliesService.updateSupply(supply.id, {
      active: !supply.active,
    });
    supplies.reload();
  };

  if (supplies.loading || references.loading) {
    return <Loading label="Carregando suprimentos…" />;
  }
  if (supplies.error) {
    return <ErrorState error={supplies.error} onRetry={supplies.reload} />;
  }
  if (references.error) {
    return <ErrorState error={references.error} onRetry={references.reload} />;
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>Logística crítica</p>
          <h1>Suprimentos críticos</h1>
          <p className={styles.muted}>
            Catálogo, saldo por escopo, mínimo e movimentos de bobinas, cabos, baterias e lacres.
          </p>
        </div>
        <div className={styles.actions}>
          <LinkButton to="/contingency-supplies" secondary>
            Painel
          </LinkButton>
          <LinkButton to="/contingency-supplies/reserves" secondary>
            Reservas
          </LinkButton>
        </div>
      </header>

      <CreateSupplyForm onDone={supplies.reload} />

      {!supplies.data || supplies.data.length === 0 ? (
        <Card className={styles.panel}>
          <EmptyState
            title="Nenhum suprimento cadastrado"
            description="Crie o primeiro item crítico para controlar saldo e movimentos."
          />
        </Card>
      ) : (
        <Card className={styles.panel}>
          <h2>Catálogo e saldos</h2>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Suprimento</th>
                  <th>Unidade</th>
                  <th>Saldo total</th>
                  <th>Escopos</th>
                  <th>Mínimos</th>
                  <th>Situação</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {supplies.data.map((supply) => (
                  <tr key={supply.id}>
                    <td>
                      <strong>{supply.name}</strong>
                      <span className={styles.cellDetail}>{supply.key}</span>
                    </td>
                    <td>{supply.unit}</td>
                    <td>{supply.totalQuantity}</td>
                    <td>{supply.stocks.length}</td>
                    <td>{supply.lowStockCount}</td>
                    <td>
                      {supply.active ? (
                        <Badge tone="success">Ativo</Badge>
                      ) : (
                        <Badge tone="neutral">Inativo</Badge>
                      )}
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <Button
                          type="button"
                          secondary
                          onClick={() => {
                            setSelectedId(supply.id);
                            setMode("stock");
                          }}
                        >
                          Estoque
                        </Button>
                        <Button
                          type="button"
                          secondary
                          onClick={() => {
                            setSelectedId(supply.id);
                            setMode("movement");
                          }}
                        >
                          Movimento
                        </Button>
                        <Button
                          type="button"
                          secondary
                          onClick={() => void toggleActive(supply)}
                        >
                          {supply.active ? "Desativar" : "Ativar"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {selected && mode && (
            <div className={styles.noteBox}>
              <div className={styles.inlineHeader}>
                <strong>
                  {mode === "stock" ? "Configurar estoque" : "Novo movimento"} ·{" "}
                  {selected.name}
                </strong>
                <Button type="button" secondary onClick={() => setMode(null)}>
                  Fechar
                </Button>
              </div>
              {mode === "stock" ? (
                <StockForm
                  supply={selected}
                  zones={zones}
                  places={places}
                  onDone={() => {
                    supplies.reload();
                    setMode(null);
                  }}
                />
              ) : (
                <MovementForm
                  supply={selected}
                  zones={zones}
                  places={places}
                  onDone={() => {
                    supplies.reload();
                    setMode(null);
                  }}
                />
              )}
            </div>
          )}

          <div className={styles.stockGrid}>
            {supplies.data.map((supply) =>
              supply.stocks.map((stock) => (
                <div className={styles.stockCard} key={stock.id}>
                  <div className={styles.inlineHeader}>
                    <strong>{supply.name}</strong>
                    {stock.low && <Badge tone="danger">No mínimo</Badge>}
                  </div>
                  <span className={styles.cellDetail}>{scopeLabel(stock)}</span>
                  <div className={styles.stockNumbers}>
                    <span>
                      Saldo <strong>{stock.quantity}</strong>
                    </span>
                    <span>
                      Mínimo <strong>{stock.minimumQuantity}</strong>
                    </span>
                  </div>
                  <span className={styles.cellDetail}>
                    Atualizado em{" "}
                    {new Date(stock.updatedAt).toLocaleString("pt-BR")}
                  </span>
                </div>
              )),
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
