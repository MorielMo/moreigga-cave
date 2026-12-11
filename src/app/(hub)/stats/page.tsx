import { prisma } from "@/lib/db";
import { getOverview } from "@/lib/stats";
import { usd, label, ago } from "@/lib/format";
import { Empty, Kpi, SectionCard } from "@/components/ui";
import Sparkline from "@/components/Sparkline";

export const dynamic = "force-dynamic";

export default async function StatsPage() {
  const [o, completions] = await Promise.all([
    getOverview(),
    prisma.completion.findMany({
      include: { platform: { select: { name: true } } },
      orderBy: { completedAt: "desc" },
    }),
  ]);

  const totalCompleted = completions.length;
  const rejected = completions.filter((c) => c.status === "rejected").length;
  const screenedOut = o.statusCounts.screened_out;
  const attempts = totalCompleted + screenedOut;
  const screenoutRate = attempts > 0 ? Math.round((screenedOut / attempts) * 100) : 0;

  const last24 = completions.filter(
    (c) => new Date(c.completedAt) >= new Date(Date.now() - 86400000)
  ).length;

  const maxSeries = Math.max(1, ...o.series.map((s) => s.cents));

  const funnel = [
    { key: "caught", label: "Listings caught", value: o.opportunities.length, tone: "blue" },
    { key: "completed", label: "Completions", value: totalCompleted, tone: "neon" },
    { key: "approved", label: "Approved", value: completions.filter((c) => c.status === "approved").length, tone: "neon" },
    { key: "paid", label: "Paid", value: completions.filter((c) => c.rewardStatus === "paid").length, tone: "purple" },
  ];
  const maxFunnel = Math.max(1, ...funnel.map((f) => f.value));

  const perPlatform = o.rollups
    .filter((r) => r.completions > 0)
    .sort((a, b) => b.confirmedCents - a.confirmedCents);

  return (
    <>
      <header className="topbar">
        <div>
          <div className="eyebrow">Telemetry · 06</div>
          <h1 className="page-title">Operations Telemetry</h1>
          <p className="page-sub">
            Everything below is computed from recorded events. No projected earnings, no estimated
            balances, no synthetic throughput.
          </p>
        </div>
        <div className="topbar-right">
          <span className="pill dim">last 24h · {last24} completed</span>
          <span className="pill blue">{o.totals.lastHour} last hour</span>
        </div>
      </header>

      <div className="kpi-grid">
        <Kpi label="Surveys completed" value={o.totals.completions} sub={`${totalCompleted - rejected} counted · ${rejected} rejected`} tone="neon" />
        <Kpi label="Effective rate" value={o.totals.effectivePerHour ? `${usd(o.totals.effectivePerHour)}/hr` : "—"} sub={`${o.totals.minutesTotal} minutes recorded`} tone="blue" />
        <Kpi label="Average reward" value={o.totals.avgPerSurvey ? usd(o.totals.avgPerSurvey) : "—"} sub="Across confirmed completions" tone="purple" />
        <Kpi label="Screen-out rate" value={`${screenoutRate}%`} sub={`${screenedOut} of ${attempts} attempts`} tone="amber" />
      </div>

      <div className="grid g-32 section-gap">
        <SectionCard title="Weekly earnings" note="Recorded, not projected">
          <div className="card-pad">
            <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 180, padding: "10px 2px 0" }}>
              {o.series.map((s) => {
                const h = Math.max(3, Math.round((s.cents / maxSeries) * 150));
                return (
                  <div key={s.label} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                    <span className="num" style={{ fontSize: 9.5, color: "#93a6c1" }}>
                      {s.cents ? usd(s.cents) : ""}
                    </span>
                    <div
                      title={`${s.label}: ${usd(s.cents)} · ${s.count} surveys`}
                      style={{
                        width: "100%",
                        maxWidth: 46,
                        height: h,
                        borderRadius: "5px 5px 2px 2px",
                        background: "linear-gradient(180deg, rgba(70,255,168,.85), rgba(30,110,255,.35))",
                        boxShadow: s.cents ? "0 0 18px -4px rgba(70,255,168,.55)" : "none",
                        opacity: s.cents ? 1 : 0.18,
                      }}
                    />
                    <span className="dim" style={{ fontSize: 9, letterSpacing: "0.05em" }}>{s.label}</span>
                  </div>
                );
              })}
            </div>
            <div className="stat-line" style={{ marginTop: 14 }}>
              <span className="dim">Best week</span>
              <span className="num">{usd(Math.max(...o.series.map((s) => s.cents)))}</span>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Funnel" note="Caught → completed → approved → paid">
          <div className="card-pad" style={{ display: "flex", flexDirection: "column", gap: 15 }}>
            {funnel.map((f) => (
              <div key={f.key}>
                <div className="meter-row">
                  <span>{f.label}</span>
                  <span className="num">{f.value}</span>
                </div>
                <div className="bar">
                  <i style={{ width: `${Math.max(2, Math.round((f.value / maxFunnel) * 100))}%`, opacity: 0.8 }} />
                </div>
              </div>
            ))}
            <div className="small dim" style={{ marginTop: 4 }}>
              Funnel counts are lifetime totals stored in the ledger, not session estimates.
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid g-32 section-gap">
        <SectionCard title="Platform performance" note="Confirmed value by provider" bodyClass="table-wrap">
          {perPlatform.length === 0 ? (
            <Empty title="No platform has recorded a completion yet" />
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Platform</th>
                  <th>Surveys</th>
                  <th>Confirmed</th>
                  <th>Paid</th>
                  <th>Avg</th>
                  <th>Last activity</th>
                </tr>
              </thead>
              <tbody>
                {perPlatform.map((r) => (
                  <tr key={r.platformId}>
                    <td className="strong">{r.name}</td>
                    <td className="num">{r.completions}</td>
                    <td className="money">{usd(r.confirmedCents)}</td>
                    <td className="num dim">{usd(r.paidCents)}</td>
                    <td className="num">{usd(Math.round(r.confirmedCents / Math.max(1, r.completions)))}</td>
                    <td className="dim small">{ago(r.lastCompletion)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </SectionCard>

        <SectionCard title="Activity volume" note="8-week survey count">
          <div className="card-pad">
            <Sparkline data={o.series.map((s) => s.count)} height={96} />
            <div className="stat-line" style={{ marginTop: 10 }}>
              <span className="dim">Total surveys</span>
              <span className="num">{o.series.reduce((a, s) => a + s.count, 0)} in window</span>
            </div>
            <div className="stat-line">
              <span className="dim">Peak week</span>
              <span className="num">{Math.max(...o.series.map((s) => s.count))}</span>
            </div>
            <div className="stat-line">
              <span className="dim">Queue conversions</span>
              <span className="num">
                {o.opportunities.length ? `${Math.round((o.statusCounts.completed / o.opportunities.length) * 100)}%` : "—"}
              </span>
            </div>
            <div className="stat-line">
              <span className="dim">Expired listings</span>
              <span className="num">{o.statusCounts.expired}</span>
            </div>
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Status distribution" note="Live queue composition" bodyClass="card-pad">
        <div className="grid g-3">
          {Object.entries(o.statusCounts).map(([k, v]) => (
            <div key={k} className="stat-line">
              <span className="muted">{label(k)}</span>
              <span className="num">{v}</span>
            </div>
          ))}
        </div>
      </SectionCard>
    </>
  );
}
