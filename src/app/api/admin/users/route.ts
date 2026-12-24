import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser, recordAuditLog } from "@/lib/auth";
import { grantCreditsAtomic } from "@/lib/credits";

const updateUserSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(["FREE", "PRO", "PREMIUM", "ADMIN"]).optional(),
  grantCredits: z.number().int().min(1).max(100_000).optional(),
  reason: z.string().max(200).optional(),
});

export async function PATCH(req: Request) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid user update payload" }, { status: 400 });
  }

  const { userId, role, grantCredits, reason } = parsed.data;

  if (role) {
    await prisma.user.update({
      where: { id: userId },
      data: { role },
    });
  }

  if (grantCredits && grantCredits > 0) {
    await grantCreditsAtomic({
      userId,
      amount: grantCredits,
      type: "ADMIN_ADJUSTMENT",
      idempotencyKey: `admin-grant-${userId}-${crypto.randomUUID()}`,
      description: reason || `Admin credit adjustment by ${admin.username}`,
    });
  }

  await recordAuditLog({
    actorId: admin.id,
    action: "ADMIN_USER_UPDATED",
    targetType: "User",
    targetId: userId,
    details: { role, grantCredits, reason },
  });

  const updated = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      username: true,
      fullName: true,
      role: true,
      creditBalance: true,
    },
  });

  return NextResponse.json({ user: updated });
}
