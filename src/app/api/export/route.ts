import { prisma } from "@/lib/db";
import { isAuthed } from "@/lib/auth";

export const dynamic = "force-dynamic";

function csv(rows: (string | number | null | undefined)[][]): string {
  return rows
    .map((r) =>
      r
        .map((v) => {
          const s = v === null || v === undefined ? "" : String(v);
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(",")
    )
    .join("\r\n");
}

export async function GET(req: Request) {
  if (!(await isAuthed())) {
    return new Response("Unauthorized", { status: 401 });
  }

  const type = new URL(req.url).searchParams.get("type") ?? "completions";
  const stamp = new Date().toISOString().slice(0, 10);

  if (type === "payouts") {
    const payouts = await prisma.payout.findMany({
      include: { platform: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    });
    const body = csv([
      ["platform", "amount_usd", "status", "method", "destination", "requested_at", "paid_at", "reference"],
      ...payouts.map((p) => [
        p.platform.name,
        (p.amountCents / 100).toFixed(2),
        p.status,
        p.method,
        p.destination,
        p.requestedAt?.toISOString(),
        p.paidAt?.toISOString(),
        p.reference,
      ]),
    ]);
    return new Response(body, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="moreigga-payouts-${stamp}.csv"`,
      },
    });
  }

  const completions = await prisma.completion.findMany({
    include: { platform: { select: { name: true } } },
    orderBy: { completedAt: "desc" },
  });
  const body = csv([
    ["platform", "title", "completed_at", "minutes", "reward_usd", "approval", "funds", "reference"],
    ...completions.map((c) => [
      c.platform.name,
      c.title,
      c.completedAt.toISOString(),
      c.minutesSpent,
      (c.rewardCents / 100).toFixed(2),
      c.status,
      c.rewardStatus,
      c.reference,
    ]),
  ]);
  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="moreigga-completions-${stamp}.csv"`,
    },
  });
}
