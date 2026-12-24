import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser, recordAuditLog } from "@/lib/auth";

const updateToolSchema = z.object({
  id: z.string().min(1),
  accessTier: z.enum(["FREE", "PRO", "PREMIUM"]).optional(),
  creditCost: z.number().int().min(0).max(1000).optional(),
  isActive: z.boolean().optional(),
  maxFileSizeMb: z.number().int().min(1).max(5000).optional(),
});

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = updateToolSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid tool update payload" }, { status: 400 });
  }

  const { id, ...data } = parsed.data;
  const updated = await prisma.toolConfig.update({
    where: { id },
    data,
  });

  await recordAuditLog({
    actorId: user.id,
    action: "ADMIN_TOOL_UPDATED",
    targetType: "ToolConfig",
    targetId: id,
    details: data,
  });

  return NextResponse.json({ tool: updated });
}
