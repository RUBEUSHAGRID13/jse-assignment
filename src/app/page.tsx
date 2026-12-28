"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { StockBadge } from "@/components/StockBadge";
import { Toast, type ToastMessage } from "@/components/Toast";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import { formatMoney } from "@/lib/money";

type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  priceCents: number;
  stock: number;
  imagePath: string;
  inStock: boolean;
};

const ADDED_BUTTON_MS = 1200;
const TOAST_MS = 2600;

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path
        d="M3.2 8.4 6.3 11.4 12.8 4.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function CatalogPage() {
  const { addItem } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addedProductId, setAddedProductId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const addedTimer = useRef<number | null>(null);
  const toastTimer = useRef<number | null>(null);
  const toastId = useRef(0);

  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      try {
        const data = await apiFetch<{ products: Product[] }>("/api/products");
        if (!cancelled) {
          setProducts(data.products);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof ClientApiError
              ? loadError.message
              : "The catalog could not be loaded.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadProducts();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (addedTimer.current) {
        window.clearTimeout(addedTimer.current);
      }
      if (toastTimer.current) {
        window.clearTimeout(toastTimer.current);
      }
    };
  }, []);

  const categories = useMemo(
    () => ["All", ...new Set(products.map((product) => product.category))],
    [products],
  );

  const visibleProducts =
    category === "All"
      ? products
      : products.filter((product) => product.category === category);

  function showToast(next: Omit<ToastMessage, "id">) {
    toastId.current += 1;
    setToast({ ...next, id: toastId.current });
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
    }
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
    }, TOAST_MS);
  }

  function handleAdd(product: Product) {
    const addError = addItem({
      id: product.id,
      name: product.name,
      priceCents: product.priceCents,
      stock: product.stock,
      imagePath: product.imagePath,
    });

    if (addError) {
      showToast({ tone: "error", message: addError });
      return;
    }

    setAddedProductId(product.id);
    if (addedTimer.current) {
      window.clearTimeout(addedTimer.current);
    }
    addedTimer.current = window.setTimeout(() => {
      setAddedProductId((current) => (current === product.id ? null : current));
    }, ADDED_BUTTON_MS);

    showToast({
      tone: "success",
      message: `Added ${product.name} to cart`,
      actionHref: "/cart",
      actionLabel: "View Cart",
    });
  }

  return (
    <div className="space-y-8">
      <section className="card overflow-hidden px-6 py-8 sm:px-10">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-accent">
          Mini checkout
        </p>
        <h1 className="mt-3 max-w-2xl font-serif text-4xl leading-tight sm:text-5xl">
          Everyday goods, priced on the server and checked against live stock.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">
          Browse the catalog, adjust your cart, and place an order. Inventory is reserved
          in a database transaction so the last item cannot be sold twice.
        </p>
      </section>

      <div className="flex flex-wrap gap-2">
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            className={`btn ${category === item ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {error ? (
        <p className="rounded-2xl bg-danger-soft px-4 py-3 text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? <p className="text-muted">Loading the catalog…</p> : null}

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {visibleProducts.map((product) => {
          const justAdded = addedProductId === product.id;
          return (
            <article key={product.id} className="card flex flex-col overflow-hidden">
              {/* Local SVG illustrations do not need Next.js image optimization. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={product.imagePath}
                alt=""
                className="h-44 w-full object-cover"
              />
              <div className="flex flex-1 flex-col gap-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
                      {product.category}
                    </p>
                    <h2 className="mt-1 font-serif text-2xl">{product.name}</h2>
                  </div>
                  <StockBadge stock={product.stock} />
                </div>
                <p className="flex-1 text-muted">{product.description}</p>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-lg font-semibold">{formatMoney(product.priceCents)}</p>
                  <button
                    type="button"
                    className={`btn btn-primary add-to-cart ${justAdded ? "is-added" : ""}`}
                    disabled={!product.inStock}
                    onClick={() => handleAdd(product)}
                  >
                    {product.inStock ? (
                      justAdded ? (
                        <>
                          <CheckIcon />
                          Added!
                        </>
                      ) : (
                        "Add to cart"
                      )
                    ) : (
                      "Sold out"
                    )}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {toast ? <Toast toast={toast} onDismiss={() => setToast(null)} /> : null}
    </div>
  );
}
