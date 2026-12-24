import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";
import { getAllRegisteredTools } from "@/lib/tools/registry";
import { TOOL_CATEGORIES } from "@/lib/tools/types";

export async function GET() {
  await ensureSeeded();
  const user = await getCurrentUser();
  const configs = await prisma.toolConfig.findMany({ orderBy: { sortOrder: "asc" } });
  const configMap = new Map(configs.map((c) => [c.id, c]));

  const savedSet = new Set<string>();
  if (user) {
    const saved = await prisma.savedTool.findMany({ where: { userId: user.id } });
    saved.forEach((s) => savedSet.add(s.toolId));
  }

  const tools = getAllRegisteredTools().map((t) => {
    const cfg = configMap.get(t.id);
    return {
      id: t.id,
      name: cfg?.name ?? t.name,
      description: cfg?.description ?? t.description,
      category: cfg?.category ?? t.category,
      version: cfg?.version ?? t.version,
      accessTier: cfg?.accessTier ?? t.defaultAccessTier,
      creditCost: cfg?.creditCost ?? t.defaultCreditCost,
      isActive: cfg?.isActive ?? true,
      processingMode: cfg?.processingMode ?? t.processingMode,
      maxFileSizeMb: cfg?.maxFileSizeMb ?? t.maxFileSizeMb,
      isSaved: savedSet.has(t.id),
    };
  });

  return NextResponse.json({
    tools,
    categories: Object.values(TOOL_CATEGORIES),
  });
}
