"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { OrderStatusBadge } from "@/components/OrderStatusBadge";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import { formatMoney } from "@/lib/money";

function formatItemCount(count: number) {
  return `${count} ${count === 1 ? "item" : "items"}`;
}

type Order = {
  id: string;
  status: string;
  customerName: string;
  customerEmail: string;
  totalCents: number;
  createdAt: string;
  items: Array<{ quantity: number }>;
};

export default function OrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadOrders() {
      try {
        const data = await apiFetch<{ orders: Order[] }>("/api/orders");
        if (!cancelled) {
          setOrders(data.orders);
        }
      } catch (loadError) {
        if (!cancelled) {
          if (loadError instanceof ClientApiError && loadError.status === 401) {
            router.push("/login?next=/orders");
            return;
          }
          setError(
            loadError instanceof ClientApiError
              ? loadError.message
              : "Orders could not be loaded.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadOrders();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-4xl">Orders</h1>
        <p className="mt-2 text-muted">
          These are the orders placed by your signed-in account, with line items, status, and server-calculated totals.
        </p>
      </div>

      {loading ? <p className="text-muted">Loading orders…</p> : null}
      {error ? (
        <p className="rounded-2xl bg-danger-soft px-4 py-3 text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {!loading && orders.length === 0 ? (
        <section className="card px-6 py-12 text-center">
          <p className="text-muted">No orders have been placed yet.</p>
        </section>
      ) : null}

      <section className="space-y-4">
        {orders.map((order) => (
          <Link key={order.id} href={`/orders/${order.id}`} className="card block p-5 hover:border-accent">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm text-muted">{new Date(order.createdAt).toLocaleString()}</p>
                <h2 className="mt-1 font-serif text-2xl">{order.customerName}</h2>
                <p className="text-muted">{order.customerEmail}</p>
              </div>
              <div className="text-right">
                <OrderStatusBadge status={order.status} />
                <p className="mt-2 font-semibold">{formatMoney(order.totalCents)}</p>
                <p className="text-sm text-muted">
                  {formatItemCount(order.items.reduce((sum, item) => sum + item.quantity, 0))}
                </p>
              </div>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
