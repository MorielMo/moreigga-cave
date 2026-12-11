import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type Row = {
  slug: string;
  name: string;
  category: string;
  payoutMethod: string;
  minPayoutCents: number | null;
  reputation: string;
  joinUrl: string;
  verified?: boolean;
  notes?: string;
};

const PLATFORMS: Row[] = [
  {
    slug: "prolific",
    name: "Prolific",
    category: "survey",
    payoutMethod: "PayPal / bank transfer",
    minPayoutCents: 800,
    reputation: "Academic panel. Low screenout rate, one study at a time, fast cashout.",
    joinUrl: "https://www.prolific.com/",
    verified: true,
    notes: "Cashout minimum is set in GBP (£6) and converts at payout.",
  },
  {
    slug: "cloudresearch",
    name: "CloudResearch Connect",
    category: "survey",
    payoutMethod: "PayPal",
    minPayoutCents: 500,
    reputation: "Academic and market-research studies with instant PayPal cashout at threshold.",
    joinUrl: "https://www.cloudresearch.com/",
    notes: "Confirm current cashout threshold in your account.",
  },
  {
    slug: "mturk",
    name: "Amazon MTurk",
    category: "microtask",
    payoutMethod: "Amazon Payments / bank",
    minPayoutCents: 100,
    reputation: "Enormous supply of HITs. Effective hourly rate varies enormously by requester.",
    joinUrl: "https://worker.mturk.com/",
    verified: true,
  },
  {
    slug: "survey-junkie",
    name: "Survey Junkie",
    category: "survey",
    payoutMethod: "PayPal / gift cards",
    minPayoutCents: 500,
    reputation: "High invite volume. Frequent screenouts, 100 points = $1.",
    joinUrl: "https://www.surveyjunkie.com/",
    verified: true,
  },
  {
    slug: "swagbucks",
    name: "Swagbucks",
    category: "survey",
    payoutMethod: "PayPal / gift cards",
    minPayoutCents: 500,
    reputation: "Mixed-quality survey wall plus offers. SB points; thresholds vary by reward.",
    joinUrl: "https://www.swagbucks.com/",
    verified: true,
  },
  {
    slug: "branded-surveys",
    name: "Branded Surveys",
    category: "survey",
    payoutMethod: "PayPal / gift cards",
    minPayoutCents: 500,
    reputation: "500 points = $5. Daily poll bonus and screenout points.",
    joinUrl: "https://surveys.gobranded.com/",
    verified: true,
  },
  {
    slug: "prime-opinion",
    name: "Prime Opinion",
    category: "survey",
    payoutMethod: "PayPal / gift cards",
    minPayoutCents: 500,
    reputation: "Frequent invites, quick payouts, partial compensation on screenouts.",
    joinUrl: "https://primeopinion.com/",
  },
  {
    slug: "toluna",
    name: "Toluna",
    category: "survey",
    payoutMethod: "Gift cards / PayPal",
    minPayoutCents: null,
    reputation: "Long-running panel with a points economy and a high screenout rate.",
    joinUrl: "https://www.toluna.com/",
  },
  {
    slug: "yougov",
    name: "YouGov",
    category: "panel",
    payoutMethod: "PayPal / gift cards",
    minPayoutCents: null,
    reputation: "Political and consumer polling. Low frequency, higher-value studies.",
    joinUrl: "https://today.yougov.com/",
  },
  {
    slug: "ipsos-isay",
    name: "Ipsos iSay",
    category: "panel",
    payoutMethod: "PayPal / gift cards",
    minPayoutCents: null,
    reputation: "Established global panel. Slower reward cadence, steady invites.",
    joinUrl: "https://www.ipsosisay.com/",
  },
  {
    slug: "lifepoints",
    name: "LifePoints",
    category: "survey",
    payoutMethod: "PayPal / gift cards",
    minPayoutCents: null,
    reputation: "Points-based panel with frequent survey invitations.",
    joinUrl: "https://www.lifepointspanel.com/",
  },
  {
    slug: "opinion-outpost",
    name: "Opinion Outpost",
    category: "survey",
    payoutMethod: "PayPal / gift cards",
    minPayoutCents: null,
    reputation: "Long-standing panel, points economy, moderate invite volume.",
    joinUrl: "https://www.opinionoutpost.com/",
  },
  {
    slug: "e-rewards",
    name: "E-Rewards",
    category: "panel",
    payoutMethod: "Gift cards / airline miles",
    minPayoutCents: null,
    reputation: "Invite-driven. Rewards are mostly vouchers and loyalty currency.",
    joinUrl: "https://www.e-rewards.com/",
  },
  {
    slug: "pinecone-research",
    name: "Pinecone Research",
    category: "panel",
    payoutMethod: "PayPal / check",
    minPayoutCents: 300,
    reputation: "Invite-only panel, ~$3 per completed survey, low screenout rate.",
    joinUrl: "https://www.pineconeresearch.com/",
  },
  {
    slug: "paidviewpoint",
    name: "PaidViewpoint",
    category: "survey",
    payoutMethod: "PayPal",
    minPayoutCents: 1000,
    reputation: "Short paid polls. A trust score unlocks higher-paying work.",
    joinUrl: "https://paidviewpoint.com/",
  },
  {
    slug: "inboxdollars",
    name: "InboxDollars",
    category: "survey",
    payoutMethod: "PayPal / check",
    minPayoutCents: 1500,
    reputation: "Surveys plus offers and videos. Cashout threshold is comparatively high.",
    joinUrl: "https://www.inboxdollars.com/",
  },
  {
    slug: "prizerebel",
    name: "PrizeRebel",
    category: "survey",
    payoutMethod: "PayPal / gift cards",
    minPayoutCents: 200,
    reputation: "Rewards aggregator with several survey walls and low redemption minimums.",
    joinUrl: "https://www.prizerebel.com/",
  },
  {
    slug: "freecash",
    name: "Freecash",
    category: "survey",
    payoutMethod: "Crypto / PayPal / gift cards",
    minPayoutCents: 500,
    reputation: "Aggregator across surveys and offer walls. Rate quality depends on the offer source.",
    joinUrl: "https://freecash.com/",
  },
  {
    slug: "grabpoints",
    name: "GrabPoints",
    category: "survey",
    payoutMethod: "PayPal / gift cards / crypto",
    minPayoutCents: 300,
    reputation: "Survey walls and offers with a low redemption floor.",
    joinUrl: "https://grabpoints.com/",
  },
  {
    slug: "attapoll",
    name: "AttaPoll",
    category: "survey",
    payoutMethod: "PayPal",
    minPayoutCents: null,
    reputation: "Mobile-first survey app with short screeners.",
    joinUrl: "https://attapoll.app/",
  },
  {
    slug: "clickworker",
    name: "Clickworker",
    category: "microtask",
    payoutMethod: "PayPal / bank",
    minPayoutCents: null,
    reputation: "Microtasks and UHRS work. Good filler between survey invites.",
    joinUrl: "https://www.clickworker.com/",
  },
  {
    slug: "microworkers",
    name: "Microworkers",
    category: "microtask",
    payoutMethod: "PayPal / crypto",
    minPayoutCents: null,
    reputation: "Small paid jobs. Quality and payouts vary by employer.",
    joinUrl: "https://www.microworkers.com/",
  },
  {
    slug: "usertesting",
    name: "UserTesting",
    category: "testing",
    payoutMethod: "PayPal",
    minPayoutCents: 0,
    reputation: "$10 per 20-minute unmoderated test, paid about 7 days after approval.",
    joinUrl: "https://www.usertesting.com/get-paid-to-test",
    verified: true,
  },
  {
    slug: "userlytics",
    name: "Userlytics",
    category: "testing",
    payoutMethod: "PayPal",
    minPayoutCents: null,
    reputation: "Usability tests ranging from a few dollars to $90+ for longer sessions.",
    joinUrl: "https://www.userlytics.com/",
  },
  {
    slug: "trymyui",
    name: "TryMyUI",
    category: "testing",
    payoutMethod: "PayPal",
    minPayoutCents: 1000,
    reputation: "$10 per standard test, paid via PayPal.",
    joinUrl: "https://www.trymyui.com/",
  },
  {
    slug: "testable",
    name: "Testable",
    category: "testing",
    payoutMethod: "PayPal",
    minPayoutCents: null,
    reputation: "Moderated and unmoderated studies with per-test pay.",
    joinUrl: "https://www.testable.org/",
  },
  {
    slug: "lyssna",
    name: "Lyssna",
    category: "testing",
    payoutMethod: "PayPal",
    minPayoutCents: null,
    reputation: "Short usability and preference tests. Small rewards, high volume.",
    joinUrl: "https://www.lyssna.com/",
  },
  {
    slug: "respondent",
    name: "Respondent",
    category: "testing",
    payoutMethod: "PayPal",
    minPayoutCents: null,
    reputation: "High-value B2B and consumer interviews, typically $50–$200+ per study.",
    joinUrl: "https://www.respondent.io/",
    verified: true,
  },
  {
    slug: "streetbees",
    name: "Streetbees",
    category: "diary",
    payoutMethod: "PayPal",
    minPayoutCents: null,
    reputation: "Photo, video, and diary tasks about products and shopping.",
    joinUrl: "https://www.streetbees.com/",
  },
  {
    slug: "field-agent",
    name: "Field Agent",
    category: "microtask",
    payoutMethod: "PayPal",
    minPayoutCents: null,
    reputation: "In-store audits and photo tasks, paid per completed job.",
    joinUrl: "https://www.fieldagent.net/",
  },
];

