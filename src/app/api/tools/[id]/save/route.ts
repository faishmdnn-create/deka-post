import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save tools." }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.savedTool.findUnique({
    where: { userId_toolId: { userId: user.id, toolId: id } },
  });

  if (existing) {
    await prisma.savedTool.delete({ where: { id: existing.id } });
    return NextResponse.json({ saved: false });
  }

  await prisma.savedTool.create({
    data: { userId: user.id, toolId: id },
  });
  return NextResponse.json({ saved: true });
}
