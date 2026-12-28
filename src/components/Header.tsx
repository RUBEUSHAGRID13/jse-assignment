"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./CartProvider";

const links = [
  { href: "/", label: "Catalog" },
  { href: "/cart", label: "Cart" },
  { href: "/orders", label: "Orders" },
];

export function Header() {
  const pathname = usePathname();
  const { itemCount, hydrated, addGeneration } = useCart();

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
        </nav>
      </div>
    </header>
  );
}
