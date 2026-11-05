import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> | { code: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(context.params);
    const rawCode = resolvedParams?.code || "";
    const inviteCode = decodeURIComponent(rawCode).trim().toUpperCase();

    const room = await db.room.findUnique({ where: { inviteCode } });
    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const since = searchParams.get("since");

    let messages = await db.message.findMany({
      where: { roomId: room.id },
      take: 60,
    });

    if (since) {
      const sinceDate = new Date(since).getTime();
      messages = messages.filter((m: any) => new Date(m.createdAt).getTime() > sinceDate);
    }

    return NextResponse.json({
      messages: messages.map((m: any) => ({
        id: m.id,
        roomId: m.roomId,
        userId: m.userId,
        senderName: m.senderName,
        content: m.content,
        createdAt: m.createdAt,
        isHost: m.userId === room.hostId,
      })),
    });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch messages" }, { status: 500 });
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

    const room = await db.room.findUnique({ where: { inviteCode } });
    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const userPayload = getUserFromRequest(req);
    const { content, senderName, userId } = await req.json();

    if (!content || !content.trim()) {
      return NextResponse.json({ error: "Message content cannot be empty" }, { status: 400 });
    }

    const cleanContent = content.trim().slice(0, 500);
    const name = senderName || userPayload?.name || "Cricket Fan";
    const uid = userId || userPayload?.userId || null;

    const message = await db.message.create({
      data: {
        roomId: room.id,
        userId: uid,
        senderName: name,
        content: cleanContent,
      },
    });

    return NextResponse.json({
      success: true,
      message: {
        id: message.id,
        roomId: message.roomId,
        userId: message.userId,
        senderName: message.senderName,
        content: message.content,
        createdAt: message.createdAt,
        isHost: uid === room.hostId || userPayload?.role === "ADMIN",
      },
    });
  } catch (error) {
    console.error("Message create error:", error);
    return NextResponse.json({ error: "Failed to post message" }, { status: 500 });
  }
}
