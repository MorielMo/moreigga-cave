import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { captureToken } from "@/lib/auth";
import { captureScript, prefillScript } from "@/lib/bookmarklets";
import { addOpportunity } from "@/app/actions";
import { SectionCard } from "@/components/ui";
import Bookmarklet from "@/components/Bookmarklet";

export const dynamic = "force-dynamic";

function guessPlatformSlug(raw: string, platforms: { slug: string; name: string }[]): string {
  const q = raw.toLowerCase().replace(/^www\./, "");
  if (!q) return "";
  const exact = platforms.find((p) => p.slug === q);
  if (exact) return exact.slug;
  const partial = platforms.find((p) => q.includes(p.slug) || p.slug.includes(q.split(".")[0]));
  if (partial) return partial.slug;
  const named = platforms.find((p) => q.includes(p.name.toLowerCase().split(" ")[0]));
  return named?.slug ?? "";
}

export default async function CapturePage({
  searchParams,
}: {
  searchParams: Promise<{ platform?: string; title?: string; url?: string }>;
}) {
  const [params, h, platforms] = await Promise.all([
    searchParams,
    headers(),
    prisma.platform.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);

  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const base = `${proto}://${host}`;
  const token = captureToken();

  const guessed = guessPlatformSlug(params.platform ?? "", platforms);
  const preselected = platforms.find((p) => p.slug === guessed)?.id ?? "";
  const hasCapture = Boolean(params.title || params.url);

  return (
    <>
      <header className="topbar">
        <div>
          <div className="eyebrow">Network · 07</div>
          <h1 className="page-title">Field Kit</h1>
          <p className="page-sub">
            Two bookmarklets. One captures a survey listing from any platform page into the queue.
            The other fills your saved respondent profile into the form in front of you.
          </p>
        </div>
        <div className="topbar-right">
          <span className="pill neon">token armed</span>
        </div>
      </header>

      <div className="grid g-2">
        <SectionCard title="Capture listing" note="From any survey page → straight into the queue">
          <div className="card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Bookmarklet
              label="Capture to Cave"
              code={captureScript(base)}
              hint="Drag this onto your bookmarks bar. On a survey page, click it — the title, URL, and platform are read automatically and opened in a capture form."
            />
            <div className="small muted">
              Works on any site because it reads the page you are already on. No credentials, no
              automation flags, no site-specific scripting.
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Prefill profile" note="Fills your saved respondent details into the open form">
          <div className="card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Bookmarklet
              label="Prefill from Cave"
              code={prefillScript(base, token)}
              hint="Turns green outlines on every field it touched. Review the answers, then submit the survey normally."
            />
            <div className="small muted">
              Matches by field name, label, placeholder, and autocomplete — first name, last name,
              email, age, ZIP, city, state, income, employment, education, gender, ethnicity, and more.
            </div>
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title={hasCapture ? "Captured listing" : "Capture form"}
        note={hasCapture ? "Read from the page you were on — adjust anything before queueing" : "Or enter a listing by hand"}
        bodyClass=""
      >
        <form action={addOpportunity} style={{ padding: "6px 20px 22px" }}>
          <input type="hidden" name="source" value={hasCapture ? "capture" : "manual"} />
          <div className="form-grid">
            <label className="field">
              <span>Platform</span>
              <select name="platformId" required defaultValue={preselected}>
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
              <input name="title" type="text" required defaultValue={params.title ?? ""} placeholder="Study name" />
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
              <input name="url" type="text" defaultValue={params.url ?? ""} placeholder="https://…" />
            </label>
            <label className="field">
              <span>Expires</span>
              <input name="expiresAt" type="datetime-local" />
            </label>
          </div>
          <button className="btn btn-primary" type="submit" style={{ marginTop: 14 }}>
            Queue it
          </button>
        </form>
      </SectionCard>

      <div className="grid g-2 section-gap">
        <SectionCard title="Loop" note="How a shift runs">
          <div className="card-pad small muted" style={{ lineHeight: 1.9 }}>
            <strong style={{ color: "#dbe8ff" }}>1.</strong> Open a platform from the registry.
            <br />
            <strong style={{ color: "#dbe8ff" }}>2.</strong> Click <em>Capture to Cave</em> on a study
            you want — it lands in the queue scored by value per hour.
            <br />
            <strong style={{ color: "#dbe8ff" }}>3.</strong> Start the study, click{" "}
            <em>Prefill from Cave</em>, and complete it.
            <br />
            <strong style={{ color: "#dbe8ff" }}>4.</strong> Mark it complete in the queue. The reward
            enters the ledger as <em>pending</em>.
            <br />
            <strong style={{ color: "#dbe8ff" }}>5.</strong> Approve it when the platform confirms, then
            claim in the payout bay when it crosses the threshold.
          </div>
        </SectionCard>

        <SectionCard title="Token & feed" note="Optional automation hooks">
          <div className="card-pad small muted" style={{ lineHeight: 1.9 }}>
            Capture token: <code style={{ color: "#bfe9d4" }}>{token.slice(0, 12)}…</code>
            <br />
            Profile endpoint: <code style={{ color: "#bfe9d4" }}>/api/profile/public?token=…</code>
            <br />
            <br />
            The scheduled sweep runs every 15 minutes, expires stale listings, re-scores the queue, and
            promotes approved balances that crossed a platform threshold. Add{" "}
            <code style={{ color: "#bfe9d4" }}>OPPORTUNITY_FEED_URL</code> to pull listings from a JSON
            feed automatically.
          </div>
        </SectionCard>
      </div>
    </>
  );
}
