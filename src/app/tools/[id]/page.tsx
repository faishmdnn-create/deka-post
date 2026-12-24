import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { SiteShell } from "@/components/SiteShell";
import { ToolWorkspace } from "@/components/ToolWorkspace";
import { ensureSeeded } from "@/lib/seed";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { TOOL_REGISTRY } from "@/lib/tools/registry";

export default async function ToolDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await ensureSeeded();
  const { id } = await params;
  const registered = TOOL_REGISTRY[id];
  if (!registered) {
    notFound();
  }

  const [user, cfg] = await Promise.all([
    getCurrentUser(),
    prisma.toolConfig.findUnique({ where: { id } }),
  ]);

  let isSaved = false;
  if (user) {
    const saved = await prisma.savedTool.findUnique({
      where: { userId_toolId: { userId: user.id, toolId: id } },
    });
    isSaved = Boolean(saved);
  }

  const toolMeta = {
    id: registered.id,
    name: cfg?.name ?? registered.name,
    description: cfg?.description ?? registered.description,
    category: cfg?.category ?? registered.category,
    version: cfg?.version ?? registered.version,
    accessTier: cfg?.accessTier ?? registered.defaultAccessTier,
    creditCost: cfg?.creditCost ?? registered.defaultCreditCost,
    isActive: cfg?.isActive ?? true,
    processingMode: cfg?.processingMode ?? registered.processingMode,
    maxFileSizeMb: cfg?.maxFileSizeMb ?? registered.maxFileSizeMb,
    isSaved,
  };

  return (
    <SiteShell initialUser={user}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <Link
          href="/tools"
          className="inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
          style={{ color: "var(--dp-text-muted)" }}
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Tool Catalog
        </Link>

        <ToolWorkspace tool={toolMeta} />
      </div>
    </SiteShell>
  );
}
