import type { ReactNode } from "react";

const TONE: Record<string, string> = {
  queued: "blue",
  claimed: "purple",
  in_progress: "amber",
  completed: "neon",
  approved: "neon",
  available: "neon",
  paid: "neon",
  pending: "amber",
  requested: "blue",
  rejected: "red",
  expired: "dim",
  skipped: "dim",
  screened_out: "red",
  failed: "red",
};

export function StatusPill({ status }: { status: string }) {
  const tone = TONE[status] ?? "dim";
  return <span className={`pill ${tone}`}>{status.replace(/_/g, " ")}</span>;
}

export function Kpi({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "neon" | "blue" | "purple" | "amber";
}) {
  return (
    <div className="card kpi">
      <div className="kpi-label">{label}</div>
      <div className={`kpi-value ${tone ?? ""}`}>{value}</div>
      {sub ? <div className="kpi-sub">{sub}</div> : null}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function ActionButton({
  action,
  fields,
  label,
  variant = "",
  title,
}: {
  action: (fd: FormData) => unknown;
  fields: Record<string, string>;
  label: ReactNode;
  variant?: "primary" | "danger" | "ghost" | "";
  title?: string;
}) {
  return (
    <form action={action as (fd: FormData) => void} style={{ display: "inline-flex" }}>
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button className={`btn btn-xs ${variant ? `btn-${variant}` : ""}`} type="submit" title={title}>
        {label}
      </button>
    </form>
  );
}

export function SectionCard({
  title,
  note,
  action,
  children,
  bodyClass,
}: {
  title: string;
  note?: string;
  action?: ReactNode;
  children: ReactNode;
  bodyClass?: string;
}) {
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <div className="card-title">{title}</div>
          {note ? <div className="card-note">{note}</div> : null}
        </div>
        {action}
      </div>
      <div className={bodyClass}>{children}</div>
    </section>
  );
}
