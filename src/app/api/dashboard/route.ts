import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [jobs, ledger, transactions, savedTools, activeSub, announcements] = await Promise.all([
    prisma.processingJob.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.creditLedger.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.paymentTransaction.findMany({
      where: { userId: user.id },
      include: { plan: { select: { name: true, slug: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.savedTool.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.subscription.findFirst({
      where: { userId: user.id, status: "ACTIVE", expiresAt: { gt: new Date() } },
      include: { plan: true },
      orderBy: { expiresAt: "desc" },
    }),
    prisma.announcement.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
  ]);

  const completedCount = jobs.filter((j) => j.status === "COMPLETED").length;
  const totalCreditsSpent = ledger
    .filter((l) => l.amount < 0)
    .reduce((sum, l) => sum + Math.abs(l.amount), 0);

  return NextResponse.json({
    user,
    subscription: activeSub
      ? {
          planName: activeSub.plan.name,
          expiresAt: activeSub.expiresAt,
          maxFileSizeMb: activeSub.plan.maxFileSizeMb,
          dailyQuota: activeSub.plan.dailyQuota,
        }
      : null,
    stats: {
      totalJobs: jobs.length,
      completedJobs: completedCount,
      totalCreditsSpent,
      savedCount: savedTools.length,
    },
    jobs,
    ledger,
    transactions,
    savedToolIds: savedTools.map((s) => s.toolId),
    announcements,
  });
}
