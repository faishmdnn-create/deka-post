import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { hashPassword, setSessionCookie, recordAuditLog } from "@/lib/auth";
import { grantCreditsAtomic } from "@/lib/credits";

const registerSchema = z.object({
  email: z.string().email("Valid email is required"),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
  fullName: z.string().min(2, "Full name is required").max(80),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join("; ") },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const username = parsed.data.username.toLowerCase().trim();

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
      select: { id: true, email: true, username: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: existing.email === email ? "Email already registered." : "Username already taken." },
        { status: 409 }
      );
    }

    const verificationToken = crypto.randomBytes(24).toString("hex");
    const passwordHash = await hashPassword(parsed.data.password);

    const user = await prisma.user.create({
      data: {
        email,
        username,
        fullName: parsed.data.fullName.trim(),
        passwordHash,
        role: "FREE",
        emailVerified: false,
        verificationToken,
        creditBalance: 0,
      },
    });

    await grantCreditsAtomic({
      userId: user.id,
      amount: 25,
      type: "SIGNUP_BONUS",
      idempotencyKey: `signup-bonus-${user.id}`,
      description: "Welcome starter credits",
    });

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      username: user.username,
      role: "FREE",
    });

    await recordAuditLog({
      actorId: user.id,
      action: "USER_REGISTERED",
      targetType: "User",
      targetId: user.id,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        creditBalance: 25,
      },
    });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
