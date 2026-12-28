const styles: Record<string, string> = {
  pending: "bg-warn-soft text-warn",
  confirmed: "bg-accent-soft text-accent-dark",
  cancelled: "bg-danger-soft text-danger",
};

export function OrderStatusBadge({ status }: { status: string }) {
  return (
    <span className={`badge capitalize ${styles[status] ?? "bg-line text-ink"}`}>
      {status}
    </span>
  );
}
