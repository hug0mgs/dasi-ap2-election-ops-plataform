import type { ReactNode } from "react";
import styles from "../styles/contingency-supplies.module.css";

export function MetricCard({
  label,
  value,
  detail,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  detail?: string;
  tone?: "default" | "danger" | "warning" | "success" | "info";
}) {
  return (
    <div className={`${styles.metric} ${styles[`metric${tone}`] ?? ""}`}>
      <span className={styles.metricLabel}>{label}</span>
      <strong className={styles.metricValue}>{value}</strong>
      {detail && <span className={styles.metricDetail}>{detail}</span>}
    </div>
  );
}
