import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";

export const runtime = "nodejs";

interface ActiveViewer {
  clientId: string;
  name: string;
  userId?: string | null;
  isHost: boolean;
  hasAudio: boolean;
  hasVideo: boolean;
  lastSeen: number;
}

interface StoredReaction {
  id: string;
  emoji: string;
  senderName: string;
  xPosition: number;
  timestamp: number;
}

const roomViewersMap = new Map<string, Map<string, ActiveViewer>>();
const roomReactionsMap = new Map<string, StoredReaction[]>();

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

    const now = Date.now();
    const viewers = roomViewersMap.get(room.id) || new Map<string, ActiveViewer>();

    viewers.forEach((viewer, clientId) => {
      if (now - viewer.lastSeen > 18000) {
        viewers.delete(clientId);
      }
    });
    roomViewersMap.set(room.id, viewers);

    const reactions = (roomReactionsMap.get(room.id) || []).filter(
      (rx) => now - rx.timestamp < 6000
    );
    roomReactionsMap.set(room.id, reactions);

    const participants = Array.from(viewers.values()).map((v) => ({
      socketId: v.clientId,
      name: v.name,
      isHost: v.isHost,
      hasAudio: v.hasAudio,
      hasVideo: v.hasVideo,
    }));

    return NextResponse.json({
      viewerCount: Math.max(1, participants.length),
      participants,
      reactions,
      roomStatus: {
        isLocked: room.isLocked,
        allowCamera: room.allowCamera,
        streamUrl: room.streamUrl,
        streamType: room.streamType,
      },
    });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch presence" }, { status: 500 });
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
    const { clientId, name, hasAudio, hasVideo, reactionEmoji, isHost } = body;

    const now = Date.now();
    if (!roomViewersMap.has(room.id)) {
      roomViewersMap.set(room.id, new Map());
    }
    const viewers = roomViewersMap.get(room.id)!;

    if (clientId) {
      const viewerIsHost = !!(isHost || userPayload?.userId === room.hostId || userPayload?.role === "ADMIN");
      viewers.set(clientId, {
        clientId,
        name: name || userPayload?.name || "Viewer",
        userId: userPayload?.userId || null,
        isHost: viewerIsHost,
        hasAudio: !!hasAudio,
        hasVideo: !!hasVideo,
        lastSeen: now,
      });
    }

    if (reactionEmoji) {
      if (!roomReactionsMap.has(room.id)) {
        roomReactionsMap.set(room.id, []);
      }
      const reactions = roomReactionsMap.get(room.id)!;
      const xPosition = Math.floor(Math.random() * 80) + 10;
      const newReaction: StoredReaction = {
        id: "rx_" + Math.random().toString(36).substring(2, 9),
        emoji: reactionEmoji,
        senderName: name || userPayload?.name || "Cricket Fan",
        xPosition,
        timestamp: now,
      };
      reactions.push(newReaction);
      if (reactions.length > 30) {
        reactions.splice(0, reactions.length - 30);
      }

      return NextResponse.json({ success: true, reaction: newReaction });
    }

    return NextResponse.json({ success: true, viewerCount: viewers.size });
  } catch (error) {
    return NextResponse.json({ error: "Failed to update presence" }, { status: 500 });
  }
}

export async function DELETE(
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

    const { clientId } = await req.json();
    if (clientId && roomViewersMap.has(room.id)) {
      roomViewersMap.get(room.id)!.delete(clientId);
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: true });
  }
}
