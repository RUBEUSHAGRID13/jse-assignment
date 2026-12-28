"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { OrderStatusBadge } from "@/components/OrderStatusBadge";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import { formatMoney } from "@/lib/money";

type Order = {
  id: string;
  status: string;
  customerName: string;
  customerEmail: string;
  placedAs: "account" | "guest";
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  createdAt: string;
  items: Array<{
    id: string;
    productName: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
  }>;
};

function OrderDetailContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadOrder() {
      try {
        const data = await apiFetch<{ order: Order }>(`/api/orders/${params.id}`);
        if (!cancelled) {
          setOrder(data.order);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof ClientApiError
              ? loadError.message
              : "The order could not be loaded.",
          );
        }
      }
    }

    void loadOrder();
    return () => {
      cancelled = true;
    };
  }, [params.id]);

  async function updateStatus(action: "cancel" | "confirm") {
    if (!order) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await apiFetch<{ order: Order }>(`/api/orders/${order.id}/${action}`, {
        method: "POST",
      });
      setOrder(data.order);
    } catch (updateError) {
      setError(
        updateError instanceof ClientApiError
          ? updateError.message
          : "The order could not be updated.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (error && !order) {
    return (
      <section className="card px-6 py-12 text-center">
        <h1 className="font-serif text-4xl">Order not found</h1>
        <p className="mt-3 text-danger">{error}</p>
        <Link href="/orders" className="btn btn-primary mt-6">
          Back to orders
        </Link>
      </section>
    );
  }

  if (!order) {
    return <p className="text-muted">Loading order…</p>;
  }

  return (
    <div className="space-y-6">
      {searchParams.get("placed") === "1" ? (
        <p className="rounded-2xl bg-accent-soft px-4 py-3 text-accent-dark" role="status">
          Your order was placed and inventory was updated.
        </p>
      ) : null}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Order {order.id}</p>
          <h1 className="mt-1 font-serif text-4xl">{order.customerName}</h1>
          <p className="text-muted">{order.customerEmail}</p>
          {user?.role === "admin" ? (
            <p className="mt-2 text-sm text-muted">
              Admin · {order.placedAs === "guest" ? "Guest checkout" : "Signed-in shopper"}
            </p>
          ) : null}
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      {error ? (
        <p className="rounded-2xl bg-danger-soft px-4 py-3 text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <section className="card overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-paper text-sm text-muted">
            <tr>
              <th className="px-5 py-3 font-semibold">Item</th>
              <th className="px-5 py-3 font-semibold">Qty</th>
              <th className="px-5 py-3 font-semibold">Price</th>
              <th className="px-5 py-3 font-semibold">Line total</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id} className="border-t border-line">
                <td className="px-5 py-4">{item.productName}</td>
                <td className="px-5 py-4">{item.quantity}</td>
                <td className="px-5 py-4">{formatMoney(item.unitPriceCents)}</td>
                <td className="px-5 py-4">{formatMoney(item.lineTotalCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <aside className="card max-w-md space-y-3 p-6">
        <div className="flex justify-between text-muted">
          <span>Subtotal</span>
          <span>{formatMoney(order.subtotalCents)}</span>
        </div>
        <div className="flex justify-between text-muted">
          <span>Shipping</span>
          <span>{formatMoney(order.shippingCents)}</span>
        </div>
        <div className="flex justify-between border-t border-line pt-3 text-lg font-semibold">
          <span>Total</span>
          <span>{formatMoney(order.totalCents)}</span>
        </div>
      </aside>

      <div className="flex flex-wrap gap-3">
        {order.status === "pending" ? (
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => void updateStatus("confirm")}
          >
            Confirm order
          </button>
        ) : null}
        {order.status === "pending" || order.status === "confirmed" ? (
          <button
            type="button"
            className="btn btn-danger"
            disabled={busy}
            onClick={() => void updateStatus("cancel")}
          >
            Cancel order
          </button>
        ) : null}
        <Link href="/orders" className="btn btn-secondary">
          Back to orders
        </Link>
      </div>
    </div>
  );
}

export default function OrderDetailPage() {
  return (
    <Suspense fallback={<p className="text-muted">Loading order…</p>}>
      <OrderDetailContent />
    </Suspense>
  );
}
