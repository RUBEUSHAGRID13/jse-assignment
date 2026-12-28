"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, ClientApiError } from "@/lib/client-api";

export default function RegisterPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });
      await refresh();
      router.push("/orders");
      router.refresh();
    } catch (registerError) {
      setError(
        registerError instanceof ClientApiError
          ? registerError.message
          : "The account could not be created.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card mx-auto max-w-xl p-6 sm:p-8">
      <h1 className="font-serif text-4xl">Create an account</h1>
      <p className="mt-2 text-muted">
        Registration takes a name, email, and password. Your orders are visible only after you sign in.
      </p>
      <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
        <label className="field">
          <span>Full name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            required
          />
        </label>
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
            autoComplete="new-password"
            minLength={8}
            required
          />
        </label>
        {error ? (
          <p className="rounded-2xl bg-danger-soft px-4 py-3 text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="mt-4 text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-accent-dark underline">
          Sign in
        </Link>
      </p>
    </section>
  );
}
