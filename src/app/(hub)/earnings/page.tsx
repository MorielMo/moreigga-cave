import Link from "next/link";
import { prisma } from "@/lib/db";
import { getOverview } from "@/lib/stats";
import { usd, dt } from "@/lib/format";
import { logCompletion, updateCompletion } from "@/app/actions";
import { Empty, Kpi, SectionCard, StatusPill, ActionButton } from "@/components/ui";
import Sparkline from "@/components/Sparkline";

export const dynamic = "force-dynamic";

export default async function EarningsPage() {
  const [o, platforms, completions] = await Promise.all([
    getOverview(),
    prisma.platform.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.completion.findMany({
      include: { platform: true, payout: true },
      orderBy: { completedAt: "desc" },
      take: 250,
    }),
  ]);

  return (
    <>
      <header className="topbar">
        <div>
          <div className="eyebrow">Operations · 03</div>
          <h1 className="page-title">Earnings Ledger</h1>
          <p className="page-sub">
            Confirmed, pending, available, and paid — kept strictly separate. Nothing is counted until
            you record it, and nothing is “available” until the platform approves it.
          </p>
        </div>
        <div className="topbar-right">
          <a className="btn btn-ghost" href="/api/export?type=completions">
            Export CSV
          </a>
          <Link className="btn btn-ghost" href="/payouts">
            Payout bay
          </Link>
        </div>
      </header>

      <div className="kpi-grid">
        <Kpi label="Confirmed" value={usd(o.totals.confirmedCents)} sub="All recorded, non-rejected rewards" tone="neon" />
        <Kpi label="Pending approval" value={usd(o.totals.pendingCents)} sub={`${o.totals.pendingCount} awaiting review`} tone="amber" />
        <Kpi label="Available" value={usd(o.totals.availableCents)} sub={`${o.totals.availableCount} ready to claim`} tone="blue" />
        <Kpi label="Paid out" value={usd(o.totals.paidCents)} sub={`${o.totals.paidCount} settled`} tone="purple" />
      </div>

      <div className="grid g-32 section-gap">
        <SectionCard title="Recorded earnings" note="Weekly totals from completed work">
          <div className="card-pad">
            <Sparkline data={o.series.map((s) => s.cents)} height={100} />
            <div className="meter-row" style={{ marginTop: 8 }}>
              <span>{o.series[0]?.label}</span>
              <span>8-week window</span>
              <span>{o.series[o.series.length - 1]?.label}</span>
            </div>
            <div className="stat-line" style={{ marginTop: 8 }}>
              <span className="dim">Average per survey</span>
              <span className="num">{o.totals.avgPerSurvey ? usd(o.totals.avgPerSurvey) : "—"}</span>
            </div>
            <div className="stat-line">
              <span className="dim">Effective rate</span>
              <span className="num">
                {o.totals.effectivePerHour ? `${usd(o.totals.effectivePerHour)}/hr` : "—"}
              </span>
            </div>
            <div className="stat-line">
              <span className="dim">Minutes recorded</span>
              <span className="num">{o.totals.minutesTotal || "—"}</span>
            </div>
          </div>
        </SectionCard>

        <details className="card">
          <summary className="card-head" style={{ cursor: "pointer", listStyle: "none", borderBottom: "none" }}>
            <div>
              <div className="card-title">Log a completion</div>
              <div className="card-note">Record a survey you finished on a platform</div>
            </div>
            <span className="btn btn-xs btn-primary">＋ Log</span>
          </summary>
          <form action={logCompletion} style={{ padding: "4px 20px 20px" }}>
            <div className="form-grid">
              <label className="field" style={{ gridColumn: "span 2" }}>
                <span>Platform</span>
                <select name="platformId" required defaultValue="">
                  <option value="" disabled>Select platform…</option>
                  {platforms.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </label>
              <label className="field" style={{ gridColumn: "span 2" }}>
                <span>Survey title</span>
                <input name="title" type="text" required placeholder="Study name as shown on platform" />
              </label>
              <label className="field">
                <span>Reward (USD)</span>
                <input name="reward" type="number" step="0.01" min="0" placeholder="3.00" />
              </label>
              <label className="field">
                <span>Minutes spent</span>
                <input name="minutes" type="number" step="1" min="1" placeholder="14" />
              </label>
              <label className="field">
                <span>Completed at</span>
                <input name="completedAt" type="datetime-local" />
              </label>
              <label className="field">
                <span>Reference</span>
                <input name="reference" type="text" placeholder="Transaction / study ID" />
              </label>
            </div>
            <button className="btn btn-primary" type="submit" style={{ marginTop: 14 }}>
              Add to ledger
            </button>
          </form>
        </details>
      </div>

      <SectionCard
        title="Completions"
        note={`${completions.length} entries`}
        bodyClass="table-wrap"
        action={<span className="card-note">Approve → available → paid</span>}
      >
        {completions.length === 0 ? (
          <Empty title="No completions yet">
            Log one above, or mark a queued opportunity complete in the{" "}
            <Link href="/opportunities" style={{ color: "#9dffcd" }}>queue</Link>.
          </Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Survey</th>
                <th>Platform</th>
                <th>Completed</th>
                <th>Reward</th>
                <th>Approval</th>
                <th>Funds</th>
                <th>Batch</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {completions.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div className="truncate" style={{ maxWidth: 300 }}>{c.title}</div>
                    {c.reference ? <div className="small dim">ref {c.reference}</div> : null}
                  </td>
                  <td className="muted">{c.platform.name}</td>
                  <td className="dim small">{dt(c.completedAt)}</td>
                  <td className="money">{usd(c.rewardCents)}</td>
                  <td><StatusPill status={c.status} /></td>
                  <td><StatusPill status={c.rewardStatus} /></td>
                  <td className="dim small">{c.payout ? usd(c.payout.amountCents) : "—"}</td>
                  <td>
                    <div className="row-actions">
                      {c.status !== "approved" && c.status !== "rejected" ? (
                        <ActionButton
                          action={updateCompletion}
                          fields={{ id: c.id, action: "approve" }}
                          label="Approve"
                          variant="primary"
                        />
                      ) : null}
                      {c.status !== "rejected" && c.rewardStatus !== "paid" ? (
                        <ActionButton
                          action={updateCompletion}
                          fields={{ id: c.id, action: "reject" }}
                          label="Reject"
                          variant="danger"
                        />
                      ) : null}
                      {c.rewardStatus === "available" ? (
                        <ActionButton
                          action={updateCompletion}
                          fields={{ id: c.id, action: "paid" }}
                          label="Mark paid"
                        />
                      ) : null}
                      {c.status === "rejected" ? (
                        <ActionButton
                          action={updateCompletion}
                          fields={{ id: c.id, action: "pending" }}
                          label="Reopen"
                          variant="ghost"
                        />
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </SectionCard>
    </>
  );
}
