import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { isGatewayConfigured } from "@/lib/payments/gateway";

export async function GET() {
  await ensureSeeded();
  const plans = await prisma.plan.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  });

  return NextResponse.json({
    plans: plans.map((p) => ({
      ...p,
      features: JSON.parse(p.featuresJson || "[]") as string[],
    })),
    gateways: {
      MIDTRANS: isGatewayConfigured("MIDTRANS"),
      MAYAR: isGatewayConfigured("MAYAR"),
    },
  });
}
