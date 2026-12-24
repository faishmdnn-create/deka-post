import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser, recordAuditLog } from "@/lib/auth";

const settingsSchema = z.object({
  settings: z.record(z.string(), z.string()).optional(),
  newAnnouncement: z
    .object({
      title: z.string().min(2).max(120),
      message: z.string().min(4).max(500),
      level: z.enum(["INFO", "WARNING", "PROMO"]).default("INFO"),
    })
    .optional(),
  toggleAnnouncementId: z.string().optional(),
});

export async function PATCH(req: Request) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings payload" }, { status: 400 });
  }

  if (parsed.data.settings) {
    for (const [key, value] of Object.entries(parsed.data.settings)) {
      await prisma.systemSetting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      });
    }
  }

  if (parsed.data.newAnnouncement) {
    await prisma.announcement.create({
      data: parsed.data.newAnnouncement,
    });
  }

  if (parsed.data.toggleAnnouncementId) {
    const existing = await prisma.announcement.findUnique({
      where: { id: parsed.data.toggleAnnouncementId },
    });
    if (existing) {
      await prisma.announcement.update({
        where: { id: existing.id },
        data: { isActive: !existing.isActive },
      });
    }
  }

  await recordAuditLog({
    actorId: admin.id,
    action: "ADMIN_SETTINGS_UPDATED",
    targetType: "SystemSetting",
    details: parsed.data,
  });

  return NextResponse.json({ ok: true });
}
