"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Coins, Activity, Bookmark, CreditCard, ArrowRight } from "lucide-react";
import { SiteShell } from "@/components/SiteShell";

interface DashboardData {
  user: {
    id: string;
    email: string;
    username: string;
    fullName: string;
    role: string;
    creditBalance: number;
  };
  subscription: {
    planName: string;
    expiresAt: string;
    maxFileSizeMb: number;
    dailyQuota: number;
  } | null;
  stats: {
    totalJobs: number;
    completedJobs: number;
    totalCreditsSpent: number;
    savedCount: number;
  };
  jobs: Array<{
    id: string;
    toolId: string;
    status: string;
    creditsCharged: number;
    creditsRefunded: boolean;
    durationMs: number | null;
    createdAt: string;
  }>;
  ledger: Array<{
    id: string;
    amount: number;
    balanceAfter: number;
    type: string;
    description: string;
    createdAt: string;
  }>;
  transactions: Array<{
    id: string;
    invoiceNumber: string;
    gateway: string;
    amountIdr: number;
    status: string;
    plan: { name: string };
    createdAt: string;
  }>;
  savedToolIds: string[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    fetch("/api/dashboard")
      .then(async (r) => {
        if (r.status === 401) {
          setUnauth(true);
          setLoading(false);
          return;
        }
        const d = await r.json();
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <SiteShell>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <div className="dp-card p-8 h-48 animate-pulse" />
        </div>
      </SiteShell>
    );
  }

  if (unauth || !data) {
    return (
      <SiteShell>
        <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
          <div className="dp-card p-8 space-y-4">
            <h1 className="text-2xl font-bold">Sign in to view your Dashboard</h1>
            <p className="text-sm" style={{ color: "var(--dp-text-muted)" }}>
              Track your credit balance, processing jobs, saved tools, and payment invoices.
            </p>
            <Link href="/auth" className="dp-btn-primary inline-flex items-center px-6 text-sm">
              Sign In / Register
            </Link>
          </div>
        </div>
      </SiteShell>
    );
  }

  return (
    <SiteShell initialUser={data.user}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome, {data.user.fullName}
            </h1>
            <p className="text-sm mt-1" style={{ color: "var(--dp-text-muted)" }}>
              @{data.user.username} · {data.user.email} · Tier:{" "}
              <strong style={{ color: "var(--dp-accent)" }}>{data.user.role}</strong>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/tools" className="dp-btn-secondary px-4 text-sm flex items-center gap-1.5">
              <span>Open Tools</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link href="/pricing" className="dp-btn-primary px-4 text-sm flex items-center gap-1.5">
              <CreditCard className="w-4 h-4" aria-hidden="true" />
              <span>Top Up Credits</span>
            </Link>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="dp-card p-5 space-y-1">
            <div className="flex items-center justify-between text-xs" style={{ color: "var(--dp-text-muted)" }}>
              <span>Credit Balance</span>
              <Coins className="w-4 h-4 text-blue-500" aria-hidden="true" />
            </div>
            <div className="text-2xl font-extrabold">{data.user.creditBalance}</div>
          </div>
          <div className="dp-card p-5 space-y-1">
            <div className="flex items-center justify-between text-xs" style={{ color: "var(--dp-text-muted)" }}>
              <span>Completed Jobs</span>
              <Activity className="w-4 h-4 text-emerald-500" aria-hidden="true" />
            </div>
            <div className="text-2xl font-extrabold">
              {data.stats.completedJobs} <span className="text-xs font-normal">/ {data.stats.totalJobs}</span>
            </div>
          </div>
          <div className="dp-card p-5 space-y-1">
            <div className="flex items-center justify-between text-xs" style={{ color: "var(--dp-text-muted)" }}>
              <span>Credits Used</span>
              <Coins className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="text-2xl font-extrabold">{data.stats.totalCreditsSpent}</div>
          </div>
          <div className="dp-card p-5 space-y-1">
            <div className="flex items-center justify-between text-xs" style={{ color: "var(--dp-text-muted)" }}>
              <span>Saved Tools</span>
              <Bookmark className="w-4 h-4 text-blue-500" aria-hidden="true" />
            </div>
            <div className="text-2xl font-extrabold">{data.stats.savedCount}</div>
          </div>
        </div>

        {/* Saved Tools */}
        {data.savedToolIds.length > 0 && (
          <div className="dp-card p-5 space-y-3">
            <h2 className="font-bold text-base">Saved Tools</h2>
            <div className="flex flex-wrap gap-2">
              {data.savedToolIds.map((id) => (
                <Link
                  key={id}
                  href={`/tools/${id}`}
                  className="dp-btn-secondary px-3.5 text-xs flex items-center gap-1.5"
                >
                  <span>{id}</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Recent Processing Jobs */}
        <div className="dp-card p-5 space-y-4">
          <h2 className="font-bold text-base">Recent Processing Jobs</h2>
          <div tabIndex={0} role="region" aria-label="Recent Processing Jobs" className="table-wrapper">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b text-xs uppercase" style={{ borderColor: "var(--dp-border)", color: "var(--dp-text-muted)" }}>
                  <th className="py-2.5 pr-4">Tool</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Credits</th>
                  <th className="py-2.5 pr-4">Duration</th>
                  <th className="py-2.5">Date</th>
                </tr>
              </thead>
              <tbody>
                {data.jobs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-xs" style={{ color: "var(--dp-text-muted)" }}>
                      No processing jobs recorded yet.
                    </td>
                  </tr>
                ) : (
                  data.jobs.map((job) => (
                    <tr key={job.id} className="border-b" style={{ borderColor: "var(--dp-border)" }}>
                      <td className="py-2.5 pr-4 font-medium">
                        <Link href={`/tools/${job.toolId}`} className="text-blue-500 hover:underline">
                          {job.toolId}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-4 text-xs font-mono">{job.status}</td>
                      <td className="py-2.5 pr-4 text-xs">
                        {job.creditsCharged} {job.creditsRefunded ? "(Refunded)" : ""}
                      </td>
                      <td className="py-2.5 pr-4 text-xs">{job.durationMs ? `${job.durationMs} ms` : "—"}</td>
                      <td className="py-2.5 text-xs" style={{ color: "var(--dp-text-muted)" }}>
                        {new Date(job.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Credit Ledger & Transactions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="dp-card p-5 space-y-4">
            <h2 className="font-bold text-base">Credit Ledger</h2>
            <div tabIndex={0} role="region" aria-label="Credit Ledger" className="table-wrapper">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b uppercase" style={{ borderColor: "var(--dp-border)", color: "var(--dp-text-muted)" }}>
                    <th className="py-2 pr-3">Description</th>
                    <th className="py-2 pr-3">Delta</th>
                    <th className="py-2">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {data.ledger.map((l) => (
                    <tr key={l.id} className="border-b" style={{ borderColor: "var(--dp-border)" }}>
                      <td className="py-2 pr-3">{l.description}</td>
                      <td className={`py-2 pr-3 font-mono font-semibold ${l.amount >= 0 ? "text-emerald-500" : "text-amber-500"}`}>
                        {l.amount >= 0 ? `+${l.amount}` : l.amount}
                      </td>
                      <td className="py-2 font-mono">{l.balanceAfter}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="dp-card p-5 space-y-4">
            <h2 className="font-bold text-base">Payment Invoices</h2>
            <div tabIndex={0} role="region" aria-label="Payment Invoices" className="table-wrapper">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b uppercase" style={{ borderColor: "var(--dp-border)", color: "var(--dp-text-muted)" }}>
                    <th className="py-2 pr-3">Invoice</th>
                    <th className="py-2 pr-3">Plan</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.transactions.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center" style={{ color: "var(--dp-text-muted)" }}>
                        No payment invoices yet.
                      </td>
                    </tr>
                  ) : (
                    data.transactions.map((tx) => (
                      <tr key={tx.id} className="border-b" style={{ borderColor: "var(--dp-border)" }}>
                        <td className="py-2 pr-3 font-mono">{tx.invoiceNumber}</td>
                        <td className="py-2 pr-3">{tx.plan.name}</td>
                        <td className="py-2 pr-3">Rp {tx.amountIdr.toLocaleString("id-ID")}</td>
                        <td className="py-2 font-mono font-semibold">{tx.status}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </SiteShell>
  );
}
