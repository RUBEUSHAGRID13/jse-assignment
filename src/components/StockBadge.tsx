export function StockBadge({ stock }: { stock: number }) {
  if (stock <= 0) {
    return <span className="badge bg-danger-soft text-danger">Out of stock</span>;
  }

  if (stock <= 3) {
    return (
      <span className="badge bg-warn-soft text-warn">
        Only {stock} left
      </span>
    );
  }

  return <span className="badge bg-accent-soft text-accent-dark">{stock} in stock</span>;
}
