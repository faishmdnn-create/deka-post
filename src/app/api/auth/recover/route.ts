import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword, recordAuditLog } from "@/lib/auth";

const requestSchema = z.object({
  action: z.enum(["request", "reset"]),
  email: z.string().email().optional(),
  token: z.string().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid recovery request" }, { status: 400 });
    }

    if (parsed.data.action === "request") {
      const email = parsed.data.email?.toLowerCase().trim();
      if (!email) {
        return NextResponse.json({ error: "Email is required" }, { status: 400 });
      }
      const user = await prisma.user.findUnique({ where: { email } });
      if (user) {
        const token = crypto.randomBytes(24).toString("hex");
        await prisma.user.update({
          where: { id: user.id },
          data: {
            resetToken: token,
            resetTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
          },
        });
        await recordAuditLog({
          actorId: user.id,
          action: "PASSWORD_RESET_REQUESTED",
          targetType: "User",
          targetId: user.id,
        });
      }
      return NextResponse.json({
        message: "If an account exists for that email, recovery instructions have been issued.",
      });
    }

    // action === "reset"
    if (!parsed.data.token || !parsed.data.newPassword) {
      return NextResponse.json({ error: "Token and new password are required" }, { status: 400 });
    }

    const user = await prisma.user.findFirst({
      where: {
        resetToken: parsed.data.token,
        resetTokenExpiresAt: { gt: new Date() },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "Invalid or expired recovery token" }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await hashPassword(parsed.data.newPassword),
        resetToken: null,
        resetTokenExpiresAt: null,
      },
    });

    await recordAuditLog({
      actorId: user.id,
      action: "PASSWORD_RESET_COMPLETED",
      targetType: "User",
      targetId: user.id,
    });

    return NextResponse.json({ message: "Password updated successfully." });
  } catch (err) {
    console.error("Recover error:", err);
    return NextResponse.json({ error: "Recovery failed" }, { status: 500 });
  }
}
