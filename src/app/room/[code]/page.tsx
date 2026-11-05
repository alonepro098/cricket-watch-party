import { prisma } from "@/lib/prisma";
import { db } from "@/lib/db";
import RoomClient from "./RoomClient";
import { RoomNotFoundState } from "./RoomNotFoundState";

export const runtime = "nodejs";

export default async function RoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  console.log("URL code:", code);

  let room = null;
  try {
    room = await prisma.room.findUnique({
      where: { inviteCode: code },
    });
    if (!room && code) {
      room = await prisma.room.findUnique({
        where: { inviteCode: code.toUpperCase() },
      });
    }
  } catch (err) {
    console.error("Prisma lookup failed, falling back to db:", err);
  }

  if (!room) {
    room = await db.room.findUnique({ where: { inviteCode: code } });
  }

  console.log("Room found:", room);

  if (!room) {
    return <RoomNotFoundState code={code} />;
  }

  let resolvedStreamUrl = room.streamUrl || "https://www.youtube.com/embed/gU74mNz64VU";
  let resolvedStreamType = room.streamType || "YOUTUBE";
  if (resolvedStreamUrl.includes("BigBuckBunny")) {
    resolvedStreamUrl = "https://www.youtube.com/embed/gU74mNz64VU";
    resolvedStreamType = "YOUTUBE";
  }

  const initialRoom = {
    id: room.id,
    title: room.title,
    teams: room.teams,
    matchTime: room.matchTime ? new Date(room.matchTime).toISOString() : new Date().toISOString(),
    inviteCode: room.inviteCode,
    isLocked: Boolean(room.isLocked),
    hasPassword: Boolean(room.passwordHash),
    streamUrl: resolvedStreamUrl,
    streamType: resolvedStreamType,
    allowVoice: room.allowVoice !== false,
    allowCamera: room.allowCamera !== false,
    hostId: room.hostId || null,
    createdAt: room.createdAt ? new Date(room.createdAt).toISOString() : new Date().toISOString(),
  };

  return <RoomClient initialRoom={initialRoom} code={code} />;
}
