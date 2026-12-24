import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyMidtransSignature, verifyAndActivatePayment } from "@/lib/payments/gateway";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    // Midtrans webhook verification
    if (body.order_id && body.status_code && body.gross_amount && body.signature_key) {
      const valid = verifyMidtransSignature({
        orderId: String(body.order_id),
        statusCode: String(body.status_code),
        grossAmount: String(body.gross_amount),
        signatureKey: String(body.signature_key),
      });

      if (!valid) {
        return NextResponse.json({ error: "Invalid Midtrans signature" }, { status: 403 });
      }

      if (body.transaction_status === "settlement" || body.transaction_status === "capture") {
        await verifyAndActivatePayment({
          invoiceNumber: String(body.order_id),
          gatewayRef: body.transaction_id ? String(body.transaction_id) : undefined,
        });
      } else if (body.transaction_status === "expire" || body.transaction_status === "cancel" || body.transaction_status === "deny") {
        await prisma.paymentTransaction.updateMany({
          where: { invoiceNumber: String(body.order_id), status: "PENDING" },
          data: { status: body.transaction_status === "expire" ? "EXPIRED" : "FAILED" },
        });
      }

      return NextResponse.json({ ok: true });
    }

    // Mayar webhook verification (requires MAYAR_WEBHOOK_SECRET header match)
    const mayarSecret = process.env.MAYAR_WEBHOOK_SECRET;
    const incomingToken = req.headers.get("x-callback-token") || req.headers.get("authorization")?.replace("Bearer ", "");
    if (mayarSecret && incomingToken && incomingToken === mayarSecret && body?.data?.status === "SUCCESS") {
      const desc = String(body?.data?.description || "");
      const match = desc.match(/INV-DP-\d{8}-[A-F0-9]+/);
      if (match) {
        await verifyAndActivatePayment({
          invoiceNumber: match[0],
          gatewayRef: body?.data?.id ? String(body.data.id) : undefined,
        });
        return NextResponse.json({ ok: true });
      }
    }

    return NextResponse.json({ error: "Unrecognized or unverified webhook payload" }, { status: 400 });
  } catch (err) {
    console.error("Webhook error:", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
