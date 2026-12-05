"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

export function RecoveryForm({ mode }: { mode: "forgot" | "reset" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(null); setMessage(null); setSaving(true);
    try {
      const body = mode === "forgot" ? { email: email.trim().toLowerCase() } : { token: new URLSearchParams(window.location.search).get("token") ?? "", newPassword: password };
      const response = await fetch(mode === "forgot" ? "/api/auth/forgot-password" : "/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = (await response.json()) as { success: boolean; message?: string };
      if (!response.ok || !payload.success) throw new Error(payload.message ?? "Unable to complete request");
      setMessage(payload.message ?? "Request completed"); if (mode === "forgot") setEmail(""); else setPassword("");
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Unable to complete request"); } finally { setSaving(false); }
  }

  return <main className="flex min-h-[calc(100vh-76px)] items-center justify-center px-5 py-16 sm:px-8"><section className="w-full max-w-md rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-7 shadow-[0_24px_80px_rgba(45,39,36,0.08)] sm:p-10"><div className="text-center"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">Floral Artistry</p><h1 className="mt-3 font-serif text-4xl text-[var(--ink)]">{mode === "forgot" ? "Reset your password." : "Choose a new password."}</h1><p className="mt-4 text-sm leading-6 text-[var(--muted)]">{mode === "forgot" ? "Enter your email and we’ll send instructions if an active account exists." : "Use a new password of at least 8 characters."}</p></div><form onSubmit={submit} className="mt-8 space-y-5">{mode === "forgot" ? <div><label htmlFor="recovery-email" className="mb-2 block text-sm font-medium text-[var(--ink)]">Email</label><input id="recovery-email" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm outline-none focus:border-[var(--gold)]" /></div> : <div><label htmlFor="reset-password" className="mb-2 block text-sm font-medium text-[var(--ink)]">New password</label><input id="reset-password" required minLength={8} maxLength={72} type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm outline-none focus:border-[var(--gold)]" /></div>}{error ? <p className="rounded-xl border border-[#c98e83]/40 bg-[#f5e4df] px-4 py-3 text-sm text-[#7d4037]" role="alert">{error}</p> : null}{message ? <p className="rounded-xl border border-[#9fba9f]/50 bg-[#e4eee4] px-4 py-3 text-sm text-[#3f6944]" role="status">{message}</p> : null}<button type="submit" disabled={saving} className="min-h-13 w-full rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)] hover:bg-[var(--brown)] disabled:opacity-60">{saving ? "Please wait…" : mode === "forgot" ? "Send reset link" : "Reset password"}</button></form><p className="mt-7 text-center text-sm text-[var(--muted)]"><Link href="/login" className="text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-4">Back to sign in</Link></p></section></main>;
}
