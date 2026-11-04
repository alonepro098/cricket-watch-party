import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding Cricket Watch Party database...");

  const adminEmail = process.env.ADMIN_DEFAULT_EMAIL || "admin@cricketparty.local";
  const adminPassword = process.env.ADMIN_DEFAULT_PASSWORD || "admin_cricket_secure_2025!";
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      passwordHash,
      role: Role.ADMIN,
    },
    create: {
      email: adminEmail,
      name: "Cricket Admin",
      passwordHash,
      role: Role.ADMIN,
    },
  });

  console.log(`✅ Admin account prepared: ${admin.email} (Role: ${admin.role})`);

  // Create initial demo match room
  const demoCode = "IND-AUS-2025";
  const existingRoom = await prisma.room.findUnique({
    where: { inviteCode: demoCode },
  });

  if (!existingRoom) {
    const demoRoom = await prisma.room.create({
      data: {
        title: "India vs Australia - Border-Gavaskar Trophy Watch Party",
        teams: "India vs Australia",
        inviteCode: demoCode,
        hostId: admin.id,
        streamUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
        streamType: "MP4",
        allowVoice: true,
        allowCamera: true,
        matchTime: new Date(Date.now() + 1000 * 60 * 30),
      },
    });

    console.log(`🏏 Demo match room created: Code: ${demoRoom.inviteCode} (${demoRoom.title})`);
  }

  // Set default API key config
  await prisma.systemSetting.upsert({
    where: { key: "CRICKET_API_KEY" },
    update: {},
    create: {
      key: "CRICKET_API_KEY",
      value: "cwp_live_sports_api_key_v1_demo",
    },
  });

  console.log("🎉 Database seeding completed successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Seeding failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

