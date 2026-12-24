import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";
import { createCheckoutTransaction } from "@/lib/payments/gateway";

const checkoutSchema = z.object({
  planId: z.string().min(1),
  gateway: z.enum(["MIDTRANS", "MAYAR"]).default("MIDTRANS"),
});

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Sign in required to purchase a plan." }, { status: 401 });
    }

    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid checkout request." }, { status: 400 });
    }

    const session = await createCheckoutTransaction({
      userId: user.id,
      planId: parsed.data.planId,
      gateway: parsed.data.gateway,
    });

    return NextResponse.json(session);
  } catch (err) {
    console.error("Checkout error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Checkout creation failed." },
      { status: 400 }
    );
  }
}
