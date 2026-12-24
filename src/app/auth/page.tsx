"use client";

import React, { useState } from "react";
import { Eye, EyeOff, AlertCircle, CheckCircle2, Lock } from "lucide-react";
import { SiteShell } from "@/components/SiteShell";

type AuthTab = "login" | "register" | "recover";

export default function AuthPage() {
  const [tab, setTab] = useState<AuthTab>("login");
  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      if (tab === "login") {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifier, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Sign in failed.");
          setLoading(false);
          return;
        }
        window.location.href = data.user?.role === "ADMIN" ? "/admin" : "/dashboard";
        return;
      }

      if (tab === "register") {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, username, fullName, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Registration failed.");
          setLoading(false);
          return;
        }
        window.location.href = "/dashboard";
        return;
      }

      // recover
      const res = await fetch("/api/auth/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request", email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Recovery request failed.");
      } else {
        setSuccess(data.message);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SiteShell>
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="dp-card p-6 sm:p-8 space-y-6">
          <div className="space-y-1 text-center">
            <div
              className="w-11 h-11 rounded-xl mx-auto flex items-center justify-center mb-3"
              style={{ backgroundColor: "var(--dp-accent-soft)", color: "var(--dp-accent)" }}
            >
              <Lock className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {tab === "login"
                ? "Sign in to DEKA POST"
                : tab === "register"
                ? "Create your account"
                : "Recover password"}
            </h1>
            <p className="text-xs" style={{ color: "var(--dp-text-muted)" }}>
              {tab === "login"
                ? "Access your dashboard, credits, and saved tools."
                : tab === "register"
                ? "Start with 25 free processing credits."
                : "Enter your account email to request a recovery token."}
            </p>
          </div>

          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-lg"
            style={{ backgroundColor: "var(--dp-surface-2)" }}
            role="tablist"
            aria-label="Authentication mode"
          >
            {(["login", "register", "recover"] as AuthTab[]).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => {
                  setTab(t);
                  setError(null);
                  setSuccess(null);
                }}
                className="py-2 rounded-md text-xs font-semibold capitalize transition-colors"
                style={{
                  backgroundColor: tab === t ? "var(--dp-surface)" : "transparent",
                  color: tab === t ? "var(--dp-text)" : "var(--dp-text-muted)",
                }}
              >
                {t === "login" ? "Sign In" : t === "register" ? "Register" : "Recover"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === "login" && (
              <div>
                <label htmlFor="auth-identifier" className="block text-sm font-medium mb-1">
                  Email or Username
                </label>
                <input
                  id="auth-identifier"
                  name="identifier"
                  type="text"
                  required
                  autoComplete="username"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="dp-input w-full px-3"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
              </div>
            )}

            {tab === "register" && (
              <>
                <div>
                  <label htmlFor="auth-fullname" className="block text-sm font-medium mb-1">
                    Full Name
                  </label>
                  <input
                    id="auth-fullname"
                    name="fullName"
                    type="text"
                    required
                    autoComplete="name"
                    className="dp-input w-full px-3"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="auth-username" className="block text-sm font-medium mb-1">
                    Username
                  </label>
                  <input
                    id="auth-username"
                    name="username"
                    type="text"
                    required
                    minLength={3}
                    autoComplete="username"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="dp-input w-full px-3"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </div>
              </>
            )}

            {(tab === "register" || tab === "recover") && (
              <div>
                <label htmlFor="auth-email" className="block text-sm font-medium mb-1">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  className="dp-input w-full px-3"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            )}

            {tab !== "recover" && (
              <div>
                <label htmlFor="auth-password" className="block text-sm font-medium mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    name="password"
                    type={showPwd ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete={tab === "register" ? "new-password" : "current-password"}
                    className="dp-input w-full pl-3 pr-11"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-pressed={showPwd}
                    aria-label={showPwd ? "Hide password" : "Show password"}
                    onClick={() => setShowPwd(!showPwd)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded"
                    style={{ color: "var(--dp-text-muted)" }}
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-3 rounded-lg text-xs flex items-start gap-2"
                style={{ backgroundColor: "rgba(239, 68, 68, 0.1)", color: "var(--dp-danger)" }}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div
                role="status"
                className="p-3 rounded-lg text-xs flex items-start gap-2"
                style={{ backgroundColor: "rgba(34, 197, 94, 0.1)", color: "var(--dp-success)" }}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{success}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="dp-btn-primary w-full text-sm"
            >
              {loading
                ? "Processing..."
                : tab === "login"
                ? "Sign In"
                : tab === "register"
                ? "Create Account"
                : "Send Recovery Request"}
            </button>
          </form>

          {tab === "login" && (
            <div
              className="p-3 rounded-lg text-xs space-y-1.5"
              style={{ backgroundColor: "var(--dp-surface-2)", color: "var(--dp-text-muted)" }}
            >
              <div className="font-semibold" style={{ color: "var(--dp-text)" }}>
                Local Test Accounts
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Demo User: <code>demo@dekapost.local</code></span>
                <button
                  type="button"
                  onClick={() => {
                    setIdentifier("demo@dekapost.local");
                    setPassword("DekaDemo2026!");
                  }}
                  className="text-blue-500 font-semibold hover:underline"
                >
                  Fill
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Admin: <code>admin@dekapost.local</code></span>
                <button
                  type="button"
                  onClick={() => {
                    setIdentifier("admin@dekapost.local");
                    setPassword("DekaAdmin2026!");
                  }}
                  className="text-blue-500 font-semibold hover:underline"
                >
                  Fill
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </SiteShell>
  );
}
