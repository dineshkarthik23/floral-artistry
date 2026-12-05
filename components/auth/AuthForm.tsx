"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { FormEvent, useState } from "react";

type AuthFormProps = {
  mode: "login" | "register";
};

export function AuthForm({ mode }: AuthFormProps) {
  const isLogin = mode === "login";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (!isLogin && name.trim().length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }

    setSubmitting(true);

    try {
      if (isLogin) {
        const result = await signIn("credentials", {
          email: normalizedEmail,
          password,
          redirect: false,
        });

        if (!result || result.error) {
          throw new Error("Invalid email or password.");
        }

        const callbackUrl = new URLSearchParams(window.location.search).get("callbackUrl");
        const destination = callbackUrl?.startsWith("/") && !callbackUrl.startsWith("//")
          ? callbackUrl
          : "/";
        window.location.assign(destination);
        return;
      }

      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: normalizedEmail, password }),
      });
      const payload = (await response.json()) as { success: boolean; message?: string };

      if (!response.ok || !payload.success) {
        throw new Error(payload.message ?? "Unable to create account");
      }

      setPassword("");
      setSuccess("Your account is ready. You can sign in now.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to complete request");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-[calc(100vh-76px)] items-center justify-center px-5 py-16 sm:px-8">
      <section className="w-full max-w-md rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-7 shadow-[0_24px_80px_rgba(45,39,36,0.08)] sm:p-10">
        <div className="text-center"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">Floral Artistry</p><h1 className="mt-3 font-serif text-4xl tracking-[-0.05em] text-[var(--ink)]">{isLogin ? "Welcome back." : "Make a little room."}</h1><p className="mt-4 text-sm leading-6 text-[var(--muted)]">{isLogin ? "Sign in to continue your Floral Artistry journey." : "Create an account to keep your collection close."}</p></div>
        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          {!isLogin ? <div><label htmlFor="auth-name" className="mb-2 block text-sm font-medium text-[var(--ink)]">Name</label><input id="auth-name" type="text" autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]" /></div> : null}
          <div><label htmlFor="auth-email" className="mb-2 block text-sm font-medium text-[var(--ink)]">Email</label><input id="auth-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]" /></div>
          <div><label htmlFor="auth-password" className="mb-2 block text-sm font-medium text-[var(--ink)]">Password</label><input id="auth-password" type="password" autoComplete={isLogin ? "current-password" : "new-password"} required minLength={8} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]" /><p className="mt-2 text-xs text-[var(--muted)]">At least 8 characters.</p></div>
          {error ? <p className="rounded-xl border border-[#c98e83]/40 bg-[#f5e4df] px-4 py-3 text-sm text-[#7d4037]" role="alert">{error}</p> : null}
          {success ? <p className="rounded-xl border border-[#9fba9f]/50 bg-[#e4eee4] px-4 py-3 text-sm text-[#3f6944]" role="status">{success}</p> : null}
          <button type="submit" disabled={submitting} className="min-h-13 w-full rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)] hover:bg-[var(--brown)] disabled:cursor-not-allowed disabled:opacity-60">{submitting ? "Please wait…" : isLogin ? "Sign in" : "Create account"}</button>
        </form>
        {isLogin ? <p className="mt-5 text-center text-sm"><Link href="/forgot-password" className="text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-4">Forgot password?</Link></p> : null}
        <p className="mt-7 text-center text-sm text-[var(--muted)]">{isLogin ? "New to Floral Artistry?" : "Already have an account?"} <Link href={isLogin ? "/register" : "/login"} className="text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-4">{isLogin ? "Create an account" : "Sign in"}</Link></p>
      </section>
    </main>
  );
}
