import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import { comparePassword, getUserFromRequest } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params;
    const inviteCode = decodeURIComponent(code || "").trim().toUpperCase();

    console.log("url code:", inviteCode);

    if (!inviteCode) {
      return NextResponse.json({ error: "Invite code is missing" }, { status: 400 });
    }

    let room = null;
    try {
      room = await prisma.room.findUnique({
        where: { inviteCode },
        include: { host: { select: { id: true, name: true, email: true } } },
      });
    } catch (err) {
      console.warn("Prisma room lookup error, falling back to db:", err);
    }

    if (!room) {
      room = await db.room.findUnique({
        where: { inviteCode },
      });
    }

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
        streamUrl: (!room.streamUrl || room.streamUrl.includes("BigBuckBunny"))
          ? "https://www.youtube.com/embed/gU74mNz64VU"
          : room.streamUrl,
        streamType: (!room.streamUrl || room.streamUrl.includes("BigBuckBunny"))
          ? "YOUTUBE"
          : room.streamType,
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
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params;
    const inviteCode = decodeURIComponent(code || "").trim().toUpperCase();

    const { password } = await req.json();

    let room = null;
    try {
      room = await prisma.room.findUnique({ where: { inviteCode } });
    } catch {
      room = await db.room.findUnique({ where: { inviteCode } });
    }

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
