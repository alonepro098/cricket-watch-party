import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest, hashPassword } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  try {
    const rooms = await db.room.findMany();
    const sanitized = rooms.map((r: any) => ({
      id: r.id,
      title: r.title,
      teams: r.teams,
      matchTime: r.matchTime,
      inviteCode: r.inviteCode,
      isLocked: r.isLocked,
      hasPassword: !!r.passwordHash,
      streamUrl: (!r.streamUrl || r.streamUrl.includes("BigBuckBunny"))
        ? "https://www.youtube.com/embed/gU74mNz64VU"
        : r.streamUrl,
      streamType: (!r.streamUrl || r.streamUrl.includes("BigBuckBunny"))
        ? "YOUTUBE"
        : r.streamType,
      allowVoice: r.allowVoice,
      allowCamera: r.allowCamera,
      hostId: r.hostId,
      host: r.host,
      createdAt: r.createdAt,
    }));
    return NextResponse.json({ rooms: sanitized });
  } catch (error) {
    console.error("Failed to fetch rooms:", error);
    return NextResponse.json({ error: "Failed to fetch rooms" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const userPayload = getUserFromRequest(req);
    const body = await req.json();
    const { title, teams, matchTime, password, streamUrl, streamType, customCode } = body;

    if (!title || !teams) {
      return NextResponse.json({ error: "Title and teams are required" }, { status: 400 });
    }

    // Generate readable invite code or clean custom code
    let inviteCode = (customCode || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 16);
    if (!inviteCode) {
      const codeSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
      const teamSlug = teams.split(/\s+vs\.?\s+/i)[0]?.slice(0, 3).toUpperCase() || "MATCH";
      inviteCode = `${teamSlug}-${codeSuffix}`;
    }

    // Check code collision
    let existing = null;
    try {
      existing = await prisma.room.findUnique({ where: { inviteCode } });
    } catch {
      existing = await db.room.findUnique({ where: { inviteCode } });
    }
    if (existing) {
      inviteCode = `${inviteCode}-${Math.floor(100 + Math.random() * 900)}`;
    }

    console.log("Generated inviteCode:", inviteCode);

    let passwordHash: string | null = null;
    if (password && password.trim()) {
      passwordHash = await hashPassword(password.trim());
    }

    const rawUrl = streamUrl?.trim() || null;
    let resolvedStreamType = streamType || "EMBED";
    if (rawUrl) {
      if (/(?:youtu\.be\/|youtube\.com\/)/i.test(rawUrl)) {
        resolvedStreamType = "YOUTUBE";
      } else if (rawUrl.toLowerCase().endsWith(".m3u8")) {
        resolvedStreamType = "HLS";
      } else if (rawUrl.toLowerCase().endsWith(".mp4") || rawUrl.toLowerCase().endsWith(".webm")) {
        resolvedStreamType = "MP4";
      }
    }

    // Ensure hostId is only set if user genuinely exists in db to prevent foreign key errors
    let validHostId: string | null = null;
    if (userPayload?.userId && !userPayload.isGuest) {
      try {
        const hostUser = await prisma.user.findUnique({ where: { id: userPayload.userId } });
        if (hostUser) validHostId = hostUser.id;
      } catch {
        const hostUser = await db.user.findUnique({ where: { id: userPayload.userId } }).catch(() => null);
        if (hostUser) validHostId = hostUser.id;
      }
    }

    let room;
    try {
      room = await prisma.room.create({
        data: {
          title: title.trim(),
          teams: teams.trim(),
          matchTime: matchTime ? new Date(matchTime) : new Date(),
          inviteCode,
          isLocked: false,
          passwordHash,
          streamUrl: rawUrl,
          streamType: resolvedStreamType,
          allowVoice: true,
          allowCamera: true,
          hostId: validHostId,
        },
      });
      console.log("Room created:", room);
    } catch (error) {
      console.error("Room create failed:", error);
      throw error;
    }

    return NextResponse.json({
      success: true,
      room: {
        id: room.id,
        title: room.title,
        teams: room.teams,
        matchTime: room.matchTime,
        inviteCode: room.inviteCode,
        isLocked: room.isLocked,
        hasPassword: !!passwordHash,
        streamUrl: room.streamUrl,
        streamType: room.streamType,
        allowVoice: room.allowVoice,
        allowCamera: room.allowCamera,
      },
    });
  } catch (error: any) {
    console.error("Create room error:", error);
    return NextResponse.json({
      error: "Failed to create watch party room",
      details: error?.message || String(error),
      code: error?.code,
    }, { status: 500 });
  }
}