async function main() {
  for (const p of PLATFORMS) {
    await prisma.platform.upsert({
      where: { slug: p.slug },
      create: {
        slug: p.slug,
        name: p.name,
        category: p.category,
        payoutMethod: p.payoutMethod,
        minPayoutCents: p.minPayoutCents,
        reputation: p.reputation,
        joinUrl: p.joinUrl,
        verified: p.verified ?? false,
        notes: p.notes ?? null,
      },
      update: {
        name: p.name,
        category: p.category,
        payoutMethod: p.payoutMethod,
        minPayoutCents: p.minPayoutCents,
        reputation: p.reputation,
        joinUrl: p.joinUrl,
      },
    });
  }

  const profile = await prisma.profile.findUnique({ where: { id: "primary" } });
  if (!profile) {
    await prisma.profile.create({
      data: {
        id: "primary",
        fullName: "Moriel Malki",
        firstName: "Moriel",
        lastName: "Malki",
        age: 18,
        email: "yelldell298@outlook.com",
        country: "United States",
        city: "Austin",
        state: "TX",
        zip: "78701",
        gender: "Male",
        ethnicity: "White / Caucasian",
        employment: "Student",
        education: "High school graduate",
        householdIncome: "$40,000 – $59,999",
        maritalStatus: "Single",
        children: "None",
        homeowner: "Rent",
        industry: "Student",
        jobTitle: "Student",
      },
    });
  }

  await prisma.event.create({
    data: {
      kind: "system",
      message: `Platform catalog seeded with ${PLATFORMS.length} providers.`,
    },
  });

  console.log(`Seeded ${PLATFORMS.length} platforms.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
