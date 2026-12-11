import { prisma } from "./db";
import { usd } from "./format";

export type ReconcileResult = {
  created: number;
  repaired: number;
  removed: number;
  skipped: { platform: string; reason: string }[];
  notes: string[];
};

/**
 * Single source of truth for payout batching.
 *
 * Rules:
 *  - Only approved, non-rejected rewards with no batch are eligible.
 *  - A batch is created when the eligible total meets the platform minimum,
 *    or when `force` is set (operator explicitly claims below threshold).
 *  - An open batch's amount is always the sum of its attached rewards, so
 *    approvals/rejections can never leave a batch overstated.
 *  - Empty or fully rejected batches are removed.
 */
export async function reconcilePayouts(opts?: {
  force?: boolean;
  platformId?: string;
  source?: string;
}): Promise<ReconcileResult> {
  const force = opts?.force ?? false;
  const result: ReconcileResult = {
    created: 0,
    repaired: 0,
    removed: 0,
    skipped: [],
    notes: [],
  };

  const platforms = await prisma.platform.findMany({
    where: opts?.platformId ? { id: opts.platformId } : { active: true },
  });

  for (const p of platforms) {
    // 1. Repair any existing open batch first.
    const open = await prisma.payout.findFirst({
      where: { platformId: p.id, status: { in: ["available", "requested"] } },
      include: { completions: true },
    });

    if (open) {
      const live = open.completions.filter(
        (c) => c.status !== "rejected" && c.rewardStatus !== "rejected"
      );
      const total = live.reduce((a, c) => a + c.rewardCents, 0);

      if (open.status === "available") {
        if (live.length === 0 || total === 0) {
          await prisma.completion.updateMany({
            where: { payoutId: open.id },
            data: { payoutId: null },
          });
          await prisma.payout.delete({ where: { id: open.id } });
          result.removed += 1;
          result.notes.push(`${p.name}: empty batch removed`);
        } else if (total !== open.amountCents) {
          await prisma.payout.update({
            where: { id: open.id },
            data: { amountCents: total },
          });
          result.repaired += 1;
          result.notes.push(`${p.name}: batch corrected to ${usd(total)}`);
        }
      }
      // An open batch exists — do not stack a second one on top of it.
      if (open.status === "requested") {
        const awaiting = await prisma.completion.count({
          where: { platformId: p.id, status: "approved", rewardStatus: "available", payoutId: null },
        });
        if (awaiting > 0) {
          result.notes.push(`${p.name}: ${awaiting} reward(s) awaiting the open cashout to settle`);
        }
      }
      continue;
    }

    // 2. Build a new batch from loose approved rewards.
    const loose = await prisma.completion.findMany({
      where: {
        platformId: p.id,
        status: "approved",
        rewardStatus: "available",
        payoutId: null,
      },
    });
    if (!loose.length) continue;

    const total = loose.reduce((a, c) => a + c.rewardCents, 0);
    const threshold = p.minPayoutCents ?? 0;

    if (!force && total < threshold) {
      result.skipped.push({
        platform: p.name,
        reason: `${usd(total)} of ${usd(threshold)} required`,
      });
      continue;
    }

    const created = await prisma.$transaction(
      async (tx) => {
        const again = await tx.payout.findFirst({
          where: { platformId: p.id, status: { in: ["available", "requested"] } },
          select: { id: true },
        });
        if (again) return null;

        const payout = await tx.payout.create({
          data: {
            platformId: p.id,
            amountCents: total,
            status: "available",
            method: p.payoutMethod,
            notes: `${force ? "Forced" : "Threshold"} batch of ${loose.length} approved reward(s). Claim via ${p.name}.`,
          },
        });
        await tx.completion.updateMany({
          where: { id: { in: loose.map((c) => c.id) } },
          data: { payoutId: payout.id },
        });
        return payout;
      },
      { isolationLevel: "Serializable" }
    );

    if (created) {
      result.created += 1;
      result.notes.push(`${p.name}: ${usd(total)} ready to claim`);
      await prisma.event.create({
        data: {
          kind: "payout",
          message: `${p.name} — ${usd(total)} ready to claim (${force ? "forced" : `threshold ${usd(threshold)} met`})`,
        },
      });
    }
  }

  if (result.created || result.repaired || result.removed) {
    await prisma.event.create({
      data: {
        kind: "payout",
        message: `Payout reconciliation (${opts?.source ?? "manual"}) — ${result.created} created · ${result.repaired} corrected · ${result.removed} removed`,
      },
    });
  }

  return result;
}

/**
 * Settling a single reward without a batch: attach it to the open batch if one
 * exists, otherwise create a settled payout record so the payout bay and the
 * earnings ledger always agree.
 */
export async function settleCompletion(completionId: string) {
  const c = await prisma.completion.findUnique({
    where: { id: completionId },
    include: { platform: true },
  });
  if (!c) return;

  const now = new Date();

  if (c.payoutId) {
    const batch = await prisma.payout.findUnique({
      where: { id: c.payoutId },
      include: { completions: true },
    });
    if (batch) {
      if (batch.status !== "paid") {
        const live = batch.completions.filter(
          (x) => x.status !== "rejected" && x.rewardStatus !== "rejected"
        );
        const total = live.reduce((a, x) => a + x.rewardCents, 0) || batch.amountCents;
        await prisma.payout.update({
          where: { id: batch.id },
          data: {
            status: "paid",
            paidAt: now,
            amountCents: total,
            requestedAt: batch.requestedAt ?? now,
          },
        });
      }
      await prisma.completion.updateMany({
        where: { payoutId: batch.id, status: { not: "rejected" } },
        data: { rewardStatus: "paid", paidAt: now },
      });
      return;
    }
  }

  const payout = await prisma.payout.create({
    data: {
      platformId: c.platformId,
      amountCents: c.rewardCents,
      status: "paid",
      method: c.platform?.payoutMethod ?? null,
      requestedAt: now,
      paidAt: now,
      notes: `Single reward settled manually — ${c.title}`,
    },
  });
  await prisma.completion.update({
    where: { id: c.id },
    data: { payoutId: payout.id, rewardStatus: "paid", paidAt: now },
  });
}

