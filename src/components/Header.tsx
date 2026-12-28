"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { useCart } from "./CartProvider";

const links = [
  { href: "/", label: "Catalog" },
  { href: "/cart", label: "Cart" },
  { href: "/orders", label: "Orders" },
];

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { itemCount, hydrated, addGeneration } = useCart();
  const { user, ready, signOut } = useAuth();

  async function handleSignOut() {
    await signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-20 border-b border-line/80 bg-paper/90 backdrop-blur">
      <div className="page-shell flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="whitespace-nowrap font-serif text-2xl tracking-tight">Lineate Market</span>
          <span className="hidden text-sm text-muted sm:inline">Checkout studio</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-2" aria-label="Primary">
          {links.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-3 py-2 text-sm font-semibold ${
                  active ? "bg-accent-soft text-accent-dark" : "text-muted hover:text-ink"
                }`}
              >
                {link.label}
                {link.href === "/cart" ? (
                  <span
                    key={addGeneration}
                    className={`cart-badge ml-2 inline-flex min-w-6 justify-center rounded-full bg-ink px-1.5 text-xs text-white ${
                      addGeneration > 0 ? "cart-badge-pulse" : ""
                    }`}
                  >
                    {hydrated ? itemCount : 0}
                  </span>
                ) : null}
              </Link>
            );
          })}
          {ready && user ? (
            <div className="flex items-center gap-2">
              <span className="px-2 text-sm text-muted">{user.name}</span>
              {user.role === "admin" ? (
                <span className="rounded-full bg-accent-soft px-2 py-1 text-xs font-semibold text-accent-dark">
                  Admin
                </span>
              ) : null}
              <button type="button" className="btn btn-secondary min-h-9 px-3 text-sm" onClick={() => void handleSignOut()}>
                Sign out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className={`rounded-full px-3 py-2 text-sm font-semibold ${
                pathname === "/login" || pathname === "/register"
                  ? "bg-accent-soft text-accent-dark"
                  : "text-muted hover:text-ink"
              }`}
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
