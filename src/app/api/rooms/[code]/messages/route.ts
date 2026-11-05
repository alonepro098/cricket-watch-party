import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";

export const runtime = "nodejs";

const reactionStore = new Map<string, any[]>();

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

    const reactions = reactionStore.get(room.id) || [];

    return NextResponse.json({
      messages,
      reactions,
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

export async function PUT(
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

    const reaction = await req.json();
    if (!reactionStore.has(room.id)) {
      reactionStore.set(room.id, []);
    }
    const list = reactionStore.get(room.id)!;
    list.push(reaction);
    if (list.length > 30) {
      list.splice(0, list.length - 30);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Reaction store error:", error);
    return NextResponse.json({ error: "Failed to store reaction" }, { status: 500 });
  }
}
