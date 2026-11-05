import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params;
    const inviteCode = decodeURIComponent(code || "").trim().toUpperCase();

    const room = await db.room.findUnique({ where: { inviteCode } });
    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const since = searchParams.get("since");

    let messages = await db.message.findMany({
      where: { roomId: room.id },
      take: 50,
    });

    if (since) {
      const sinceDate = new Date(since);
      if (!isNaN(sinceDate.getTime())) {
        messages = messages.filter((m: any) => new Date(m.createdAt) > sinceDate);
      }
    }

    return NextResponse.json({
      messages,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Fetch room messages error:", error);
    return NextResponse.json({ error: "Failed to load messages" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params;
    const inviteCode = decodeURIComponent(code || "").trim().toUpperCase();

    const room = await db.room.findUnique({ where: { inviteCode } });
    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const userPayload = getUserFromRequest(req);
    const body = await req.json();
    const { content, senderName } = body;

    if (!content || !content.trim()) {
      return NextResponse.json({ error: "Message content cannot be empty" }, { status: 400 });
    }

    const name = userPayload?.name || senderName || "Guest Fan";

    const msg = await db.message.create({
      data: {
        roomId: room.id,
        userId: userPayload?.userId || null,
        senderName: name,
        content: content.trim(),
      },
    });

    return NextResponse.json({ success: true, message: msg });
  } catch (error) {
    console.error("Save message error:", error);
    return NextResponse.json({ error: "Failed to post message" }, { status: 500 });
  }
}
