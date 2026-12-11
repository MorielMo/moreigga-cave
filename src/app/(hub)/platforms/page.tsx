import { prisma } from "@/lib/db";
import { getOverview } from "@/lib/stats";
import { usd, label, ago } from "@/lib/format";
import { updatePlatform } from "@/app/actions";
import { SectionCard } from "@/components/ui";

export const dynamic = "force-dynamic";

const CATEGORY_TONE: Record<string, string> = {
  survey: "blue",
  panel: "purple",
  testing: "neon",
  microtask: "amber",
  diary: "dim",
};

export default async function PlatformsPage() {
  const [platforms, o] = await Promise.all([
    prisma.platform.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
    getOverview(),
  ]);
  const rollup = new Map(o.rollups.map((r) => [r.platformId, r]));

  const categories = Array.from(new Set(platforms.map((p) => p.category)));
  const activeCount = platforms.filter((p) => p.active).length;

  return (
    <>
      <header className="topbar">
        <div>
          <div className="eyebrow">Network · 05</div>
          <h1 className="page-title">Platform Registry</h1>
          <p className="page-sub">
            {platforms.length} confirmed US-eligible providers across {categories.length} categories.
            Thresholds marked unverified should be confirmed in your account — the console never
            guesses a cashout minimum.
          </p>
        </div>
        <div className="topbar-right">
          <span className="pill neon">{activeCount} active</span>
          <span className="pill dim">{platforms.length} registered</span>
        </div>
      </header>

      <SectionCard
        title="Providers"
        note="Balance is derived from recorded completions assigned to each platform"
        bodyClass="table-wrap"
        action={<span className="card-note">Click a row to edit thresholds</span>}
      >
        <table>
          <thead>
            <tr>
              <th>Platform</th>
              <th>Category</th>
              <th>Payout method</th>
              <th>Min. cashout</th>
              <th>Pending</th>
              <th>Available</th>
              <th>Paid</th>
              <th>State</th>
              <th style={{ textAlign: "right" }}>Link</th>
            </tr>
          </thead>
          <tbody>
            {platforms.map((p) => {
              const r = rollup.get(p.id);
              return (
                <tr key={p.id}>
                  <td>
                    <details>
                      <summary style={{ cursor: "pointer", listStyle: "none" }}>
                        <span className="strong">{p.name}</span>
                        {p.verified ? (
                          <span className="chip" style={{ marginLeft: 8, color: "#9dffcd", borderColor: "rgba(70,255,168,.3)" }}>
                            verified
                          </span>
                        ) : (
                          <span className="chip" style={{ marginLeft: 8 }}>unverified</span>
                        )}
                        <div className="small dim" style={{ maxWidth: 420 }}>{p.reputation}</div>
                      </summary>
                      <form action={updatePlatform} style={{ marginTop: 12, display: "grid", gap: 8, maxWidth: 420 }}>
                        <input type="hidden" name="id" value={p.id} />
                        <div className="form-grid">
                          <label className="field">
                            <span>Min. cashout (USD)</span>
                            <input
                              name="minPayout"
                              type="number"
                              step="0.01"
                              min="0"
                              defaultValue={p.minPayoutCents !== null ? (p.minPayoutCents / 100).toFixed(2) : ""}
                              placeholder="unknown"
                            />
                          </label>
                          <label className="field">
                            <span>Notes</span>
                            <input name="notes" type="text" defaultValue={p.notes ?? ""} placeholder="Account / cashout notes" />
                          </label>
                        </div>
                        <label className="small muted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <input type="checkbox" name="verified" defaultChecked={p.verified} style={{ width: "auto" }} />
                          Threshold confirmed on platform
                        </label>
                        <label className="small muted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <input type="checkbox" name="active" defaultChecked={p.active} style={{ width: "auto" }} />
                          Include in active network
                        </label>
                        <button className="btn btn-xs btn-primary" type="submit" style={{ justifySelf: "start" }}>
                          Save provider
                        </button>
                      </form>
                    </details>
                  </td>
                  <td>
                    <span className={`pill ${CATEGORY_TONE[p.category] ?? "dim"}`}>{label(p.category)}</span>
                  </td>
                  <td className="muted small">{p.payoutMethod ?? "—"}</td>
                  <td className="num">{p.minPayoutCents !== null ? usd(p.minPayoutCents) : "varies"}</td>
                  <td className="num" style={{ color: r?.pendingCents ? "#ffd7a1" : undefined }}>{usd(r?.pendingCents ?? 0)}</td>
                  <td className="num" style={{ color: r?.availableCents ? "#9dffcd" : undefined }}>{usd(r?.availableCents ?? 0)}</td>
                  <td className="num dim">{usd(r?.paidCents ?? 0)}</td>
                  <td>
                    <span className={`pill ${p.active ? "neon" : "dim"}`}>{p.active ? "active" : "paused"}</span>
                    {r?.lastCompletion ? (
                      <div className="small dim" style={{ marginTop: 3 }}>{ago(r.lastCompletion)}</div>
                    ) : null}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {p.joinUrl ? (
                      <a className="btn btn-xs btn-ghost" href={p.joinUrl} target="_blank" rel="noreferrer">
                        Open ↗
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </SectionCard>

      <div className="grid g-2 section-gap">
        <SectionCard title="Category coverage" note="Broad eligibility, not a niche">
          <div className="card-pad">
            {categories.map((c) => {
              const count = platforms.filter((p) => p.category === c).length;
              const pct = Math.round((count / platforms.length) * 100);
              return (
                <div key={c} style={{ marginBottom: 12 }}>
                  <div className="meter-row">
                    <span>{label(c)}</span>
                    <span className="num">{count} · {pct}%</span>
                  </div>
                  <div className="bar"><i style={{ width: `${Math.max(4, pct)}%`, opacity: 0.75 }} /></div>
                </div>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard title="Adding providers" note="The registry is extensible by design">
          <div className="card-pad small muted" style={{ lineHeight: 1.8 }}>
            The catalog ships with {platforms.length} providers. To add one, append an entry to
            <code style={{ color: "#bfe9d4" }}> prisma/seed.ts</code> and re-run the seed — or capture
            a listing from any new site through the Field Kit; unknown platforms can be added to the
            seed file in one line.
            <br />
            <br />
            Adapters (feed, API, or portal capture) all write into the same queue, so a new provider
            inherits scoring, ledger, and payout tracking immediately.
          </div>
        </SectionCard>
      </div>
    </>
  );
}
