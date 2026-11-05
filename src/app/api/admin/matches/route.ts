import { NextRequest, NextResponse } from "next/server";
import { getUserFromRequest } from "@/lib/auth";
import { fetchCricketMatches } from "@/lib/cricket-api";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const user = getUserFromRequest(req);
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
  }

  try {
    const matches = await fetchCricketMatches();
    return NextResponse.json({ matches });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch cricket schedule" }, { status: 500 });
  }
}

