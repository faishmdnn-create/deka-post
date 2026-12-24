import { describe, it, expect, beforeAll } from "vitest";
import sharp from "sharp";
import { ensureSeeded } from "@/lib/seed";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword, createSessionToken, verifySessionToken, hasRequiredRole } from "@/lib/auth";
import { deductCreditsAtomic, grantCreditsAtomic, InsufficientCreditsError } from "@/lib/credits";
import { executeToolWithEngine, ToolExecutionError } from "@/lib/tools/registry";

describe("DEKA POST Core Platform & Tool Engine QA", () => {
  beforeAll(async () => {
    await ensureSeeded();
  });

  it("hashes and verifies passwords and JWT session tokens", async () => {
    const hash = await hashPassword("SuperSecure2026!");
    expect(await verifyPassword("SuperSecure2026!", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);

    const token = await createSessionToken({
      userId: "u_1",
      email: "test@dekapost.local",
      username: "tester",
      role: "PRO",
    });
    const payload = await verifySessionToken(token);
    expect(payload?.userId).toBe("u_1");
    expect(payload?.role).toBe("PRO");
    expect(hasRequiredRole("PRO", "FREE")).toBe(true);
    expect(hasRequiredRole("FREE", "PRO")).toBe(false);
    expect(hasRequiredRole("ADMIN", "PREMIUM")).toBe(true);
  });

  it("prevents negative balances and double-charging in atomic credit ledger", async () => {
    const testUser = await prisma.user.create({
      data: {
        email: `qa-${Date.now()}@dekapost.local`,
        username: `qa_${Date.now()}`,
        fullName: "QA User",
        passwordHash: "hash",
        role: "FREE",
        creditBalance: 10,
      },
    });

    const first = await deductCreditsAtomic({
      userId: testUser.id,
      amount: 6,
      idempotencyKey: `idem-${testUser.id}-1`,
      description: "First deduction",
    });
    expect(first.balanceAfter).toBe(4);
    expect(first.alreadyProcessed).toBe(false);

    // Idempotent replay must not double-charge
    const replay = await deductCreditsAtomic({
      userId: testUser.id,
      amount: 6,
      idempotencyKey: `idem-${testUser.id}-1`,
      description: "Replay deduction",
    });
    expect(replay.balanceAfter).toBe(4);
    expect(replay.alreadyProcessed).toBe(true);

    // Over-deduction must throw InsufficientCreditsError
    await expect(
      deductCreditsAtomic({
        userId: testUser.id,
        amount: 5,
        idempotencyKey: `idem-${testUser.id}-2`,
        description: "Exceeds balance",
      })
    ).rejects.toThrow(InsufficientCreditsError);

    // Refund works atomically
    const refunded = await grantCreditsAtomic({
      userId: testUser.id,
      amount: 6,
      type: "REFUND",
      idempotencyKey: `idem-${testUser.id}-refund`,
      description: "Refund",
    });
    expect(refunded.balanceAfter).toBe(10);

    await prisma.user.delete({ where: { id: testUser.id } });
  });

  it("executes Developer & Productivity tools with Zod validation", async () => {
    const jsonRes = await executeToolWithEngine({
      toolId: "json-formatter",
      rawInput: { input: '{"b":1,"a":2}', mode: "sort_keys", indent: 2 },
    });
    expect(jsonRes.status).toBe("COMPLETED");
    expect((jsonRes.output as { valid: boolean; output: string }).valid).toBe(true);

    const qrRes = await executeToolWithEngine({
      toolId: "qr-generator",
      rawInput: { content: "https://dekapost.com", size: 256, errorCorrectionLevel: "M" },
    });
    expect(qrRes.status).toBe("COMPLETED");
    expect((qrRes.output as { dataUrl: string }).dataUrl.startsWith("data:image/png;base64,")).toBe(true);

    const pwdRes = await executeToolWithEngine({
      toolId: "password-generator",
      rawInput: { length: 20, count: 2 },
    });
    expect((pwdRes.output as { passwords: string[] }).passwords).toHaveLength(2);
  });

  it("processes real images via Sharp and inspects file magic bytes", async () => {
    const pngBuffer = await sharp({
      create: { width: 64, height: 64, channels: 3, background: { r: 37, g: 99, b: 235 } },
    })
      .png()
      .toBuffer();
    const base64Png = `data:image/png;base64,${pngBuffer.toString("base64")}`;

    const demoUser = await prisma.user.findUniqueOrThrow({ where: { email: "demo@dekapost.local" } });

    const imgRes = await executeToolWithEngine({
      toolId: "image-processor",
      rawInput: { base64Data: base64Png, fileName: "test.png", action: "convert", targetFormat: "webp", quality: 80 },
      userId: demoUser.id,
      userRole: demoUser.role,
    });
    expect(imgRes.status).toBe("COMPLETED");
    expect((imgRes.output as { format: string }).format).toBe("webp");

    const fileRes = await executeToolWithEngine({
      toolId: "file-inspector",
      rawInput: { base64Data: base64Png, fileName: "test.png", declaredMime: "image/png" },
    });
    expect((fileRes.output as { mimeMatch: boolean; detectedType: string }).mimeMatch).toBe(true);
    expect((fileRes.output as { detectedType: string }).detectedType).toContain("PNG");
  });

  it("enforces RBAC tier restrictions on PRO tools", async () => {
    await expect(
      executeToolWithEngine({
        toolId: "ai-studio",
        rawInput: { task: "summarize", text: "DEKA POST is a modular digital tools ecosystem." },
        userId: null,
        userRole: "GUEST",
      })
    ).rejects.toThrow(ToolExecutionError);
  });
});
