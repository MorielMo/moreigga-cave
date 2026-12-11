import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyCaptureToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  if (!verifyCaptureToken(token)) {
    return NextResponse.json({ ok: false, error: "bad token" }, { status: 401, headers: CORS });
  }
  const profile = await prisma.profile.findUnique({ where: { id: "primary" } });
  if (!profile) {
    return NextResponse.json({ ok: false, error: "no profile" }, { status: 404, headers: CORS });
  }
  return NextResponse.json(
    {
      ok: true,
      profile: {
        fullName: profile.fullName,
        firstName: profile.firstName,
        lastName: profile.lastName,
        age: profile.age,
        email: profile.email,
        phone: profile.phone,
        country: profile.country,
        state: profile.state,
        city: profile.city,
        zip: profile.zip,
        gender: profile.gender,
        ethnicity: profile.ethnicity,
        employment: profile.employment,
        education: profile.education,
        householdIncome: profile.householdIncome,
        maritalStatus: profile.maritalStatus,
        children: profile.children,
        homeowner: profile.homeowner,
        industry: profile.industry,
        jobTitle: profile.jobTitle,
      },
    },
    { headers: CORS }
  );
}
