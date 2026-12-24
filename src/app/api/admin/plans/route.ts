import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser, recordAuditLog } from "@/lib/auth";

const updatePlanSchema = z.object({
  id: z.string().min(1),
  priceIdr: z.number().int().min(0).optional(),
  creditsIncluded: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = updatePlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid plan update payload" }, { status: 400 });
  }

  const { id, ...data } = parsed.data;
  const plan = await prisma.plan.update({ where: { id }, data });

  await recordAuditLog({
    actorId: admin.id,
    action: "ADMIN_PLAN_UPDATED",
    targetType: "Plan",
    targetId: id,
    details: data,
  });

  return NextResponse.json({ plan });
}
