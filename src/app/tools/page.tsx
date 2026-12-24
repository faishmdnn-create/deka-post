"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, ArrowRight, Bookmark } from "lucide-react";
import { SiteShell } from "@/components/SiteShell";
import type { ToolMeta } from "@/components/ToolWorkspace";

interface CategoryMeta {
  id: string;
  label: string;
  shortLabel: string;
}

function ToolsCatalogContent() {
  const searchParams = useSearchParams();
  const initialCat = searchParams.get("category") || "ALL";

  const [tools, setTools] = useState<ToolMeta[]>([]);
  const [categories, setCategories] = useState<CategoryMeta[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCat);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/tools")
      .then((r) => r.json())
      .then((d) => {
        setTools(d.tools || []);
        setCategories(d.categories || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const filtered = tools.filter((t) => {
    if (!t.isActive) return false;
    if (selectedCategory !== "ALL" && t.category !== selectedCategory) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Tool Catalog</h1>
          <p className="text-sm mt-1" style={{ color: "var(--dp-text-muted)" }}>
            Select a utility across Media, Image, File, AI, Social, Developer, and Productivity modules.
          </p>
        </div>

        <search className="w-full md:w-80">
          <label htmlFor="tool-search" className="sr-only">Search tools</label>
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: "var(--dp-text-muted)" }}
              aria-hidden="true"
            />
            <input
              id="tool-search"
              type="search"
              placeholder="Search tools..."
              className="dp-input w-full pl-9 pr-3 text-sm"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </search>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedCategory("ALL")}
          className="px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors"
          style={{
            backgroundColor: selectedCategory === "ALL" ? "var(--dp-accent)" : "var(--dp-surface-2)",
            color: selectedCategory === "ALL" ? "#ffffff" : "var(--dp-text-muted)",
          }}
        >
          All Modules ({tools.filter((t) => t.isActive).length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.id)}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors"
            style={{
              backgroundColor: selectedCategory === cat.id ? "var(--dp-accent)" : "var(--dp-surface-2)",
              color: selectedCategory === cat.id ? "#ffffff" : "var(--dp-text-muted)",
            }}
          >
            {cat.shortLabel}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="dp-card p-5 h-44 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="dp-card p-10 text-center text-sm" style={{ color: "var(--dp-text-muted)" }}>
          No matching tools found. Try clearing your search or category filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((t) => (
            <Link
              key={t.id}
              href={`/tools/${t.id}`}
              className="dp-card p-5 flex flex-col justify-between gap-4 transition-colors hover:border-blue-500"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span style={{ color: "var(--dp-accent)" }}>{t.category}</span>
                  <div className="flex items-center gap-1.5">
                    {t.isSaved && <Bookmark className="w-3.5 h-3.5 fill-blue-500 text-blue-500" aria-label="Saved" />}
                    <span className="px-2 py-0.5 rounded" style={{ backgroundColor: "var(--dp-surface-2)" }}>
                      {t.creditCost === 0 ? "0 Credits" : `${t.creditCost} Credits`}
                    </span>
                  </div>
                </div>
                <h2 className="font-bold text-base">{t.name}</h2>
                <p className="text-xs leading-relaxed" style={{ color: "var(--dp-text-muted)" }}>
                  {t.description}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs pt-3 border-t" style={{ borderColor: "var(--dp-border)" }}>
                <span style={{ color: "var(--dp-text-muted)" }}>
                  {t.accessTier} · {t.processingMode}
                </span>
                <span className="font-semibold text-blue-500 flex items-center gap-1">
                  Open <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ToolsPage() {
  return (
    <SiteShell>
      <Suspense fallback={<div className="max-w-7xl mx-auto p-6">Loading catalog...</div>}>
        <ToolsCatalogContent />
      </Suspense>
    </SiteShell>
  );
}
