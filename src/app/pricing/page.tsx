"use client";

import React, { useEffect, useState } from "react";
import { Check, CreditCard, ShieldCheck, AlertCircle } from "lucide-react";
import { SiteShell } from "@/components/SiteShell";

interface PlanItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  type: string;
  priceIdr: number;
  priceUsdCents: number;
  billingDays: number | null;
  creditsIncluded: number;
  maxFileSizeMb: number;
  features: string[];
}

interface CheckoutResult {
  invoiceNumber: string;
  gateway: string;
  amountIdr: number;
  status: string;
  checkoutUrl: string | null;
  gatewayConfigured: boolean;
  instructions: string;
}

export default function PricingPage() {
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [gateway, setGateway] = useState<"MIDTRANS" | "MAYAR">("MIDTRANS");
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<CheckoutResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/plans")
      .then((r) => r.json())
      .then((d) => {
        setPlans(d.plans || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const formatIdr = (amount: number) =>
    new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);

  const handleCheckout = async (planId: string) => {
    setError(null);
    setCheckout(null);
    setSubmittingId(planId);
    try {
      const res = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId, gateway }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Checkout failed.");
        return;
      }
      setCheckout(data);
    } catch {
      setError("Network error while creating invoice.");
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <SiteShell>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Membership Plans & Credit Packs
            </h1>
            <p className="text-sm mt-2" style={{ color: "var(--dp-text-muted)" }}>
              All pricing is administrator-configurable. Payments are verified server-side before activation.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="gateway-select" className="text-xs font-semibold">
              Indonesian Gateway:
            </label>
            <select
              id="gateway-select"
              className="dp-input px-3 text-sm"
              value={gateway}
              onChange={(e) => setGateway(e.target.value as "MIDTRANS" | "MAYAR")}
            >
              <option value="MIDTRANS">Midtrans (QRIS / VA / E-Wallet)</option>
              <option value="MAYAR">Mayar (ID / MY Checkout)</option>
            </select>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="dp-card p-4 text-sm flex items-center gap-2.5"
            style={{ borderColor: "var(--dp-danger)", color: "var(--dp-danger)" }}
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {checkout && (
          <div className="dp-card p-5 space-y-3 border-blue-500">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 font-bold">
                <CreditCard className="w-4 h-4 text-blue-500" aria-hidden="true" />
                <span>Invoice Created: {checkout.invoiceNumber}</span>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded" style={{ backgroundColor: "var(--dp-accent-soft)", color: "var(--dp-accent)" }}>
                {checkout.status} · {formatIdr(checkout.amountIdr)}
              </span>
            </div>
            <p className="text-sm" style={{ color: "var(--dp-text-muted)" }}>
              {checkout.instructions}
            </p>
            {checkout.checkoutUrl && (
              <a
                href={checkout.checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="dp-btn-primary inline-flex items-center px-5 text-sm"
              >
                Proceed to {checkout.gateway} Checkout ↗
              </a>
            )}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="dp-card p-6 h-72 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {plans.map((plan) => (
              <div key={plan.id} className="dp-card p-6 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span
                      className="text-xs font-bold uppercase px-2 py-0.5 rounded"
                      style={{ backgroundColor: "var(--dp-surface-2)", color: "var(--dp-accent)" }}
                    >
                      {plan.type === "SUBSCRIPTION" ? "Membership" : "Credit Top-Up"}
                    </span>
                    {plan.billingDays && (
                      <span className="text-xs" style={{ color: "var(--dp-text-muted)" }}>
                        {plan.billingDays} days
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="text-xl font-bold">{plan.name}</h2>
                    <p className="text-xs mt-1" style={{ color: "var(--dp-text-muted)" }}>
                      {plan.description}
                    </p>
                  </div>

                  <div>
                    <div className="text-3xl font-extrabold tracking-tight">
                      {plan.priceIdr === 0 ? "Free" : formatIdr(plan.priceIdr)}
                    </div>
                    {plan.priceUsdCents > 0 && (
                      <div className="text-xs mt-0.5" style={{ color: "var(--dp-text-muted)" }}>
                        ≈ ${(plan.priceUsdCents / 100).toFixed(2)} USD
                      </div>
                    )}
                  </div>

                  <ul className="space-y-2 text-sm">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {plan.priceIdr === 0 ? (
                  <div
                    className="py-2.5 px-4 rounded-lg text-center text-xs font-semibold"
                    style={{ backgroundColor: "var(--dp-surface-2)", color: "var(--dp-text-muted)" }}
                  >
                    Included with every account
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={submittingId === plan.id}
                    onClick={() => handleCheckout(plan.id)}
                    className="dp-btn-primary w-full text-sm"
                  >
                    {submittingId === plan.id ? "Creating Invoice..." : `Select ${plan.name}`}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="dp-card-subtle p-4 flex items-center gap-3 text-xs" style={{ color: "var(--dp-text-muted)" }}>
          <ShieldCheck className="w-5 h-5 text-blue-500 shrink-0" aria-hidden="true" />
          <span>
            DEKA POST never trusts client-side payment status. All invoices remain PENDING until verified by signed server-side gateway webhooks.
          </span>
        </div>
      </div>
    </SiteShell>
  );
}
