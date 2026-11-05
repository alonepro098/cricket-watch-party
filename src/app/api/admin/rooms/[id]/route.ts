import { NextRequest, NextResponse } from "next/server";
import { getUserFromRequest } from "@/lib/auth";
import { db } from "@/lib/db";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = getUserFromRequest(req);
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
  }

  try {
    const { id } = await params;
    console.log("Admin DELETE room id:", id);

    try {
      await prisma.room.delete({ where: { id } });
    } catch {
      await db.room.delete({ where: { id } });
    }

    return NextResponse.json({ success: true, message: "Room closed successfully" });
  } catch (error) {
    console.error("Failed to delete room:", error);
    return NextResponse.json({ error: "Failed to delete room" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = getUserFromRequest(req);
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
  }

  try {
    const { id } = await params;
    console.log("Admin PATCH room id:", id);

    const data = await req.json();
    let updated;
    try {
      updated = await prisma.room.update({ where: { id }, data });
    } catch {
      updated = await db.room.update({ where: { id }, data });
    }

    return NextResponse.json({ success: true, room: updated });
  } catch (error) {
    console.error("Failed to update room:", error);
    return NextResponse.json({ error: "Failed to update room" }, { status: 500 });
  }
}
