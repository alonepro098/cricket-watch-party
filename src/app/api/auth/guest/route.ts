import { NextRequest, NextResponse } from "next/server";
import { createGuestSession, TOKEN_NAME } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const { name } = await req.json();
    const guestName = (name && name.trim()) || `CricketFan_${Math.floor(100 + Math.random() * 900)}`;

    const { token, user } = createGuestSession(guestName);

    const response = NextResponse.json({
      success: true,
      user,
    });

    response.cookies.set(TOKEN_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24, // 24 hours
    });

    return response;
  } catch (error) {
    return NextResponse.json({ error: "Failed to create guest session" }, { status: 500 });
  }
}

