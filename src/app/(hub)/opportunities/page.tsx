import Link from "next/link";
import { prisma } from "@/lib/db";
import { usd, perHour, ago } from "@/lib/format";
import { addOpportunity, deleteOpportunity, updateOpportunityStatus } from "@/app/actions";
import { Empty, SectionCard, StatusPill, ActionButton } from "@/components/ui";

export const dynamic = "force-dynamic";

const FILTERS = [
  { key: "open", label: "Open" },
  { key: "all", label: "All" },
  { key: "completed", label: "Completed" },
  { key: "screened_out", label: "Screened out" },
  { key: "expired", label: "Expired" },
];

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  const filter = params.status ?? "open";

  const where =
    filter === "all"
      ? {}
      : filter === "open"
        ? { status: { in: ["queued", "claimed", "in_progress"] } }
        : { status: filter };

  const [platforms, opportunities, counts] = await Promise.all([
    prisma.platform.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.opportunity.findMany({
      where,
      include: { platform: true, completion: true },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      take: 200,
    }),
    prisma.opportunity.groupBy({ by: ["status"], _count: true }),
  ]);

  const countOf = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const openCount = countOf("queued") + countOf("claimed") + countOf("in_progress");

  return (
    <>
      <header className="topbar">
        <div>
          <div className="eyebrow">Operations · 02</div>
          <h1 className="page-title">Opportunity Queue</h1>
          <p className="page-sub">
            Every listing the cave knows about, scored by recorded value per hour. Start a survey,
            close it out, or mark it screened out — the ledger updates itself.
          </p>
        </div>
        <div className="topbar-right">
          <span className="pill blue">{openCount} open</span>
          <Link className="btn btn-ghost" href="/capture">
            Field Kit
          </Link>
        </div>
      </header>

      <details className="card" style={{ marginBottom: 14 }}>
        <summary
          className="card-head"
          style={{ cursor: "pointer", listStyle: "none", borderBottom: "none" }}
        >
          <div>
            <div className="card-title">Capture a listing</div>
            <div className="card-note">Add a survey you can see on a platform right now</div>
          </div>
          <span className="btn btn-xs btn-primary">＋ New</span>
        </summary>
        <form action={addOpportunity} style={{ padding: "4px 20px 20px" }}>
          <div className="form-grid">
            <label className="field">
              <span>Platform</span>
              <select name="platformId" required defaultValue="">
                <option value="" disabled>
                  Select platform…
                </option>
                {platforms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field" style={{ gridColumn: "span 2" }}>
              <span>Survey title</span>
              <input name="title" type="text" placeholder="e.g. Consumer packaged goods study" required />
            </label>
            <label className="field">
              <span>Reward (USD)</span>
              <input name="reward" type="number" step="0.01" min="0" placeholder="2.50" />
            </label>
            <label className="field">
              <span>Est. minutes</span>
              <input name="minutes" type="number" step="1" min="1" placeholder="12" />
            </label>
            <label className="field">
              <span>Category</span>
              <input name="category" type="text" placeholder="consumer, tech, health…" />
            </label>
            <label className="field" style={{ gridColumn: "span 2" }}>
              <span>Study URL</span>
              <input name="url" type="url" placeholder="https://…" />
            </label>
            <label className="field">
              <span>Expires</span>
              <input name="expiresAt" type="datetime-local" />
            </label>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <button className="btn btn-primary" type="submit">
              Queue listing
            </button>
            <span className="small dim" style={{ alignSelf: "center" }}>
              Score is computed from reward ÷ minutes.
            </span>
          </div>
        </form>
      </details>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "18px 0 12px" }}>
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={`/opportunities?status=${f.key}`}
            className={`btn btn-xs ${filter === f.key ? "btn-primary" : "btn-ghost"}`}
          >
            {f.label}
          </Link>
        ))}
        <span className="small dim" style={{ marginLeft: "auto", alignSelf: "center" }}>
          {opportunities.length} shown
        </span>
      </div>

      <SectionCard
        title="Queue"
        note={`${openCount} open · ${countOf("completed")} completed · ${countOf("expired")} expired`}
        bodyClass="table-wrap"
      >
        {opportunities.length === 0 ? (
          <Empty title="Nothing in this view">
            Capture a listing above, or connect a feed to fill the queue automatically.
          </Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Survey</th>
                <th>Platform</th>
                <th>Reward</th>
                <th>Est.</th>
                <th>$/hr</th>
                <th>Age</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {opportunities.map((o) => {
                const open = ["queued", "claimed", "in_progress"].includes(o.status);
                return (
                  <tr key={o.id}>
                    <td>
                      <div className="truncate" style={{ maxWidth: 320 }}>
                        {o.url ? (
                          <a href={o.url} target="_blank" rel="noreferrer" style={{ color: "#cfe6ff" }}>
                            {o.title}
                          </a>
                        ) : (
                          o.title
                        )}
                      </div>
                      <div className="small dim">
                        {o.category ?? "general"} · {o.source}
                        {o.notes ? ` · ${o.notes}` : ""}
                      </div>
                    </td>
                    <td className="muted">{o.platform.name}</td>
                    <td className="money">{usd(o.rewardCents)}</td>
                    <td className="num dim">{o.estMinutes ? `${o.estMinutes}m` : "—"}</td>
                    <td className="num">{perHour(o.rewardCents, o.estMinutes) !== null ? usd(perHour(o.rewardCents, o.estMinutes) as number) : "—"}</td>
                    <td className="dim small">{ago(o.createdAt)}</td>
                    <td><StatusPill status={o.status} /></td>
                    <td>
                      <div className="row-actions">
                        {open ? (
                          <>
                            <ActionButton
                              action={updateOpportunityStatus}
                              fields={{ id: o.id, status: "claimed" }}
                              label="Take"
                            />
                            <ActionButton
                              action={updateOpportunityStatus}
                              fields={{ id: o.id, status: "completed" }}
                              label="Complete"
                              variant="primary"
                            />
                            <ActionButton
                              action={updateOpportunityStatus}
                              fields={{ id: o.id, status: "screened_out" }}
                              label="Screen-out"
                              variant="ghost"
                            />
                          </>
                        ) : o.completion ? (
                          <Link className="btn btn-xs btn-ghost" href="/earnings">
                            Ledger
                          </Link>
                        ) : (
                          <ActionButton
                            action={deleteOpportunity}
                            fields={{ id: o.id }}
                            label="Remove"
                            variant="danger"
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </SectionCard>

      <p className="hint" style={{ marginTop: 16 }}>
        Marking a listing <strong>Complete</strong> writes a pending reward into the ledger. It only
        becomes “available” when you confirm the platform approved it — the console never assumes a
        payout.
      </p>
    </>
  );
}
