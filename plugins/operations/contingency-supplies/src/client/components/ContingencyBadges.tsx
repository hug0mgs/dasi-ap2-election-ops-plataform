import { Badge } from "@eops/ui";
import {
  CONTINGENCY_FAILURE_TYPE_LABELS,
  CONTINGENCY_SEVERITY_LABELS,
  CONTINGENCY_STATUS_LABELS,
  type ContingencyFailureType,
  type ContingencySeverity,
  type ContingencyStatus,
  type ContingencyUrgency,
} from "@eops/shared/contingency";
import styles from "../styles/contingency-supplies.module.css";

const severityTone: Record<
  ContingencySeverity,
  "neutral" | "success" | "warning" | "danger"
> = {
  LOW: "neutral",
  MEDIUM: "warning",
  HIGH: "warning",
  CRITICAL: "danger",
};

const statusTone: Record<
  ContingencyStatus,
  "neutral" | "success" | "warning" | "danger"
> = {
  OPEN: "danger",
  TRIAGED: "warning",
  DISPATCHED: "warning",
  SWAPPED: "warning",
  RESTORED: "success",
  CLOSED: "neutral",
  CANCELLED: "neutral",
};

export function SeverityBadge({ severity }: { severity: ContingencySeverity }) {
  return (
    <Badge tone={severityTone[severity]}>
      {CONTINGENCY_SEVERITY_LABELS[severity]}
    </Badge>
  );
}

export function StatusBadge({ status }: { status: ContingencyStatus }) {
  return (
    <Badge tone={statusTone[status]}>{CONTINGENCY_STATUS_LABELS[status]}</Badge>
  );
}

export function FailureTypeBadge({
  failureType,
}: {
  failureType: ContingencyFailureType;
}) {
  return <Badge tone="neutral">{CONTINGENCY_FAILURE_TYPE_LABELS[failureType]}</Badge>;
}

export function UrgencyBadge({ urgency }: { urgency: ContingencyUrgency }) {
  const className =
    urgency === "OVERDUE"
      ? styles.urgencyOverdue
      : urgency === "DUE_SOON"
        ? styles.urgencyDueSoon
        : urgency === "COMPLETED"
          ? styles.urgencyCompleted
          : styles.urgencyOnTrack;
  const label =
    urgency === "OVERDUE"
      ? "SLA vencido"
      : urgency === "DUE_SOON"
        ? "SLA próximo"
        : urgency === "COMPLETED"
          ? "Concluído"
          : "No prazo";
  return <span className={`${styles.urgency} ${className}`}>{label}</span>;
}
