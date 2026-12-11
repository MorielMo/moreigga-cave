import { prisma } from "@/lib/db";
import { saveProfile, runSweepNow } from "@/app/actions";
import { SectionCard } from "@/components/ui";
import { ago } from "@/lib/format";

export const dynamic = "force-dynamic";

const FIELDS: { name: string; label: string; placeholder?: string; span?: number }[] = [
  { name: "fullName", label: "Full name", span: 2 },
  { name: "firstName", label: "First name" },
  { name: "lastName", label: "Last name" },
  { name: "email", label: "Email", span: 2 },
  { name: "age", label: "Age" },
  { name: "phone", label: "Phone" },
  { name: "city", label: "City" },
  { name: "state", label: "State" },
  { name: "zip", label: "ZIP" },
  { name: "country", label: "Country" },
  { name: "gender", label: "Gender" },
  { name: "ethnicity", label: "Ethnicity" },
  { name: "employment", label: "Employment status" },
  { name: "education", label: "Education" },
  { name: "householdIncome", label: "Household income" },
  { name: "maritalStatus", label: "Marital status" },
  { name: "children", label: "Children" },
  { name: "homeowner", label: "Home ownership" },
  { name: "industry", label: "Industry" },
  { name: "jobTitle", label: "Job title" },
];

function configured(name: string): boolean {
  return Boolean(process.env[name]);
}

export default async function SettingsPage() {
  const [profile, lastSweep, counts] = await Promise.all([
    prisma.profile.findUnique({ where: { id: "primary" } }),
    prisma.event.findFirst({ where: { kind: "sweep" }, orderBy: { createdAt: "desc" } }),
    prisma.event.count(),
  ]);

  const envRows = [
    { key: "DATABASE_URL", label: "Postgres database" },
    { key: "ADMIN_PASSWORD", label: "Operator password" },
    { key: "SESSION_SECRET", label: "Session signing secret" },
    { key: "CRON_SECRET", label: "Scheduled sweep secret" },
    { key: "OPPORTUNITY_FEED_URL", label: "Opportunity feed (optional)" },
  ];

  return (
    <>
      <header className="topbar">
        <div>
          <div className="eyebrow">System · 08</div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">
            The respondent profile used by the prefill bookmarklet, plus deployment status for the
            scheduled sweep.
          </p>
        </div>
        <div className="topbar-right">
          <form action={runSweepNow}>
            <button className="btn" type="submit">Run sweep now</button>
          </form>
        </div>
      </header>

      <div className="grid g-32">
        <SectionCard
          title="Respondent profile"
          note="Prefilled into survey forms — edit anything that does not match"
          bodyClass=""
        >
          <form action={saveProfile} style={{ padding: "6px 20px 22px" }}>
            <div className="form-grid">
              {FIELDS.map((f) => (
                <label
                  key={f.name}
                  className="field"
                  style={f.span === 2 ? { gridColumn: "span 2" } : undefined}
                >
                  <span>{f.label}</span>
                  <input
                    name={f.name}
                    type={f.name === "age" ? "number" : "text"}
                    defaultValue={(profile as Record<string, unknown> | null)?.[f.name] as string ?? ""}
                    placeholder={f.placeholder}
                  />
                </label>
              ))}
            </div>
            <button className="btn btn-primary" type="submit" style={{ marginTop: 16 }}>
              Save profile
            </button>
          </form>
        </SectionCard>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <SectionCard title="Deployment" note="Environment checks">
            <div className="card-pad">
              {envRows.map((r) => (
                <div className="stat-line" key={r.key}>
                  <span className="muted">{r.label}</span>
                  <span className={`pill ${configured(r.key) ? "neon" : "dim"}`}>
                    {configured(r.key) ? "set" : "missing"}
                  </span>
                </div>
              ))}
              <div className="stat-line">
                <span className="muted">Last sweep</span>
                <span className="small">{lastSweep ? ago(lastSweep.createdAt) : "never"}</span>
              </div>
              <div className="stat-line">
                <span className="muted">Events stored</span>
                <span className="num">{counts}</span>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Scheduled sweep" note="Every 15 minutes via GitHub Actions or any cron">
            <div className="card-pad small muted" style={{ lineHeight: 1.9 }}>
              Endpoint: <code style={{ color: "#bfe9d4" }}>/api/cron/tick</code>
              <br />
              Cadence: <code style={{ color: "#bfe9d4" }}>*/15 * * * *</code>
              <br />
              Auth: <code style={{ color: "#bfe9d4" }}>Authorization: Bearer $CRON_SECRET</code>
              <br />
              <br />
              Vercel&apos;s free plan runs a single daily pass; the included GitHub Actions workflow
              covers the 15-minute cadence. Both call the same endpoint.
            </div>
          </SectionCard>

          <SectionCard title="Data integrity" note="What the console will not do">
            <div className="card-pad small muted" style={{ lineHeight: 1.9 }}>
              Every number on this console comes from an event you or the sweep recorded. There are no
              seeded earnings, no projected balances, and no invented approvals. A reward only becomes
              <strong style={{ color: "#dbe8ff" }}> available</strong> when it is approved, and only
              becomes <strong style={{ color: "#dbe8ff" }}> paid</strong> when you confirm receipt.
            </div>
          </SectionCard>
        </div>
      </div>
    </>
  );
}
