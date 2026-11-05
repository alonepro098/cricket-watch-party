import { NextRequest, NextResponse } from "next/server";
import { getUserFromRequest } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const userPayload = getUserFromRequest(req);
  if (!userPayload) {
    return NextResponse.json({ authenticated: false, user: null });
  }

  // If user is guest
  if (userPayload.isGuest) {
    return NextResponse.json({
      authenticated: true,
      user: {
        id: userPayload.userId,
        name: userPayload.name,
        role: "VIEWER",
        isGuest: true,
      },
    });
  }

  // Persistent user
  const user = await db.user.findUnique({
    where: { id: userPayload.userId },
  });

  if (!user || user.isBanned) {
    return NextResponse.json({ authenticated: false, user: null });
  }

  return NextResponse.json({
    authenticated: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isGuest: false,
    },
  });
}

