export function ProductImage({
  src,
  className = "",
}: {
  src: string;
  className?: string;
}) {
  return (
    <div className={`product-image ${className}`.trim()}>
      {/* Local SVG illustrations do not need Next.js image optimization. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" />
    </div>
  );
}
