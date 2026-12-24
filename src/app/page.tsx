import Link from "next/link";
import {
  ArrowRight,
  Cpu,
  Shield,
  Zap,
  Layers,
  Image as ImageIcon,
  FileSearch,
  Sparkles,
  Share2,
  Code2,
  CheckSquare,
  Film,
} from "lucide-react";
import { SiteShell } from "@/components/SiteShell";
import { ensureSeeded } from "@/lib/seed";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { TOOL_CATEGORIES, type ToolCategory } from "@/lib/tools/types";

const CATEGORY_ICONS: Record<ToolCategory, React.ComponentType<{ className?: string }>> = {
  MEDIA: Film,
  IMAGE: ImageIcon,
  FILE: FileSearch,
  AI: Sparkles,
  SOCIAL: Share2,
  DEVELOPER: Code2,
  PRODUCTIVITY: CheckSquare,
};

export default async function HomePage() {
  await ensureSeeded();
  const [user, tools, announcements] = await Promise.all([
    getCurrentUser(),
    prisma.toolConfig.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.announcement.findMany({ where: { isActive: true }, orderBy: { createdAt: "desc" }, take: 1 }),
  ]);

  const categories = Object.values(TOOL_CATEGORIES);

  return (
    <SiteShell initialUser={user}>
      {/* Active Platform Announcement */}
      {announcements[0] && (
        <div
          className="border-b px-4 py-2.5 text-center text-xs sm:text-sm font-medium"
          style={{
            borderColor: "var(--dp-border)",
            backgroundColor: "var(--dp-accent-soft)",
            color: "var(--dp-accent)",
          }}
        >
          <strong>{announcements[0].title}:</strong> {announcements[0].message}
        </div>
      )}

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-10 md:pt-16 md:pb-14">
        <div className="max-w-3xl space-y-6">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-md text-xs font-semibold tracking-wide uppercase"
            style={{ backgroundColor: "var(--dp-surface-2)", color: "var(--dp-accent)" }}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Modular Digital Tools Ecosystem</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
            Precision digital tools for creators, engineers, and teams.
          </h1>

          <p className="text-base sm:text-lg leading-relaxed" style={{ color: "var(--dp-text-muted)" }}>
            DEKA POST unifies media quality inspection, Sharp-powered image optimization,
            cryptographic file verification, AI writing & translation, and developer utilities
            inside one fast, credit-transparent workspace.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/tools"
              className="dp-btn-primary px-6 text-sm flex items-center gap-2"
            >
              <span>Explore {tools.length} Live Tools</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              href="/pricing"
              className="dp-btn-secondary px-5 text-sm flex items-center gap-2"
            >
              <span>View Plans & Credits</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Architecture Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="dp-card p-5 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Zap className="w-4 h-4 text-blue-500" aria-hidden="true" />
              <span>Centralized Tool Engine</span>
            </div>
            <p className="text-sm" style={{ color: "var(--dp-text-muted)" }}>
              Every tool enforces strict Zod input schemas, deterministic execution, lifecycle tracking, and automatic credit refunds on failure.
            </p>
          </div>
          <div className="dp-card p-5 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Shield className="w-4 h-4 text-blue-500" aria-hidden="true" />
              <span>Server-Verified Security</span>
            </div>
            <p className="text-sm" style={{ color: "var(--dp-text-muted)" }}>
              Role-based authorization, atomic credit ledger transactions, and webhook-verified Indonesian payment gateways (Midtrans & Mayar).
            </p>
          </div>
          <div className="dp-card p-5 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Cpu className="w-4 h-4 text-blue-500" aria-hidden="true" />
              <span>Hybrid & Modular AI</span>
            </div>
            <p className="text-sm" style={{ color: "var(--dp-text-muted)" }}>
              Deterministic utilities run with zero AI overhead, while AI Studio routes cleanly through configurable Gemini & OpenAI providers.
            </p>
          </div>
        </div>
      </section>

      {/* Modules Overview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Product Modules</h2>
            <p className="text-sm" style={{ color: "var(--dp-text-muted)" }}>
              7 independent modules designed for zero-rewrite expansion.
            </p>
          </div>
          <Link href="/tools" className="text-sm font-semibold text-blue-500 hover:underline">
            All tools →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.id];
            const count = tools.filter((t) => t.category === cat.id).length;
            return (
              <Link
                key={cat.id}
                href={`/tools?category=${cat.id}`}
                className="dp-card p-5 flex flex-col justify-between gap-4 transition-colors hover:border-blue-500"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: "var(--dp-accent-soft)", color: "var(--dp-accent)" }}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded" style={{ backgroundColor: "var(--dp-surface-2)", color: "var(--dp-text-muted)" }}>
                      {count} {count === 1 ? "tool" : "tools"}
                    </span>
                  </div>
                  <h3 className="font-bold text-base">{cat.label}</h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--dp-text-muted)" }}>
                    {cat.description}
                  </p>
                </div>
                <span className="text-xs font-semibold text-blue-500">Open module →</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Live Tools */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
        <div className="mb-6">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Ready-to-Use Tools</h2>
          <p className="text-sm" style={{ color: "var(--dp-text-muted)" }}>
            Launch any tool workspace directly—no placeholder UIs.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {tools.slice(0, 6).map((t) => (
            <Link
              key={t.id}
              href={`/tools/${t.id}`}
              className="dp-card p-5 flex flex-col justify-between gap-4 transition-colors hover:border-blue-500"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span style={{ color: "var(--dp-accent)" }}>{t.category}</span>
                  <span className="px-2 py-0.5 rounded" style={{ backgroundColor: "var(--dp-surface-2)" }}>
                    {t.creditCost === 0 ? "FREE" : `${t.creditCost} Credits`}
                  </span>
                </div>
                <h3 className="font-bold text-base">{t.name}</h3>
                <p className="text-xs leading-relaxed" style={{ color: "var(--dp-text-muted)" }}>
                  {t.description}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t" style={{ borderColor: "var(--dp-border)" }}>
                <span style={{ color: "var(--dp-text-muted)" }}>Tier: {t.accessTier}</span>
                <span className="font-semibold text-blue-500">Launch →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
