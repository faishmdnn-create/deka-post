import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null });
  }

  const activeSub = await prisma.subscription.findFirst({
    where: { userId: user.id, status: "ACTIVE", expiresAt: { gt: new Date() } },
    include: { plan: true },
    orderBy: { expiresAt: "desc" },
  });

  return NextResponse.json({
    user,
    subscription: activeSub
      ? {
          planName: activeSub.plan.name,
          planSlug: activeSub.plan.slug,
          expiresAt: activeSub.expiresAt,
        }
      : null,
  });
}

const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(80),
});

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid profile data" }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { fullName: parsed.data.fullName.trim() },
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
