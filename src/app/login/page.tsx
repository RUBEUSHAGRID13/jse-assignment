"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import { DEMO_ADMIN, DEMO_USERS } from "@/lib/demo-users";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refresh } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const requestedNext = searchParams.get("next") || "/orders";
  const nextPath = requestedNext.startsWith("/") && !requestedNext.startsWith("//")
    ? requestedNext
    : "/orders";

  async function finishSignIn() {
    await refresh();
    router.push(nextPath);
    router.refresh();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      await finishSignIn();
    } catch (loginError) {
      setError(
        loginError instanceof ClientApiError
          ? loginError.message
          : "Sign in failed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function signInDemo(demoEmail: string) {
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/auth/demo", {
        method: "POST",
        body: JSON.stringify({ email: demoEmail }),
      });
      await finishSignIn();
    } catch (loginError) {
      setError(
        loginError instanceof ClientApiError
          ? loginError.message
          : "Demo sign in failed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.9fr)]">
      <section className="card p-6 sm:p-8">
        <h1 className="font-serif text-4xl">Sign in</h1>
        <p className="mt-2 text-muted">
          Shoppers see only their own orders. Guests can check out without an account. Admins can review every order.
        </p>
        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {error ? (
            <p className="rounded-2xl bg-danger-soft px-4 py-3 text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="mt-4 text-sm text-muted">
          New here?{" "}
          <Link href="/register" className="font-semibold text-accent-dark underline">
            Create an account
          </Link>
        </p>
      </section>

      <aside className="card h-fit space-y-4 p-6">
        <h2 className="font-serif text-2xl">Demo accounts</h2>
        <p className="text-sm text-muted">
          Shopper demo accounts can sign in with one click. Admin access uses the email and password form.
        </p>
        <div className="rounded-2xl border border-accent/30 bg-accent-soft/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent-dark">Admin</p>
          <p className="mt-1 font-semibold">{DEMO_ADMIN.name}</p>
          <p className="text-sm text-muted">{DEMO_ADMIN.email}</p>
          <p className="mt-1 text-sm text-muted">{DEMO_ADMIN.note}</p>
          <p className="mt-2 text-sm text-muted">
            Sign in with <code>{DEMO_ADMIN.email}</code> and the admin password.
          </p>
          <button
            type="button"
            className="btn btn-secondary mt-3"
            disabled={busy}
            onClick={() => setEmail(DEMO_ADMIN.email)}
          >
            Use admin email
          </button>
        </div>
        <ul className="space-y-3">
          {DEMO_USERS.map((user) => (
            <li key={user.email} className="rounded-2xl border border-line p-4">
              <p className="font-semibold">{user.name}</p>
              <p className="text-sm text-muted">{user.email}</p>
              <p className="mt-1 text-sm text-muted">{user.note}</p>
              <button
                type="button"
                className="btn btn-secondary mt-3"
                disabled={busy}
                onClick={() => void signInDemo(user.email)}
              >
                Sign in as {user.name.split(" ")[0]}
              </button>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<p className="text-muted">Loading sign in…</p>}>
      <LoginForm />
    </Suspense>
  );
}
