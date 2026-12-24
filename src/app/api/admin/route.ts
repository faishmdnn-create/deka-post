import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";
import { getActiveAiConfig } from "@/lib/ai/provider";

export async function GET() {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden: Administrator access required." }, { status: 403 });
  }

  const [users, tools, plans, transactions, jobs, settings, announcements, auditLogs] =
    await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          email: true,
          username: true,
          fullName: true,
          role: true,
          creditBalance: true,
          emailVerified: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.toolConfig.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.plan.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.paymentTransaction.findMany({
        include: {
          user: { select: { email: true, username: true } },
          plan: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.processingJob.findMany({
        include: { user: { select: { username: true } } },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.systemSetting.findMany(),
      prisma.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
      prisma.auditLog.findMany({
        include: { actor: { select: { username: true } } },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);

  const aiConfig = await getActiveAiConfig();
  const totalRevenueIdr = transactions
    .filter((t) => t.status === "PAID")
    .reduce((sum, t) => sum + t.amountIdr, 0);

  return NextResponse.json({
    overview: {
      totalUsers: users.length,
      activeTools: tools.filter((t) => t.isActive).length,
      totalJobs: jobs.length,
      totalRevenueIdr,
    },
    users,
    tools,
    plans,
    transactions,
    jobs,
    settings,
    aiConfig,
    announcements,
    auditLogs,
  });
}
