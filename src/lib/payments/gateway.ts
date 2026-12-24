import crypto from "crypto";
import { prisma } from "@/lib/db";
import { grantCreditsAtomic } from "@/lib/credits";
import { recordAuditLog } from "@/lib/auth";

export type PaymentGatewayId = "MIDTRANS" | "MAYAR";

export interface CheckoutSessionResult {
  invoiceNumber: string;
  gateway: PaymentGatewayId;
  amountIdr: number;
  status: "PENDING";
  checkoutUrl: string | null;
  gatewayConfigured: boolean;
  instructions: string;
}

export function isGatewayConfigured(gateway: PaymentGatewayId): boolean {
  if (gateway === "MIDTRANS") {
    return Boolean(process.env.MIDTRANS_SERVER_KEY);
  }
  return Boolean(process.env.MAYAR_API_KEY);
}

export function generateInvoiceNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `INV-DP-${datePart}-${randPart}`;
}

export async function createCheckoutTransaction(params: {
  userId: string;
  planId: string;
  gateway: PaymentGatewayId;
}): Promise<CheckoutSessionResult> {
  const plan = await prisma.plan.findUnique({ where: { id: params.planId } });
  if (!plan || !plan.isActive) {
    throw new Error("Selected plan is unavailable.");
  }
  if (plan.priceIdr <= 0) {
    throw new Error("Free plan does not require payment checkout.");
  }

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: params.userId },
    select: { id: true, email: true, fullName: true },
  });

  const invoiceNumber = generateInvoiceNumber();
  const configured = isGatewayConfigured(params.gateway);
  let checkoutUrl: string | null = null;
  let gatewayRef: string | null = null;

  if (configured && params.gateway === "MIDTRANS") {
    const serverKey = process.env.MIDTRANS_SERVER_KEY!;
    const authHeader = Buffer.from(`${serverKey}:`).toString("base64");
    const isProd = process.env.MIDTRANS_IS_PRODUCTION === "true";
    const endpoint = isProd
      ? "https://app.midtrans.com/snap/v1/transactions"
      : "https://app.sandbox.midtrans.com/snap/v1/transactions";

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${authHeader}`,
      },
      body: JSON.stringify({
        transaction_details: {
          order_id: invoiceNumber,
          gross_amount: plan.priceIdr,
        },
        customer_details: {
          first_name: user.fullName,
          email: user.email,
        },
        item_details: [
          {
            id: plan.slug,
            price: plan.priceIdr,
            quantity: 1,
            name: `DEKA POST - ${plan.name}`,
          },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Midtrans checkout creation failed: ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    checkoutUrl = data.redirect_url || null;
    gatewayRef = data.token || null;
  } else if (configured && params.gateway === "MAYAR") {
    const apiKey = process.env.MAYAR_API_KEY!;
    const res = await fetch("https://api.mayar.id/hl/v1/payment/create", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        name: user.fullName,
        email: user.email,
        amount: plan.priceIdr,
        description: `DEKA POST ${plan.name} (${invoiceNumber})`,
        redirectUrl: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/dashboard?invoice=${invoiceNumber}`,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Mayar checkout creation failed: ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    checkoutUrl = data?.data?.link || null;
    gatewayRef = data?.data?.id || null;
  }

  await prisma.paymentTransaction.create({
    data: {
      userId: user.id,
      planId: plan.id,
      invoiceNumber,
      gateway: params.gateway,
      gatewayRef,
      amountIdr: plan.priceIdr,
      status: "PENDING",
      checkoutUrl,
      metadataJson: JSON.stringify({ planSlug: plan.slug, configured }),
    },
  });

  await recordAuditLog({
    actorId: user.id,
    action: "PAYMENT_INVOICE_CREATED",
    targetType: "PaymentTransaction",
    targetId: invoiceNumber,
    details: { gateway: params.gateway, amountIdr: plan.priceIdr, planSlug: plan.slug },
  });

  return {
    invoiceNumber,
    gateway: params.gateway,
    amountIdr: plan.priceIdr,
    status: "PENDING",
    checkoutUrl,
    gatewayConfigured: configured,
    instructions: configured
      ? "Complete payment on the gateway page. Your account will activate automatically upon server-side webhook verification."
      : `Invoice ${invoiceNumber} created in PENDING state. Configure ${params.gateway === "MIDTRANS" ? "MIDTRANS_SERVER_KEY" : "MAYAR_API_KEY"} on the server to enable live gateway checkout.`,
  };
}

export function verifyMidtransSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
}): boolean {
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) return false;
  const expected = crypto
    .createHash("sha512")
    .update(`${params.orderId}${params.statusCode}${params.grossAmount}${serverKey}`)
    .digest("hex");
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(params.signatureKey));
}

export async function verifyAndActivatePayment(params: {
  invoiceNumber: string;
  gatewayRef?: string;
  actorId?: string | null;
}): Promise<{ status: "PAID"; alreadyPaid: boolean }> {
  const txRecord = await prisma.paymentTransaction.findUnique({
    where: { invoiceNumber: params.invoiceNumber },
    include: { plan: true },
  });

  if (!txRecord) {
    throw new Error("Invoice not found.");
  }

  if (txRecord.status === "PAID") {
    return { status: "PAID", alreadyPaid: true };
  }

  await prisma.$transaction(async (tx) => {
    const updated = await tx.paymentTransaction.updateMany({
      where: { id: txRecord.id, status: { not: "PAID" } },
      data: {
        status: "PAID",
        gatewayRef: params.gatewayRef ?? txRecord.gatewayRef,
        verifiedAt: new Date(),
      },
    });

    if (updated.count === 0) return;

    if (txRecord.plan.type === "SUBSCRIPTION" && txRecord.plan.roleGranted) {
      const days = txRecord.plan.billingDays ?? 30;
      const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

      await tx.subscription.updateMany({
        where: { userId: txRecord.userId, status: "ACTIVE" },
        data: { status: "EXPIRED" },
      });

      await tx.subscription.create({
        data: {
          userId: txRecord.userId,
          planId: txRecord.planId,
          status: "ACTIVE",
          expiresAt,
        },
      });

      await tx.user.update({
        where: { id: txRecord.userId },
        data: { role: txRecord.plan.roleGranted },
      });
    }
  });

  if (txRecord.plan.creditsIncluded > 0) {
    await grantCreditsAtomic({
      userId: txRecord.userId,
      amount: txRecord.plan.creditsIncluded,
      type: "TOPUP",
      referenceId: txRecord.invoiceNumber,
      idempotencyKey: `payment-${txRecord.invoiceNumber}`,
      description: `${txRecord.plan.name} (${txRecord.invoiceNumber})`,
    });
  }

  await recordAuditLog({
    actorId: params.actorId ?? txRecord.userId,
    action: "PAYMENT_VERIFIED_AND_ACTIVATED",
    targetType: "PaymentTransaction",
    targetId: txRecord.invoiceNumber,
    details: { planSlug: txRecord.plan.slug, amountIdr: txRecord.amountIdr },
  });

  return { status: "PAID", alreadyPaid: false };
}
