import Link from "next/link";
import { prisma } from "@/lib/db";
import { getOverview } from "@/lib/stats";
import { usd, dateOnly } from "@/lib/format";
import { createPayout, updatePayout, reconcileNow, runSweepNow } from "@/app/actions";
import { Empty, Kpi, SectionCard, StatusPill, ActionButton } from "@/components/ui";
import { payoutHealth } from "@/lib/payouts";

export const dynamic = "force-dynamic";

export default async function PayoutsPage() {
  const [o, payouts, platforms] = await Promise.all([
    getOverview(),
    prisma.payout.findMany({
      include: { platform: true, completions: true },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    }),
    prisma.platform.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);

  const [health, looseByPlatform] = await Promise.all([
    payoutHealth(),
    prisma.completion.groupBy({
      by: ["platformId"],
      where: { status: "approved", rewardStatus: "available", payoutId: null },
      _sum: { rewardCents: true },
      _count: true,
    }),
  ]);

  const openPlatformIds = new Set(
    payouts.filter((p) => p.status === "available" || p.status === "requested").map((p) => p.platformId)
  );
  const readiness = looseByPlatform
    .filter((r) => !openPlatformIds.has(r.platformId))
    .map((r) => {
      const platform = platforms.find((p) => p.id === r.platformId);
      const total = r._sum.rewardCents ?? 0;
      const threshold = platform?.minPayoutCents ?? 0;
      return {
        platformId: r.platformId,
        name: platform?.name ?? "Unknown",
        total,
        count: r._count,
        threshold,
        ready: total >= threshold,
      };
    })
    .sort((a, b) => Number(b.ready) - Number(a.ready) || b.total - a.total);

  const pipeline = {
    listings: o.opportunities.length,
    completed: o.totals.completions,
    approved: health.counts.approved,
    batched: payouts.length,
    paid: payouts.filter((p) => p.status === "paid").length,
  };

  const ready = payouts.filter((p) => p.status === "available");
  const requested = payouts.filter((p) => p.status === "requested");
  const paid = payouts.filter((p) => p.status === "paid");

  const readyTotal = ready.reduce((a, p) => a + p.amountCents, 0);
  const requestedTotal = requested.reduce((a, p) => a + p.amountCents, 0);
  const paidTotal = paid.reduce((a, p) => a + p.amountCents, 0);

  const belowRows = readiness.filter((r) => !r.ready);
  const belowValue = belowRows.reduce((a, r) => a + r.total, 0);

  return (
    <>
      <header className="topbar">
        <div>
          <div className="eyebrow">Operations · 04</div>
          <h1 className="page-title">Payout Bay</h1>
          <p className="page-sub">
            Where the money actually sits. Each platform holds its own balance and pays through its
            own official cashout flow — this console tracks the claim, never moves the money.
          </p>
        </div>
        <div className="topbar-right">
          <a className="btn btn-ghost" href="/api/export?type=payouts">
            Export CSV
          </a>
          <form action={reconcileNow}>
            <button className="btn" type="submit">Reconcile</button>
          </form>
          <form action={runSweepNow}>
            <button className="btn btn-ghost" type="submit">Run sweep</button>
          </form>
          <span className="pill neon">{usd(readyTotal)} ready</span>
        </div>
      </header>

      {health.counts.completions === 0 ? (
        <section className="card card-pad" style={{ marginBottom: 14, borderColor: "rgba(255,196,107,.28)" }}>
          <div className="pill amber">Why $0.00</div>
          <h2 className="page-title" style={{ fontSize: 21, marginTop: 12 }}>
            No payouts exist yet because no survey has been completed
          </h2>
          <p className="page-sub" style={{ marginTop: 6 }}>
            Payouts are generated from approved rewards, and approved rewards come from completions.
            The chain below is at 0 for a reason: nothing has been recorded as done. Start with a real
            study from the queue.
          </p>
          <div className="split-2" style={{ marginTop: 14 }}>
            <div className="small muted">1 · Capture a listing <Link href="/capture" style={{ color: "#9dffcd" }}>Field Kit</Link></div>
            <div className="small muted">2 · Complete it and mark it done in the <Link href="/opportunities" style={{ color: "#9dffcd" }}>queue</Link></div>
            <div className="small muted">3 · Approve the reward in the <Link href="/earnings" style={{ color: "#9dffcd" }}>ledger</Link></div>
            <div className="small muted">4 · The sweep batches it here once the platform minimum is met</div>
          </div>
        </section>
      ) : null}

      <SectionCard title="Payout pipeline" note="Every stage is a stored event, not a projection">
        <div className="card-pad" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {[
            { k: "Listings caught", v: pipeline.listings },
            { k: "Completed", v: pipeline.completed },
            { k: "Approved", v: pipeline.approved },
            { k: "Batches formed", v: pipeline.batched },
            { k: "Settled", v: pipeline.paid },
          ].map((s, i) => (
            <div key={s.k} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  minWidth: 118,
                  padding: "10px 14px",
                  borderRadius: 10,
                  border: "1px solid rgba(126,176,255,.16)",
                  background: "rgba(6,10,17,.6)",
                }}
              >
                <div className="kpi-label" style={{ fontSize: 9 }}>{s.k}</div>
                <div className="num" style={{ fontSize: 20, marginTop: 2 }}>{s.v}</div>
              </div>
              {i < 4 ? <span className="dim">→</span> : null}
            </div>
          ))}
        </div>
      </SectionCard>

      <details className="card section-gap">
        <summary className="card-head" style={{ cursor: "pointer", listStyle: "none", borderBottom: "none" }}>
          <div>
            <div className="card-title">Payout health check</div>
            <div className="card-note">
              {health.counts.blocked === 0 && health.counts.warnings === 0
                ? "All checks passed"
                : `${health.counts.blocked} blocker(s) · ${health.counts.warnings} warning(s)`}
            </div>
          </div>
          <span className={`pill ${health.counts.blocked ? "red" : health.counts.warnings ? "amber" : "neon"}`}>
            {health.counts.blocked ? "action needed" : health.counts.warnings ? "review" : "healthy"}
          </span>
        </summary>
        <div style={{ padding: "4px 20px 18px" }}>
          {health.checks.map((c) => (
            <div className="stat-line" key={c.key}>
              <span className="muted">
                <i
                  className="ticker-kind"
                  style={{
                    background: c.ok ? "var(--neon)" : c.severity === "blocker" ? "var(--red)" : "var(--amber)",
                    display: "inline-block",
                    marginRight: 8,
                    boxShadow: "none",
                  }}
                />
                {c.label}
              </span>
              <span className="small dim" style={{ textAlign: "right", maxWidth: "52%" }}>{c.detail}</span>
            </div>
          ))}
          <p className="hint" style={{ marginTop: 12 }}>
            Reconcile recomputes every open batch from its attached rewards, removes empty batches, and
            forms new ones for anything eligible.
          </p>
        </div>
      </details>

      {readiness.length > 0 ? (
        <SectionCard
          title="Unbatched approved rewards"
          note="Below a platform minimum still means claimable if you force it"
          bodyClass="table-wrap"
          action={
            <form action={reconcileNow}>
              <input type="hidden" name="force" value="1" />
              <button className="btn btn-xs btn-ghost" type="submit">Batch all now</button>
            </form>
          }
        >
          <table>
            <thead>
              <tr>
                <th>Platform</th>
                <th>Approved</th>
                <th>Minimum</th>
                <th>State</th>
                <th style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {readiness.map((r) => (
                <tr key={r.platformId}>
                  <td className="strong">{r.name}</td>
                  <td className="money">{usd(r.total)} <span className="dim small">· {r.count}</span></td>
                  <td className="num dim">{r.threshold > 0 ? usd(r.threshold) : "varies"}</td>
                  <td>
                    <span className={`pill ${r.ready ? "neon" : "amber"}`}>
                      {r.ready ? "ready" : "below threshold"}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <form action={reconcileNow}>
                        <input type="hidden" name="platformId" value={r.platformId} />
                        <input type="hidden" name="force" value="1" />
                        <button className={`btn btn-xs ${r.ready ? "btn-primary" : "btn-ghost"}`} type="submit">
                          Batch now
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </SectionCard>
      ) : null}

      <div className="kpi-grid section-gap">
        <Kpi label="Ready to claim" value={usd(readyTotal)} sub={`${ready.length} batch${ready.length === 1 ? "" : "es"} at threshold`} tone="neon" />
        <Kpi label="In flight" value={usd(requestedTotal)} sub={`${requested.length} cashout${requested.length === 1 ? "" : "s"} requested`} tone="blue" />
        <Kpi label="Received" value={usd(paidTotal)} sub={`${paid.length} settled batch${paid.length === 1 ? "" : "es"}`} tone="purple" />
        <Kpi label="Below threshold" value={usd(belowValue)} sub={`${belowRows.length} platform${belowRows.length === 1 ? "" : "s"} with unbatched approved rewards`} tone="amber" />
      </div>

      <SectionCard
        title="Claim queue"
        note="Claim on the platform, then record it here"
        bodyClass=""
        action={<Link className="btn btn-xs btn-ghost" href="/platforms">Thresholds</Link>}
      >
        {ready.length === 0 ? (
          <Empty title="Nothing at threshold yet">
            Approved rewards accumulate per platform. When a balance crosses that platform&apos;s
            minimum, it appears here automatically after a sweep.
          </Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Platform</th>
                  <th>Amount</th>
                  <th>Method</th>
                  <th>Approved</th>
                  <th style={{ textAlign: "right" }}>Claim</th>
                </tr>
              </thead>
              <tbody>
                {ready.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="strong">{p.platform.name}</div>
                      <div className="small dim">{p.completions.length} reward(s) in batch</div>
                    </td>
                    <td className="money">{usd(p.amountCents)}</td>
                    <td className="muted small">{p.method ?? p.platform.payoutMethod ?? "—"}</td>
                    <td className="dim small">{dateOnly(p.createdAt)}</td>
                    <td>
                      <div className="row-actions">
                        {p.platform.joinUrl ? (
                          <a className="btn btn-xs btn-ghost" href={p.platform.joinUrl} target="_blank" rel="noreferrer">
                            Open site ↗
                          </a>
                        ) : null}
                        <ActionButton
                          action={updatePayout}
                          fields={{ id: p.id, action: "request" }}
                          label="Requested"
                          variant="primary"
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <div className="grid g-32 section-gap">
        <SectionCard title="Cashout history" note="Requested → received, with references" bodyClass="table-wrap">
          {payouts.length === 0 ? (
            <Empty title="No payout records">Batch history starts the first time a balance crosses its threshold.</Empty>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Platform</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Requested</th>
                  <th>Received</th>
                  <th>Reference</th>
                  <th style={{ textAlign: "right" }}>Update</th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((p) => (
                  <tr key={p.id}>
                    <td className="muted">{p.platform.name}</td>
                    <td className="money">{usd(p.amountCents)}</td>
                    <td><StatusPill status={p.status} /></td>
                    <td className="dim small">{p.requestedAt ? dateOnly(p.requestedAt) : "—"}</td>
                    <td className="dim small">{p.paidAt ? dateOnly(p.paidAt) : "—"}</td>
                    <td className="dim small">{p.reference ?? "—"}</td>
                    <td>
                      <div className="row-actions">
                        {p.status !== "paid" ? (
                          <>
                            <ActionButton
                              action={updatePayout}
                              fields={{ id: p.id, action: "paid" }}
                              label="Received"
                              variant="primary"
                            />
                            <a className="btn btn-xs btn-ghost" href={p.platform.joinUrl ?? "#"} target="_blank" rel="noreferrer">
                              Redeem ↗
                            </a>
                          </>
                        ) : null}
                        <ActionButton
                          action={updatePayout}
                          fields={{ id: p.id, action: "delete" }}
                          label="✕"
                          variant="danger"
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </SectionCard>

        <details className="card" open>
          <summary className="card-head" style={{ cursor: "pointer", listStyle: "none", borderBottom: "none" }}>
            <div>
              <div className="card-title">Record a payout</div>
              <div className="card-note">Manual entry for cashouts claimed directly on a platform</div>
            </div>
            <span className="btn btn-xs btn-primary">＋</span>
          </summary>
          <form action={createPayout} style={{ padding: "4px 20px 20px" }}>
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
              <label className="field">
                <span>Amount (USD)</span>
                <input name="amount" type="number" step="0.01" min="0.01" required placeholder="25.00" />
              </label>
              <label className="field">
                <span>Status</span>
                <select name="status" defaultValue="requested">
                  <option value="requested">Requested</option>
                  <option value="available">Available</option>
                  <option value="paid">Received</option>
                </select>
              </label>
              <label className="field">
                <span>Method</span>
                <input name="method" type="text" placeholder="PayPal / bank / gift card" />
              </label>
              <label className="field">
                <span>Destination</span>
                <input name="destination" type="text" placeholder="Masked account label" />
              </label>
              <label className="field" style={{ gridColumn: "span 2" }}>
                <span>Reference</span>
                <input name="reference" type="text" placeholder="Transaction ID from the platform" />
              </label>
            </div>
            <button className="btn btn-primary" type="submit" style={{ marginTop: 14 }}>
              Save payout
            </button>
          </form>
        </details>
      </div>

      <p className="hint" style={{ marginTop: 18 }}>
        Marking a payout <strong>Received</strong> stamps every attached reward as paid and records the
        date. Payouts use each platform&apos;s official redemption flow — the cave never routes funds to
        an arbitrary account.
      </p>
    </>
  );
}
