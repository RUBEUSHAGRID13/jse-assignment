"use client";

import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { StockBadge } from "@/components/StockBadge";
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

export default function CatalogPage() {
  const { addItem } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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

  const categories = useMemo(
    () => ["All", ...new Set(products.map((product) => product.category))],
    [products],
  );

  const visibleProducts =
    category === "All"
      ? products
      : products.filter((product) => product.category === category);

  function handleAdd(product: Product) {
    const addError = addItem({
      id: product.id,
      name: product.name,
      priceCents: product.priceCents,
      stock: product.stock,
      imagePath: product.imagePath,
    });

    if (addError) {
      setNotice(addError);
      return;
    }

    setNotice(`${product.name} was added to your cart.`);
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

      {notice ? (
        <p className="rounded-2xl bg-accent-soft px-4 py-3 text-accent-dark" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-2xl bg-danger-soft px-4 py-3 text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? <p className="text-muted">Loading the catalog…</p> : null}

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {visibleProducts.map((product) => (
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
                  className="btn btn-primary"
                  disabled={!product.inStock}
                  onClick={() => handleAdd(product)}
                >
                  {product.inStock ? "Add to cart" : "Sold out"}
                </button>
              </div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