export type HealthCheck = {
  key: string;
  label: string;
  ok: boolean;
  detail: string;
  severity: "blocker" | "warning" | "info";
};

export async function payoutHealth() {
  const [platforms, completions, payouts, batches, lastSweep, orphans] = await Promise.all([
    prisma.platform.count({ where: { active: true } }),
    prisma.completion.findMany(),
    prisma.payout.findMany({ include: { completions: true } }),
    prisma.payout.findMany({
      where: { status: { in: ["available", "requested"] } },
      include: { completions: true, platform: true },
    }),
    prisma.event.findFirst({ where: { kind: "sweep" }, orderBy: { createdAt: "desc" } }),
    prisma.opportunity.count({ where: { status: "completed", completion: null } }),
  ]);

  const approved = completions.filter((c) => c.status === "approved" && c.rewardStatus !== "rejected");
  const available = approved.filter((c) => c.rewardStatus === "available");
  const unbatched = available.filter((c) => !c.payoutId);
  const mismatched = batches.filter((b) => {
    const sum = b.completions
      .filter((c) => c.status !== "rejected" && c.rewardStatus !== "rejected")
      .reduce((a, c) => a + c.rewardCents, 0);
    return sum !== b.amountCents;
  });
  const emptyBatches = batches.filter((b) => b.completions.length === 0);
  const staleRequested = batches.filter(
    (b) => b.status === "requested" && b.requestedAt && Date.now() - +b.requestedAt > 14 * 86400000
  );
  const paidNotStamped = completions.filter(
    (c) => c.payoutId && payouts.find((p) => p.id === c.payoutId)?.status === "paid" && c.rewardStatus !== "paid"
  );
  const noThreshold = platforms
    ? await prisma.platform.count({ where: { active: true, minPayoutCents: null } })
    : 0;

  const checks: HealthCheck[] = [
    {
      key: "platforms",
      label: "Platform registry",
      ok: platforms > 0,
      detail: platforms > 0 ? `${platforms} active providers` : "No active platforms — run the seed",
      severity: "blocker",
    },
    {
      key: "sweep",
      label: "Scheduled sweep",
      ok: Boolean(lastSweep),
      detail: lastSweep
        ? `Last pass ${new Date(lastSweep.createdAt).toLocaleString("en-US")}`
        : "Never run — trigger /api/cron/tick or press Reconcile",
      severity: "warning",
    },
    {
      key: "orphans",
      label: "Completed listings missing a ledger entry",
      ok: orphans === 0,
      detail: orphans === 0 ? "Ledger and queue agree" : `${orphans} listing(s) marked complete with no reward recorded`,
      severity: "blocker",
    },
    {
      key: "mismatch",
      label: "Batch amounts match attached rewards",
      ok: mismatched.length === 0,
      detail: mismatched.length === 0
        ? "All batch totals reconcile"
        : mismatched.map((b) => b.platform.name).join(", "),
      severity: "blocker",
    },
    {
      key: "empty",
      label: "No empty batches",
      ok: emptyBatches.length === 0,
      detail: emptyBatches.length === 0 ? "Clean" : `${emptyBatches.length} batch(es) with no rewards`,
      severity: "warning",
    },
    {
      key: "unbatched",
      label: "Approved rewards are batched",
      ok: unbatched.length === 0,
      detail:
        unbatched.length === 0
          ? "Every approved reward has a home"
          : `${unbatched.length} approved reward(s) worth ${usd(
              unbatched.reduce((a, c) => a + c.rewardCents, 0)
            )} not yet batched (below threshold or awaiting reconcile)`,
      severity: "warning",
    },
    {
      key: "stale",
      label: "No overdue cashouts",
      ok: staleRequested.length === 0,
      detail:
        staleRequested.length === 0
          ? "All requests under 14 days"
          : staleRequested.map((b) => b.platform.name).join(", "),
      severity: "warning",
    },
    {
      key: "paidstamp",
      label: "Paid batches stamped on rewards",
      ok: paidNotStamped.length === 0,
      detail: paidNotStamped.length === 0 ? "Consistent" : `${paidNotStamped.length} reward(s) out of sync`,
      severity: "blocker",
    },
    {
      key: "threshold",
      label: "Cashout minimums configured",
      ok: noThreshold === 0,
      detail:
        noThreshold === 0
          ? "Every active provider has a known minimum"
          : `${noThreshold} provider(s) marked “varies” — batches form immediately for those`,
      severity: "info",
    },
  ];

  return {
    checks,
    counts: {
      completions: completions.length,
      approved: approved.length,
      available: available.length,
      unbatchedValue: unbatched.reduce((a, c) => a + c.rewardCents, 0),
      batches: batches.length,
      blocked: checks.filter((c) => !c.ok && c.severity === "blocker").length,
      warnings: checks.filter((c) => !c.ok && c.severity === "warning").length,
    },
  };
}
