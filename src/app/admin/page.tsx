"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck, Users, Wrench, CreditCard, Settings, FileText, AlertCircle } from "lucide-react";
import { SiteShell } from "@/components/SiteShell";

interface AdminPayload {
  overview: {
    totalUsers: number;
    activeTools: number;
    totalJobs: number;
    totalRevenueIdr: number;
  };
  users: Array<{
    id: string;
    email: string;
    username: string;
    fullName: string;
    role: string;
    creditBalance: number;
  }>;
  tools: Array<{
    id: string;
    name: string;
    category: string;
    accessTier: string;
    creditCost: number;
    isActive: boolean;
  }>;
  plans: Array<{
    id: string;
    slug: string;
    name: string;
    priceIdr: number;
    creditsIncluded: number;
    isActive: boolean;
  }>;
  transactions: Array<{
    id: string;
    invoiceNumber: string;
    gateway: string;
    amountIdr: number;
    status: string;
    user: { username: string };
    plan: { name: string };
  }>;
  aiConfig: {
    defaultProvider: string;
    geminiModel: string;
    openaiModel: string;
    geminiConfigured: boolean;
    openaiConfigured: boolean;
  };
  announcements: Array<{
    id: string;
    title: string;
    message: string;
    level: string;
    isActive: boolean;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    targetType: string;
    targetId: string | null;
    createdAt: string;
    actor: { username: string } | null;
  }>;
}

type AdminTab = "overview" | "users" | "tools" | "plans" | "settings" | "audit";

