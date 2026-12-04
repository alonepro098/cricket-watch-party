import { prisma } from "./prisma";
import bcrypt from "bcryptjs";

// Initial seed dataset in case database is empty or running in memory mode
const initialRooms = [
  {
    id: "room-ind-aus-demo",
    title: "India vs Australia - Border-Gavaskar Trophy Watch Party",
    teams: "India vs Australia",
    inviteCode: "IND-AUS-2025",
    isLocked: false,
    passwordHash: null as string | null,
    streamUrl: "https://www.youtube.com/embed/gU74mNz64VU",
    streamType: "YOUTUBE",
    allowVoice: true,
    allowCamera: true,
    hostId: "admin-seed-id",
    matchTime: new Date(Date.now() + 1000 * 60 * 30),
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "room-csk-mi-demo",
    title: "CSK vs MI - IPL Mega Watch Room",
    teams: "CSK vs MI",
    inviteCode: "IPL-CSK-MI",
    isLocked: false,
    passwordHash: null as string | null,
    streamUrl: "https://www.youtube.com/embed/gU74mNz64VU",
    streamType: "YOUTUBE",
    allowVoice: true,
    allowCamera: true,
    hostId: "admin-seed-id",
    matchTime: new Date(Date.now() + 1000 * 60 * 180),
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

const memoryAdminEmail = process.env.ADMIN_DEFAULT_EMAIL || "admin@cricketparty.local";
const memoryAdminPassword = process.env.ADMIN_DEFAULT_PASSWORD;

const memoryData = {
  users: memoryAdminPassword
    ? [
        {
          id: "admin-seed-id",
          email: memoryAdminEmail,
          name: "Cricket Admin",
          passwordHash: bcrypt.hashSync(memoryAdminPassword, 10),
          role: "ADMIN" as const,
          isBanned: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]
    : ([] as Array<{
        id: string;
        email: string | null;
        name: string;
        passwordHash: string | null;
        role: "ADMIN" | "HOST" | "VIEWER";
        isBanned: boolean;
        createdAt: Date;
        updatedAt: Date;
      }>),
  rooms: [...initialRooms],
  messages: [] as Array<{
    id: string;
    roomId: string;
    userId?: string | null;
    senderName: string;
    content: string;
    createdAt: Date;
  }>,
  settings: new Map<string, string>(
    process.env.CRICKET_MATCH_API_KEY ? [["CRICKET_API_KEY", process.env.CRICKET_MATCH_API_KEY]] : []
  ),
};

let dbMode: "postgres" | "memory" = "postgres";

function handleDbError(operation: string, err: unknown) {
  console.error(`[db] Postgres unavailable during ${operation}, using memory mode:`, err);
  dbMode = "memory";
}

export const db = {
  async checkConnection(): Promise<boolean> {
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbMode = "postgres";
      return true;
    } catch (err) {
      handleDbError("checkConnection", err);
      return false;
    }
  },

  user: {
    async findUnique({ where }: { where: { email?: string; id?: string } }) {
      try {
        if (dbMode === "postgres") {
          return await prisma.user.findUnique({ where: where as any });
        }
      } catch (err) {
        handleDbError("user.findUnique", err);
      }
      return (
        memoryData.users.find(
          (u) => (where.email && u.email?.toLowerCase() === where.email.toLowerCase()) || (where.id && u.id === where.id)
        ) || null
      );
    },

    async create({ data }: { data: any }) {
      try {
        if (dbMode === "postgres") {
          return await prisma.user.create({ data });
        }
      } catch (err) {
        handleDbError("user.create", err);
      }
      const newUser = {
        id: "usr_" + Math.random().toString(36).substring(2, 9),
        email: data.email || null,
        name: data.name,
        passwordHash: data.passwordHash || null,
        role: data.role || "VIEWER",
        isBanned: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      memoryData.users.push(newUser);
      return newUser;
    },

    async findMany() {
      try {
        if (dbMode === "postgres") {
          return await prisma.user.findMany({ orderBy: { createdAt: "desc" } });
        }
      } catch (err) {
        handleDbError("user.findMany", err);
      }
      return [...memoryData.users].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    },

    async update({ where, data }: { where: { id: string }; data: any }) {
      try {
        if (dbMode === "postgres") {
          return await prisma.user.update({ where, data });
        }
      } catch (err) {
        handleDbError("user.update", err);
      }
      const user = memoryData.users.find((u) => u.id === where.id);
      if (user) {
        Object.assign(user, data, { updatedAt: new Date() });
        return user;
      }
      throw new Error("User not found");
    },
  },

  room: {
    async findUnique({ where }: { where: { inviteCode?: string; id?: string } }) {
      const targetCode = where.inviteCode ? where.inviteCode.toUpperCase() : undefined;

      try {
        if (dbMode === "postgres") {
          let room = await prisma.room.findUnique({
            where: (targetCode ? { inviteCode: targetCode } : where) as any,
            include: { host: { select: { id: true, name: true, email: true } } },
          });

          // If room not in PostgreSQL yet, check if it matches initial demo rooms and auto-seed to DB
          if (!room && targetCode) {
            const demo = initialRooms.find((r) => r.inviteCode.toUpperCase() === targetCode);
            if (demo) {
              try {
                room = await prisma.room.create({
                  data: {
                    title: demo.title,
                    teams: demo.teams,
                    inviteCode: demo.inviteCode,
                    streamUrl: demo.streamUrl,
                    streamType: demo.streamType,
                    allowVoice: demo.allowVoice,
                    allowCamera: demo.allowCamera,
                    matchTime: demo.matchTime,
                  },
                  include: { host: { select: { id: true, name: true, email: true } } },
                });
                console.log("Auto-seeded room into PostgreSQL DB:", demo.inviteCode);
              } catch (seedErr) {
                console.error("[db] Auto-seed room failed:", seedErr);
                return demo as any;
              }
            }
          }

          if (room) return room;
        }
      } catch (err) {
        handleDbError("room.findUnique", err);
      }

      // Fallback search in memory
      const r = memoryData.rooms.find(
        (room) =>
          (targetCode && room.inviteCode.toUpperCase() === targetCode) ||
          (where.id && room.id === where.id)
      );
      if (!r) return null;
      const host = memoryData.users.find((u) => u.id === r.hostId);
      return { ...r, host: host ? { id: host.id, name: host.name, email: host.email } : null };
    },

    async findMany() {
      try {
        if (dbMode === "postgres") {
          const rooms = await prisma.room.findMany({
            orderBy: { createdAt: "desc" },
            include: { host: { select: { id: true, name: true } } },
          });

          // If PostgreSQL database has no rooms yet, seed initial rooms
          if (rooms.length === 0) {
            for (const demo of initialRooms) {
              try {
                await prisma.room.create({
                  data: {
                    title: demo.title,
                    teams: demo.teams,
                    inviteCode: demo.inviteCode,
                    streamUrl: demo.streamUrl,
                    streamType: demo.streamType,
                    allowVoice: demo.allowVoice,
                    allowCamera: demo.allowCamera,
                    matchTime: demo.matchTime,
                  },
                });
              } catch (seedErr) {
                console.error("[db] Initial room seed failed:", seedErr);
              }
            }
            return await prisma.room.findMany({
              orderBy: { createdAt: "desc" },
              include: { host: { select: { id: true, name: true } } },
            });
          }

          return rooms;
        }
      } catch (err) {
        handleDbError("room.findMany", err);
      }
      return memoryData.rooms.map((r) => {
        const host = memoryData.users.find((u) => u.id === r.hostId);
        return { ...r, host: host ? { id: host.id, name: host.name } : null };
      });
    },

    async create({ data }: { data: any }) {
      try {
        if (dbMode === "postgres") {
          return await prisma.room.create({ data });
        }
      } catch (err) {
        handleDbError("room.create", err);
      }
      const newRoom = {
        id: "room_" + Math.random().toString(36).substring(2, 9),
        title: data.title,
        teams: data.teams,
        matchTime: data.matchTime ? new Date(data.matchTime) : new Date(),
        inviteCode: data.inviteCode,
        isLocked: !!data.isLocked,
        passwordHash: data.passwordHash || null,
        streamUrl: data.streamUrl || null,
        streamType: data.streamType || "EMBED",
        allowVoice: data.allowVoice !== false,
        allowCamera: data.allowCamera !== false,
        hostId: data.hostId || null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      memoryData.rooms.unshift(newRoom);
      return newRoom;
    },

    async update({ where, data }: { where: { id: string }; data: any }) {
      try {
        if (dbMode === "postgres") {
          return await prisma.room.update({ where, data });
        }
      } catch (err) {
        handleDbError("room.update", err);
      }
      const room = memoryData.rooms.find((r) => r.id === where.id);
      if (room) {
        Object.assign(room, data, { updatedAt: new Date() });
        return room;
      }
      throw new Error("Room not found");
    },

    async delete({ where }: { where: { id: string } }) {
      try {
        if (dbMode === "postgres") {
          return await prisma.room.delete({ where });
        }
      } catch (err) {
        handleDbError("room.delete", err);
      }
      const idx = memoryData.rooms.findIndex((r) => r.id === where.id);
      if (idx !== -1) {
        const deleted = memoryData.rooms.splice(idx, 1);
        return deleted[0];
      }
      throw new Error("Room not found");
    },
  },

  message: {
    async findMany({ where, take = 50 }: { where: { roomId: string }; take?: number }) {
      try {
        if (dbMode === "postgres") {
          return await prisma.message.findMany({
            where,
            orderBy: { createdAt: "asc" },
            take,
          });
        }
      } catch (err) {
        handleDbError("message.findMany", err);
      }
      return memoryData.messages
        .filter((m) => m.roomId === where.roomId)
        .slice(-take);
    },

    async create({ data }: { data: any }) {
      try {
        if (dbMode === "postgres") {
          return await prisma.message.create({ data });
        }
      } catch (err) {
        handleDbError("message.create", err);
      }
      const msg = {
        id: "msg_" + Math.random().toString(36).substring(2, 9),
        roomId: data.roomId,
        userId: data.userId || null,
        senderName: data.senderName,
        content: data.content,
        createdAt: new Date(),
      };
      memoryData.messages.push(msg);
      return msg;
    },
  },

  setting: {
    async get(key: string): Promise<string | null> {
      try {
        if (dbMode === "postgres") {
          const s = await prisma.systemSetting.findUnique({ where: { key } });
          return s ? s.value : null;
        }
      } catch (err) {
        handleDbError("setting.get", err);
      }
      return memoryData.settings.get(key) ?? null;
    },

    async set(key: string, value: string): Promise<void> {
      try {
        if (dbMode === "postgres") {
          await prisma.systemSetting.upsert({
            where: { key },
            update: { value },
            create: { key, value },
          });
          return;
        }
      } catch (err) {
        handleDbError("setting.set", err);
      }
      memoryData.settings.set(key, value);
    },
  },
};
