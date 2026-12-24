import { prisma } from "./db";

export class InsufficientCreditsError extends Error {
  constructor(required: number, available: number) {
    super(`Insufficient credits: required ${required}, available ${available}`);
    this.name = "InsufficientCreditsError";
  }
}

export async function deductCreditsAtomic(params: {
  userId: string;
  amount: number;
  referenceId?: string;
  idempotencyKey: string;
  description: string;
}): Promise<{ balanceAfter: number; alreadyProcessed: boolean }> {
  if (params.amount <= 0) {
    const user = await prisma.user.findUnique({
      where: { id: params.userId },
      select: { creditBalance: true },
    });
    return { balanceAfter: user?.creditBalance ?? 0, alreadyProcessed: false };
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.creditLedger.findUnique({
      where: { idempotencyKey: params.idempotencyKey },
    });
    if (existing) {
      return { balanceAfter: existing.balanceAfter, alreadyProcessed: true };
    }

    const updated = await tx.user.updateMany({
      where: {
        id: params.userId,
        creditBalance: { gte: params.amount },
      },
      data: {
        creditBalance: { decrement: params.amount },
      },
    });

    if (updated.count === 0) {
      const current = await tx.user.findUnique({
        where: { id: params.userId },
        select: { creditBalance: true },
      });
      throw new InsufficientCreditsError(params.amount, current?.creditBalance ?? 0);
    }

    const userAfter = await tx.user.findUniqueOrThrow({
      where: { id: params.userId },
      select: { creditBalance: true },
    });

    await tx.creditLedger.create({
      data: {
        userId: params.userId,
        amount: -params.amount,
        balanceAfter: userAfter.creditBalance,
        type: "TOOL_USAGE",
        referenceId: params.referenceId ?? null,
        idempotencyKey: params.idempotencyKey,
        description: params.description,
      },
    });

    return { balanceAfter: userAfter.creditBalance, alreadyProcessed: false };
  });
}

export async function grantCreditsAtomic(params: {
  userId: string;
  amount: number;
  type: "SIGNUP_BONUS" | "TOPUP" | "REFUND" | "ADMIN_ADJUSTMENT";
  referenceId?: string;
  idempotencyKey: string;
  description: string;
}): Promise<{ balanceAfter: number; alreadyProcessed: boolean }> {
  if (params.amount <= 0) {
    throw new Error("Credit grant amount must be positive");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.creditLedger.findUnique({
      where: { idempotencyKey: params.idempotencyKey },
    });
    if (existing) {
      return { balanceAfter: existing.balanceAfter, alreadyProcessed: true };
    }

    const userAfter = await tx.user.update({
      where: { id: params.userId },
      data: {
        creditBalance: { increment: params.amount },
      },
      select: { creditBalance: true },
    });

    await tx.creditLedger.create({
      data: {
        userId: params.userId,
        amount: params.amount,
        balanceAfter: userAfter.creditBalance,
        type: params.type,
        referenceId: params.referenceId ?? null,
        idempotencyKey: params.idempotencyKey,
        description: params.description,
      },
    });

    return { balanceAfter: userAfter.creditBalance, alreadyProcessed: false };
  });
}
