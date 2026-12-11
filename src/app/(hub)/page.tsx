import Link from "next/link";
import { getOverview } from "@/lib/stats";
import { usd, perHour, ago, dt } from "@/lib/format";
import { runSweepNow } from "@/app/actions";
import { Kpi, Empty, SectionCard, StatusPill } from "@/components/ui";
import Sparkline from "@/components/Sparkline";

export const dynamic = "force-dynamic";

export default async function CommandCenter() {
  const o = await getOverview();
  const { totals } = o;

  const queue = o.opportunities
    .filter((x) => ["queued", "claimed", "in_progress"].includes(x.status))
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 7);

  const runway = o.rollups
    .filter((r) => r.pendingCents + r.availableCents > 0)
    .sort((a, b) => b.availableCents + b.pendingCents - (a.availableCents + a.pendingCents))
    .slice(0, 6);

  const lastSweep = o.events.find((e) => e.kind === "sweep");
  const hourTarget = 50;
  const pace = Math.min(100, Math.round((totals.lastHour / hourTarget) * 100));

  return (
    <>
      <header className="topbar">
        <div>
          <div className="eyebrow">Node 01 · Survey Operations</div>
          <h1 className="page-title">Command Center</h1>
          <p className="page-sub">
            Live state of the cave: queue depth, recorded completions, approval status, and cash
            sitting at each platform.
          </p>
        </div>
        <div className="topbar-right">
          <span className="pill neon">● Live</span>
          <form action={runSweepNow}>
            <button className="btn" type="submit">
              Run sweep
            </button>
          </form>
          <Link className="btn btn-primary" href="/opportunities">
            Open queue
          </Link>
        </div>
      </header>

      {totals.completions === 0 ? (
        <section className="card card-pad" style={{ marginBottom: 14, borderColor: "rgba(255,196,107,.26)" }}>
          <div className="pill amber">Empty pipeline</div>
          <h2 className="page-title" style={{ fontSize: 20, marginTop: 10 }}>
            $0.00 is correct — no survey has been recorded as completed
          </h2>
          <p className="page-sub" style={{ marginTop: 5 }}>
            This console never invents work. A payout can only exist after a real study is finished,
            approved by the platform, and batched at or above its cashout minimum.
          </p>
          <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
            <Link className="btn btn-xs btn-primary" href="/capture">Capture a study</Link>
            <Link className="btn btn-xs btn-ghost" href="/opportunities">Open the queue</Link>
            <Link className="btn btn-xs btn-ghost" href="/payouts">See payout health</Link>
          </div>
        </section>
      ) : null}

      <section className="hero">
        <div className="card hero-main">
          <div>
            <div className="hero-eyebrow">Recorded earnings · all time</div>
            <div className="hero-value">{usd(totals.confirmedCents)}</div>
            <div className="kpi-sub" style={{ marginTop: 10 }}>
              {totals.completions} completed survey{totals.completions === 1 ? "" : "s"} ·{" "}
              {totals.effectivePerHour > 0 ? `${usd(totals.effectivePerHour)}/hr effective` : "effective rate pending"}
            </div>
          </div>
          <div className="split-2">
            <div>
              <div className="kpi-label">Today</div>
              <div className="num" style={{ fontSize: 17 }}>{usd(totals.todayCents)}</div>
            </div>
            <div>
              <div className="kpi-label">This week</div>
              <div className="num" style={{ fontSize: 17 }}>{usd(totals.weekCents)}</div>
            </div>
            <div>
              <div className="kpi-label">This month</div>
              <div className="num" style={{ fontSize: 17 }}>{usd(totals.monthCents)}</div>
            </div>
            <div>
              <div className="kpi-label">Paid out</div>
              <div className="num" style={{ fontSize: 17 }}>{usd(totals.paidCents)}</div>
            </div>
          </div>
        </div>

        <div className="card card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card-title">Throughput</div>
          <div>
            <div className="meter-row">
              <span>Completed · last 60 min</span>
              <span className="num">
                {totals.lastHour} / {hourTarget}
              </span>
            </div>
            <div className="bar">
              <i style={{ width: `${Math.max(2, pace)}%` }} />
            </div>
          </div>
          <div className="stat-line">
            <span className="dim">Queue depth</span>
            <span className="num">{o.statusCounts.queued + o.statusCounts.claimed}</span>
          </div>
          <div className="stat-line">
            <span className="dim">In progress</span>
            <span className="num">{o.statusCounts.in_progress}</span>
          </div>
          <div className="stat-line">
            <span className="dim">Screened out</span>
            <span className="num">{o.statusCounts.screened_out}</span>
          </div>
          <div className="stat-line">
            <span className="dim">Last sweep</span>
            <span className="small">{lastSweep ? ago(lastSweep.createdAt) : "never"}</span>
          </div>
        </div>
      </section>

      <div className="grid g-2 section-gap" style={{ marginTop: 14 }}>
        <Kpi
          label="Pending approval"
          value={usd(totals.pendingCents)}
          sub={`${totals.pendingCount} completion${totals.pendingCount === 1 ? "" : "s"} awaiting platform confirmation`}
          tone="amber"
        />
        <Kpi
          label="Available to claim"
          value={usd(totals.availableCents)}
          sub={`${totals.availableCount} approved reward${totals.availableCount === 1 ? "" : "s"} at payout threshold`}
          tone="neon"
        />
      </div>

      <div className="grid g-32 section-gap">
        <SectionCard
          title="Priority queue"
          note="Highest recorded value-per-hour first"
          action={
            <Link className="btn btn-xs btn-ghost" href="/opportunities">
              Manage
            </Link>
          }
        >
          {queue.length === 0 ? (
            <Empty title="Queue empty — run a sweep or capture a listing">
              Open the <Link href="/capture" style={{ color: "#9dffcd" }}>Field Kit</Link> to pull live
              opportunities from any platform page in two clicks.
            </Empty>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Survey</th>
                    <th>Platform</th>
                    <th>Reward</th>
                    <th>$/hr</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {queue.map((q) => (
                    <tr key={q.id}>
                      <td>
                        <div className="truncate" style={{ maxWidth: 300 }}>{q.title}</div>
                        <div className="small dim">{q.category ?? "general"} · {ago(q.createdAt)}</div>
                      </td>
                      <td className="muted">{q.platform.name}</td>
                      <td className="money">{usd(q.rewardCents)}</td>
                      <td className="num">{perHour(q.rewardCents, q.estMinutes) !== null ? usd(perHour(q.rewardCents, q.estMinutes) as number) : "—"}</td>
                      <td><StatusPill status={q.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Event stream" note="Everything the cave has actually done">
          {o.events.length === 0 ? (
            <Empty title="No events recorded">Run a sweep to write the first entry.</Empty>
          ) : (
            <div className="ticker">
              {o.events.slice(0, 9).map((e) => (
                <div className="ticker-item" key={e.id}>
                  <span className="ticker-time">{new Date(e.createdAt).toISOString().slice(11, 16)}</span>
                  <i className={`ticker-kind ${e.kind}`} />
                  <span>{e.message}</span>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      <div className="grid g-32 section-gap">
        <SectionCard title="Earnings trend" note="Recorded earnings, weekly">
          <div className="card-pad">
            <Sparkline data={o.series.map((s) => s.cents)} />
            <div className="meter-row" style={{ marginTop: 6 }}>
              <span>{o.series[0]?.label}</span>
              <span className="num">{usd(o.series[o.series.length - 1]?.cents ?? 0)} this week</span>
              <span>{o.series[o.series.length - 1]?.label}</span>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Payout runway" note="Held balance vs. platform threshold">
          <div className="card-pad" style={{ display: "flex", flexDirection: "column", gap: 13 }}>
            {runway.length === 0 ? (
              <div className="dim small">
                No approved balances yet. Approved rewards appear here until they cross each platform&apos;s cashout minimum.
              </div>
            ) : (
              runway.map((r) => {
                const held = r.availableCents + r.pendingCents;
                const min = r.minPayoutCents ?? 0;
                const pct = min > 0 ? Math.min(100, Math.round((held / min) * 100)) : 100;
                return (
                  <div key={r.platformId}>
                    <div className="meter-row">
                      <span>{r.name}</span>
                      <span className="num">
                        {usd(held)}
                        {min > 0 ? ` / ${usd(min)}` : ""}
                      </span>
                    </div>
                    <div className="bar">
                      <i style={{ width: `${Math.max(3, pct)}%`, opacity: pct >= 100 ? 1 : 0.6 }} />
                    </div>
                  </div>
                );
              })
            )}
            <Link className="btn btn-xs" href="/payouts" style={{ alignSelf: "flex-start", marginTop: 4 }}>
              Open payout bay
            </Link>
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Session log"
        note={`Latest recorded completions · ${totals.completions} total`}
        bodyClass="table-wrap"
        action={<span className="card-note">{dt(o.now)}</span>}
      >
        {o.opportunities.filter((x) => x.completion).length === 0 ? (
          <Empty title="No completions recorded yet">
            Mark a queue item complete, or log one from the Earnings Ledger.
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
              </tr>
            </thead>
            <tbody>
              {o.opportunities
                .filter((x) => x.completion)
                .slice(0, 6)
                .map((x) => (
                  <tr key={x.id}>
                    <td className="truncate">{x.title}</td>
                    <td className="muted">{x.platform.name}</td>
                    <td className="dim small">{dt(x.completion!.completedAt)}</td>
                    <td className="money">{usd(x.completion!.rewardCents)}</td>
                    <td><StatusPill status={x.completion!.rewardStatus} /></td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </SectionCard>
    </>
  );
}