export default function AdminPage() {
  const [data, setData] = useState<AdminPayload | null>(null);
  const [tab, setTab] = useState<AdminTab>("overview");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [annTitle, setAnnTitle] = useState("");
  const [annMsg, setAnnMsg] = useState("");
  const [aiProvider, setAiProvider] = useState("gemini");

  const loadAdmin = () => {
    setLoading(true);
    fetch("/api/admin")
      .then(async (r) => {
        if (!r.ok) {
          const err = await r.json();
          setError(err.error || "Administrator access required.");
          setLoading(false);
          return;
        }
        const d = await r.json();
        setData(d);
        setAiProvider(d.aiConfig?.defaultProvider || "gemini");
        setLoading(false);
      })
      .catch(() => {
        setError("Failed to load admin console.");
        setLoading(false);
      });
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  const updateTool = async (id: string, patch: Record<string, unknown>) => {
    await fetch("/api/admin/tools", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    loadAdmin();
  };

  const updateUser = async (userId: string, patch: Record<string, unknown>) => {
    await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...patch }),
    });
    loadAdmin();
  };

  const updatePlan = async (id: string, patch: Record<string, unknown>) => {
    await fetch("/api/admin/plans", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    loadAdmin();
  };

  const saveAiProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings: { ai_default_provider: aiProvider } }),
    });
    loadAdmin();
  };

  const createAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMsg.trim()) return;
    await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        newAnnouncement: { title: annTitle, message: annMsg, level: "INFO" },
      }),
    });
    setAnnTitle("");
    setAnnMsg("");
    loadAdmin();
  };

  if (loading && !data) {
    return (
      <SiteShell>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <div className="dp-card p-8 h-56 animate-pulse" />
        </div>
      </SiteShell>
    );
  }

  if (error || !data) {
    return (
      <SiteShell>
        <div className="max-w-xl mx-auto px-4 py-16 text-center">
          <div className="dp-card p-8 space-y-4">
            <AlertCircle className="w-8 h-8 text-red-500 mx-auto" aria-hidden="true" />
            <h1 className="text-xl font-bold">Access Restricted</h1>
            <p className="text-sm" style={{ color: "var(--dp-text-muted)" }}>
              {error || "Administrator role required."}
            </p>
            <Link href="/auth" className="dp-btn-primary inline-flex items-center px-5 text-sm">
              Sign In as Admin
            </Link>
          </div>
        </div>
      </SiteShell>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "overview", label: "Overview", icon: ShieldCheck },
    { id: "users", label: "Users", icon: Users },
    { id: "tools", label: "Tools", icon: Wrench },
    { id: "plans", label: "Plans & Payments", icon: CreditCard },
    { id: "settings", label: "AI & System", icon: Settings },
    { id: "audit", label: "Audit Logs", icon: FileText },
  ];

  return (
    <SiteShell>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Admin Control Panel</h1>
            <p className="text-sm" style={{ color: "var(--dp-text-muted)" }}>
              Manage users, roles, tool pricing, membership plans, AI providers, and audit trails.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors"
              style={{
                backgroundColor: tab === t.id ? "var(--dp-accent)" : "var(--dp-surface-2)",
                color: tab === t.id ? "#ffffff" : "var(--dp-text-muted)",
              }}
            >
              <t.icon className="w-3.5 h-3.5" aria-hidden="true" />
              {t.label}
            </button>
          ))}
        </div>

        {tab === "overview" && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="dp-card p-5">
              <div className="text-xs" style={{ color: "var(--dp-text-muted)" }}>Registered Users</div>
              <div className="text-2xl font-extrabold mt-1">{data.overview.totalUsers}</div>
            </div>
            <div className="dp-card p-5">
              <div className="text-xs" style={{ color: "var(--dp-text-muted)" }}>Active Tools</div>
              <div className="text-2xl font-extrabold mt-1">{data.overview.activeTools}</div>
            </div>
            <div className="dp-card p-5">
              <div className="text-xs" style={{ color: "var(--dp-text-muted)" }}>Recent Jobs</div>
              <div className="text-2xl font-extrabold mt-1">{data.overview.totalJobs}</div>
            </div>
            <div className="dp-card p-5">
              <div className="text-xs" style={{ color: "var(--dp-text-muted)" }}>Verified Revenue</div>
              <div className="text-2xl font-extrabold mt-1">
                Rp {data.overview.totalRevenueIdr.toLocaleString("id-ID")}
              </div>
            </div>
          </div>
        )}

        {tab === "users" && (
          <div className="dp-card p-5 space-y-4">
            <h2 className="font-bold text-base">User & Role Management</h2>
            <div tabIndex={0} role="region" aria-label="Users Table" className="table-wrapper">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b text-xs uppercase" style={{ borderColor: "var(--dp-border)", color: "var(--dp-text-muted)" }}>
                    <th className="py-2 pr-4">User</th>
                    <th className="py-2 pr-4">Role</th>
                    <th className="py-2 pr-4">Credits</th>
                    <th className="py-2">Quick Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.users.map((u) => (
                    <tr key={u.id} className="border-b" style={{ borderColor: "var(--dp-border)" }}>
                      <td className="py-2.5 pr-4">
                        <div className="font-semibold">{u.fullName}</div>
                        <div className="text-xs" style={{ color: "var(--dp-text-muted)" }}>
                          @{u.username} · {u.email}
                        </div>
                      </td>
                      <td className="py-2.5 pr-4">
                        <select
                          aria-label={`Role for ${u.username}`}
                          className="dp-input px-2 text-xs"
                          value={u.role}
                          onChange={(e) => updateUser(u.id, { role: e.target.value })}
                        >
                          <option value="FREE">FREE</option>
                          <option value="PRO">PRO</option>
                          <option value="PREMIUM">PREMIUM</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                      <td className="py-2.5 pr-4 font-mono">{u.creditBalance}</td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => updateUser(u.id, { grantCredits: 50, reason: "Admin bonus" })}
                          className="dp-btn-secondary px-3 text-xs"
                        >
                          +50 Credits
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "tools" && (
          <div className="dp-card p-5 space-y-4">
            <h2 className="font-bold text-base">Tool Engine Configuration</h2>
            <div tabIndex={0} role="region" aria-label="Tools Table" className="table-wrapper">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b text-xs uppercase" style={{ borderColor: "var(--dp-border)", color: "var(--dp-text-muted)" }}>
                    <th className="py-2 pr-4">Tool</th>
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 pr-4">Tier</th>
                    <th className="py-2 pr-4">Credit Cost</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.tools.map((t) => (
                    <tr key={t.id} className="border-b" style={{ borderColor: "var(--dp-border)" }}>
                      <td className="py-2.5 pr-4 font-semibold">{t.name}</td>
                      <td className="py-2.5 pr-4 text-xs">{t.category}</td>
                      <td className="py-2.5 pr-4">
                        <select
                          aria-label={`Tier for ${t.name}`}
                          className="dp-input px-2 text-xs"
                          value={t.accessTier}
                          onChange={(e) => updateTool(t.id, { accessTier: e.target.value })}
                        >
                          <option value="FREE">FREE</option>
                          <option value="PRO">PRO</option>
                          <option value="PREMIUM">PREMIUM</option>
                        </select>
                      </td>
                      <td className="py-2.5 pr-4">
                        <input
                          aria-label={`Credit cost for ${t.name}`}
                          type="number"
                          min={0}
                          className="dp-input w-20 px-2 text-xs"
                          defaultValue={t.creditCost}
                          onBlur={(e) => updateTool(t.id, { creditCost: Number(e.target.value) })}
                        />
                      </td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => updateTool(t.id, { isActive: !t.isActive })}
                          className="px-3 py-1.5 rounded text-xs font-semibold"
                          style={{
                            backgroundColor: t.isActive ? "rgba(34, 197, 94, 0.14)" : "rgba(239, 68, 68, 0.14)",
                            color: t.isActive ? "var(--dp-success)" : "var(--dp-danger)",
                          }}
                        >
                          {t.isActive ? "Active" : "Disabled"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "plans" && (
          <div className="space-y-6">
            <div className="dp-card p-5 space-y-4">
              <h2 className="font-bold text-base">Configurable Pricing & Credit Plans</h2>
              <div tabIndex={0} role="region" aria-label="Plans Table" className="table-wrapper">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b text-xs uppercase" style={{ borderColor: "var(--dp-border)", color: "var(--dp-text-muted)" }}>
                      <th className="py-2 pr-4">Plan</th>
                      <th className="py-2 pr-4">Price (IDR)</th>
                      <th className="py-2 pr-4">Credits</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.plans.map((p) => (
                      <tr key={p.id} className="border-b" style={{ borderColor: "var(--dp-border)" }}>
                        <td className="py-2.5 pr-4 font-semibold">{p.name}</td>
                        <td className="py-2.5 pr-4">
                          <input
                            aria-label={`Price IDR for ${p.name}`}
                            type="number"
                            min={0}
                            className="dp-input w-32 px-2 text-xs"
                            defaultValue={p.priceIdr}
                            onBlur={(e) => updatePlan(p.id, { priceIdr: Number(e.target.value) })}
                          />
                        </td>
                        <td className="py-2.5 pr-4">
                          <input
                            aria-label={`Credits for ${p.name}`}
                            type="number"
                            min={0}
                            className="dp-input w-24 px-2 text-xs"
                            defaultValue={p.creditsIncluded}
                            onBlur={(e) => updatePlan(p.id, { creditsIncluded: Number(e.target.value) })}
                          />
                        </td>
                        <td className="py-2.5">
                          <button
                            type="button"
                            onClick={() => updatePlan(p.id, { isActive: !p.isActive })}
                            className="dp-btn-secondary px-3 text-xs"
                          >
                            {p.isActive ? "Active" : "Hidden"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="dp-card p-5 space-y-4">
              <h2 className="font-bold text-base">Recent Payment Transactions</h2>
              <div tabIndex={0} role="region" aria-label="Transactions Table" className="table-wrapper">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b uppercase" style={{ borderColor: "var(--dp-border)", color: "var(--dp-text-muted)" }}>
                      <th className="py-2 pr-3">Invoice</th>
                      <th className="py-2 pr-3">User</th>
                      <th className="py-2 pr-3">Gateway</th>
                      <th className="py-2 pr-3">Amount</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.transactions.map((tx) => (
                      <tr key={tx.id} className="border-b" style={{ borderColor: "var(--dp-border)" }}>
                        <td className="py-2 pr-3 font-mono">{tx.invoiceNumber}</td>
                        <td className="py-2 pr-3">@{tx.user.username}</td>
                        <td className="py-2 pr-3">{tx.gateway}</td>
                        <td className="py-2 pr-3">Rp {tx.amountIdr.toLocaleString("id-ID")}</td>
                        <td className="py-2 font-mono font-semibold">{tx.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === "settings" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={saveAiProvider} className="dp-card p-5 space-y-4">
              <h2 className="font-bold text-base">AI Provider Configuration</h2>
              <div className="text-xs space-y-1" style={{ color: "var(--dp-text-muted)" }}>
                <div>Gemini API Key: {data.aiConfig.geminiConfigured ? "Configured" : "Not configured"}</div>
                <div>OpenAI API Key: {data.aiConfig.openaiConfigured ? "Configured" : "Not configured"}</div>
              </div>
              <div>
                <label htmlFor="ai-provider-select" className="block text-xs font-medium mb-1">
                  Default AI Provider
                </label>
                <select
                  id="ai-provider-select"
                  className="dp-input w-full px-3 text-sm"
                  value={aiProvider}
                  onChange={(e) => setAiProvider(e.target.value)}
                >
                  <option value="gemini">Google Gemini ({data.aiConfig.geminiModel})</option>
                  <option value="openai">OpenAI ({data.aiConfig.openaiModel})</option>
                </select>
              </div>
              <button type="submit" className="dp-btn-primary px-5 text-sm">
                Save AI Configuration
              </button>
            </form>

            <form onSubmit={createAnnouncement} className="dp-card p-5 space-y-4">
              <h2 className="font-bold text-base">Publish Platform Announcement</h2>
              <div>
                <label htmlFor="ann-title" className="block text-xs font-medium mb-1">Title</label>
                <input
                  id="ann-title"
                  type="text"
                  className="dp-input w-full px-3 text-sm"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="ann-msg" className="block text-xs font-medium mb-1">Message</label>
                <textarea
                  id="ann-msg"
                  rows={3}
                  className="dp-input w-full p-3 text-sm"
                  value={annMsg}
                  onChange={(e) => setAnnMsg(e.target.value)}
                />
              </div>
              <button type="submit" className="dp-btn-primary px-5 text-sm">
                Publish Announcement
              </button>
            </form>
          </div>
        )}

        {tab === "audit" && (
          <div className="dp-card p-5 space-y-4">
            <h2 className="font-bold text-base">Security & Admin Audit Logs</h2>
            <div tabIndex={0} role="region" aria-label="Audit Logs" className="table-wrapper">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b uppercase" style={{ borderColor: "var(--dp-border)", color: "var(--dp-text-muted)" }}>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Actor</th>
                    <th className="py-2 pr-3">Target</th>
                    <th className="py-2">Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {data.auditLogs.map((log) => (
                    <tr key={log.id} className="border-b" style={{ borderColor: "var(--dp-border)" }}>
                      <td className="py-2 pr-3 font-mono font-semibold">{log.action}</td>
                      <td className="py-2 pr-3">{log.actor?.username ?? "system"}</td>
                      <td className="py-2 pr-3">{log.targetType} {log.targetId ? `(${log.targetId})` : ""}</td>
                      <td className="py-2" style={{ color: "var(--dp-text-muted)" }}>
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </SiteShell>
  );
}
