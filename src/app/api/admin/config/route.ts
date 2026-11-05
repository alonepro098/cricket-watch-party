import { NextRequest, NextResponse } from "next/server";
import { getUserFromRequest } from "@/lib/auth";
import { getCricketApiKey, setCricketApiKey } from "@/lib/cricket-api";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const user = getUserFromRequest(req);
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
  }

  const apiKey = await getCricketApiKey();
  return NextResponse.json({
    apiKey,
    hasApiKey: !!apiKey && apiKey.length > 0,
  });
}

export async function POST(req: NextRequest) {
  const user = getUserFromRequest(req);
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
  }

  try {
    const { apiKey } = await req.json();
    if (typeof apiKey !== "string") {
      return NextResponse.json({ error: "Invalid API key format" }, { status: 400 });
    }

    await setCricketApiKey(apiKey.trim());
    return NextResponse.json({ success: true, message: "Cricket match API key successfully updated." });
  } catch (error) {
    return NextResponse.json({ error: "Failed to update configuration" }, { status: 500 });
  }
}

