"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { clearSessionCookie, checkPassword, setSessionCookie, requireAuth } from "@/lib/auth";
import { perHour } from "@/lib/format";
import { reconcilePayouts, settleCompletion } from "@/lib/payouts";

function s(fd: FormData, key: string): string {
  return String(fd.get(key) ?? "").trim();
}
function n(fd: FormData, key: string): number | null {
  const v = s(fd, key);
  if (!v) return null;
  const parsed = Number(v.replace(/[$,]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function moneyToCents(fd: FormData, key: string): number {
  const v = n(fd, key);
  return v === null ? 0 : Math.round(v * 100);
}

function revalidateAll() {
  for (const p of [
    "/",
    "/opportunities",
    "/earnings",
    "/payouts",
    "/platforms",
    "/stats",
    "/settings",
  ]) {
    revalidatePath(p);
  }
}

export async function login(_prev: unknown, fd: FormData) {
  const password = s(fd, "password");
  if (!checkPassword(password)) {
    return { error: "Access denied. Check the operator password." };
  }
  await setSessionCookie();
  redirect("/");
}

export async function logout() {
  await clearSessionCookie();
  redirect("/login");
}

export async function addOpportunity(fd: FormData) {
  await requireAuth();
  const platformId = s(fd, "platformId");
  const title = s(fd, "title");
  const rewardCents = moneyToCents(fd, "reward");
  const estMinutes = n(fd, "minutes");
  if (!platformId || !title) return;

  const created = await prisma.opportunity.create({
    data: {
      platformId,
      title,
      rewardCents,
      estMinutes: estMinutes ? Math.round(estMinutes) : null,
      category: s(fd, "category") || null,
      url: s(fd, "url") || null,
      notes: s(fd, "notes") || null,
      source: s(fd, "source") || "manual",
      status: "queued",
      priority: perHour(rewardCents, estMinutes) ?? 0,
      expiresAt: s(fd, "expiresAt") ? new Date(s(fd, "expiresAt")) : null,
    },
    include: { platform: true },
  });

  await prisma.event.create({
    data: {
      kind: "opportunity",
      message: `Queued “${created.title}” on ${created.platform.name} — $${(rewardCents / 100).toFixed(2)}`,
    },
  });
  revalidateAll();
}

export async function updateOpportunityStatus(fd: FormData) {
  await requireAuth();
  const id = s(fd, "id");
  const status = s(fd, "status");
  if (!id || !status) return;

  const opp = await prisma.opportunity.findUnique({ where: { id }, include: { platform: true } });
  if (!opp) return;

  const now = new Date();
  await prisma.opportunity.update({
    where: { id },
    data: {
      status,
      startedAt: status === "in_progress" && !opp.startedAt ? now : opp.startedAt,
      completedAt: status === "completed" ? now : opp.completedAt,
    },
  });

  if (status === "completed") {
    const existing = await prisma.completion.findUnique({ where: { opportunityId: id } });
    if (!existing) {
      await prisma.completion.create({
        data: {
          platformId: opp.platformId,
          opportunityId: opp.id,
          title: opp.title,
          rewardCents: opp.rewardCents,
          minutesSpent: opp.estMinutes,
          status: "pending",
          rewardStatus: "pending",
        },
      });
      await prisma.event.create({
        data: {
          kind: "completion",
          message: `Recorded completion of “${opp.title}” on ${opp.platform.name} — $${(opp.rewardCents / 100).toFixed(2)} pending`,
        },
      });
    }
  }

  if (status !== "completed") {
    await prisma.event.create({
      data: {
        kind: "opportunity",
        message: `${opp.platform.name} opportunity marked ${status.replace(/_/g, " ")} — “${opp.title}”`,
      },
    });
  }
  revalidateAll();
}

export async function deleteOpportunity(fd: FormData) {
  await requireAuth();
  const id = s(fd, "id");
  if (!id) return;
  await prisma.opportunity.delete({ where: { id } }).catch(() => null);
  revalidateAll();
}

export async function logCompletion(fd: FormData) {
  await requireAuth();
  const platformId = s(fd, "platformId");
  const title = s(fd, "title");
  const rewardCents = moneyToCents(fd, "reward");
  const minutes = n(fd, "minutes");
  if (!platformId || !title) return;

  const created = await prisma.completion.create({
    data: {
      platformId,
      title,
      rewardCents,
      minutesSpent: minutes ? Math.round(minutes) : null,
      status: s(fd, "status") || "pending",
      rewardStatus: s(fd, "rewardStatus") || "pending",
      reference: s(fd, "reference") || null,
      notes: s(fd, "notes") || null,
      completedAt: s(fd, "completedAt") ? new Date(s(fd, "completedAt")) : new Date(),
    },
    include: { platform: true },
  });

  await prisma.event.create({
    data: {
      kind: "completion",
      message: `Logged “${created.title}” on ${created.platform.name} — $${(rewardCents / 100).toFixed(2)}`,
    },
  });
  revalidateAll();
}

export async function updateCompletion(fd: FormData) {
  await requireAuth();
  const id = s(fd, "id");
  const action = s(fd, "action");
  if (!id) return;

  const c = await prisma.completion.findUnique({ where: { id }, include: { platform: true } });
  if (!c) return;

  const data: Record<string, unknown> = {};
  let message = "";

  if (action === "approve") {
    data.status = "approved";
    data.rewardStatus = "available";
    data.approvedAt = new Date();
    message = `Reward approved on ${c.platform.name} — “${c.title}” is now available`;
  } else if (action === "reject") {
    data.status = "rejected";
    data.rewardStatus = "rejected";
    message = `Reward rejected on ${c.platform.name} — “${c.title}” removed from earnings`;
  } else if (action === "pending") {
    data.status = "pending";
    data.rewardStatus = "pending";
    message = `“${c.title}” returned to pending on ${c.platform.name}`;
  } else if (action === "paid") {
    await settleCompletion(id);
    await prisma.event.create({
      data: { kind: "payout", message: `Payout confirmed on ${c.platform.name} — “${c.title}” marked paid` },
    });
    revalidateAll();
    return;
  } else if (action === "edit") {
    if (s(fd, "reward")) data.rewardCents = moneyToCents(fd, "reward");
    if (s(fd, "reference")) data.reference = s(fd, "reference");
    if (s(fd, "notes")) data.notes = s(fd, "notes");
    message = `“${c.title}” updated`;
  } else {
    return;
  }

  await prisma.completion.update({ where: { id }, data });
  await prisma.event.create({ data: { kind: "completion", message } });

  // Approvals and rejections can change a batch total: reconcile immediately.
  if ((action === "approve" || action === "reject" || action === "pending") && c.payoutId) {
    await reconcilePayouts({ platformId: c.platformId, source: "completion" });
  } else if (action === "approve") {
    await reconcilePayouts({ platformId: c.platformId, source: "completion" });
  }
  revalidateAll();
}

export async function createPayout(fd: FormData) {
  await requireAuth();
  const platformId = s(fd, "platformId");
  const amountCents = moneyToCents(fd, "amount");
  if (!platformId || amountCents <= 0) return;

  const payout = await prisma.payout.create({
    data: {
      platformId,
      amountCents,
      status: s(fd, "status") || "available",
      method: s(fd, "method") || null,
      destination: s(fd, "destination") || null,
      reference: s(fd, "reference") || null,
      notes: s(fd, "notes") || null,
      requestedAt: s(fd, "status") === "requested" ? new Date() : null,
    },
    include: { platform: true },
  });

  await prisma.event.create({
    data: {
      kind: "payout",
      message: `Payout recorded on ${payout.platform.name} — $${(amountCents / 100).toFixed(2)}`,
    },
  });
  revalidateAll();
}

export async function updatePayout(fd: FormData) {
  await requireAuth();
  const id = s(fd, "id");
  const action = s(fd, "action");
  if (!id) return;

  const payout = await prisma.payout.findUnique({
    where: { id },
    include: { platform: true, completions: true },
  });
  if (!payout) return;

  if (action === "request") {
    await prisma.payout.update({
      where: { id },
      data: { status: "requested", requestedAt: new Date() },
    });
    await prisma.event.create({
      data: {
        kind: "payout",
        message: `Cashout requested on ${payout.platform.name} — $${(payout.amountCents / 100).toFixed(2)}`,
      },
    });
  } else if (action === "paid") {
    const now = new Date();
    await prisma.payout.update({
      where: { id },
      data: {
        status: "paid",
        paidAt: now,
        reference: s(fd, "reference") || payout.reference,
        method: s(fd, "method") || payout.method,
        destination: s(fd, "destination") || payout.destination,
      },
    });
    await prisma.completion.updateMany({
      where: { payoutId: id, status: { not: "rejected" } },
      data: { rewardStatus: "paid", paidAt: now },
    });
    await prisma.event.create({
      data: {
        kind: "payout",
        message: `Payout confirmed on ${payout.platform.name} — $${(payout.amountCents / 100).toFixed(2)} received`,
      },
    });
  } else if (action === "delete") {
    await prisma.completion.updateMany({ where: { payoutId: id }, data: { payoutId: null } });
    await prisma.payout.delete({ where: { id } });
    await prisma.event.create({
      data: { kind: "payout", message: `Payout record removed (${payout.platform.name})` },
    });
    await reconcilePayouts({ platformId: payout.platformId, source: "payout-delete" });
  } else if (action === "edit") {
    await prisma.payout.update({
      where: { id },
      data: {
        amountCents: s(fd, "amount") ? moneyToCents(fd, "amount") : payout.amountCents,
        method: s(fd, "method") || payout.method,
        destination: s(fd, "destination") || payout.destination,
        reference: s(fd, "reference") || payout.reference,
        notes: s(fd, "notes") || payout.notes,
      },
    });
  }
  revalidateAll();
}

export async function saveProfile(fd: FormData) {
  await requireAuth();
  const fullName = s(fd, "fullName");
  const email = s(fd, "email");
  if (!fullName || !email) return;

  const data = {
    fullName,
    firstName: s(fd, "firstName") || fullName.split(" ")[0],
    lastName: s(fd, "lastName") || fullName.split(" ").slice(1).join(" "),
    age: n(fd, "age") ? Math.round(n(fd, "age") as number) : null,
    email,
    phone: s(fd, "phone") || null,
    country: s(fd, "country") || "United States",
    state: s(fd, "state") || null,
    city: s(fd, "city") || null,
    zip: s(fd, "zip") || null,
    gender: s(fd, "gender") || null,
    ethnicity: s(fd, "ethnicity") || null,
    employment: s(fd, "employment") || null,
    education: s(fd, "education") || null,
    householdIncome: s(fd, "householdIncome") || null,
    maritalStatus: s(fd, "maritalStatus") || null,
    children: s(fd, "children") || null,
    homeowner: s(fd, "homeowner") || null,
    industry: s(fd, "industry") || null,
    jobTitle: s(fd, "jobTitle") || null,
  };

  await prisma.profile.upsert({
    where: { id: "primary" },
    create: { id: "primary", ...data },
    update: data,
  });
  await prisma.event.create({ data: { kind: "profile", message: "Respondent profile updated" } });
  revalidateAll();
}

export async function updatePlatform(fd: FormData) {
  await requireAuth();
  const id = s(fd, "id");
  if (!id) return;
  await prisma.platform.update({
    where: { id },
    data: {
      minPayoutCents: s(fd, "minPayout") ? moneyToCents(fd, "minPayout") : null,
      notes: s(fd, "notes") || null,
      active: s(fd, "active") === "on",
      verified: s(fd, "verified") === "on",
    },
  });
  revalidateAll();
}

export async function runSweepNow() {
  await requireAuth();
  const { runTick } = await import("@/lib/tick");
  await runTick("manual");
  revalidateAll();
}

export async function reconcileNow(fd: FormData) {
  await requireAuth();
  const force = s(fd, "force") === "1";
  const platformId = s(fd, "platformId") || undefined;
  const result = await reconcilePayouts({ force, platformId, source: "manual" });
  await prisma.event.create({
    data: {
      kind: "payout",
      message: force
        ? `Forced payout batch — ${result.created} created, ${result.repaired} corrected`
        : `Payout reconcile — ${result.created} created, ${result.repaired} corrected, ${result.removed} removed`,
    },
  });
  revalidateAll();
}
