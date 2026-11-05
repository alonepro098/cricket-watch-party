import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { comparePassword, getUserFromRequest } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> | { code: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(context.params);
    const rawCode = resolvedParams?.code || "";
    const inviteCode = decodeURIComponent(rawCode).trim().toUpperCase();

    console.log("url code:", inviteCode);

    if (!inviteCode) {
      return NextResponse.json({ error: "Invite code is missing" }, { status: 400 });
    }

    const room = await db.room.findUnique({
      where: { inviteCode },
    });

    console.log("room:", room ? { id: room.id, inviteCode: room.inviteCode, title: room.title } : null);

    if (!room) {
      return NextResponse.json({ error: "Cricket Watch Party room not found" }, { status: 404 });
    }

    const userPayload = getUserFromRequest(req);
    const isHost = userPayload?.userId === room.hostId || userPayload?.role === "ADMIN";

    // Recent chat messages
    const messages = await db.message.findMany({
      where: { roomId: room.id },
      take: 50,
    });

    return NextResponse.json({
      room: {
        id: room.id,
        title: room.title,
        teams: room.teams,
        matchTime: room.matchTime,
        inviteCode: room.inviteCode,
        isLocked: room.isLocked,
        hasPassword: !!room.passwordHash,
        streamUrl: room.streamUrl,
        streamType: room.streamType,
        allowVoice: room.allowVoice,
        allowCamera: room.allowCamera,
        hostId: room.hostId,
        host: (room as any).host,
      },
      isHost,
      messages,
    });
  } catch (error) {
    console.error("Get room error:", error);
    return NextResponse.json({ error: "Failed to load room details" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> | { code: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(context.params);
    const rawCode = resolvedParams?.code || "";
    const inviteCode = decodeURIComponent(rawCode).trim().toUpperCase();

    const { password } = await req.json();

    const room = await db.room.findUnique({
      where: { inviteCode },
    });

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    if (!room.passwordHash) {
      return NextResponse.json({ verified: true });
    }

    if (!password) {
      return NextResponse.json({ error: "Room password is required" }, { status: 401 });
    }

    const isValid = await comparePassword(password, room.passwordHash);
    if (!isValid) {
      return NextResponse.json({ error: "Incorrect room password" }, { status: 401 });
    }

    return NextResponse.json({ verified: true });
  } catch (error) {
    return NextResponse.json({ error: "Password verification failed" }, { status: 500 });
  }
}
