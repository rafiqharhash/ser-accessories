import { ProductCardSkeleton } from "@/features/product/components/ProductCard";

// Purely visual placeholder: it renders outside the page's locale scope, so it
// intentionally contains no text and is hidden from assistive tech.
export default function ShopLoading() {
  return (
    <div aria-hidden="true" className="mx-auto max-w-6xl px-6 py-14">
      <div className="mb-12 animate-pulse space-y-4">
        <div className="h-4 w-32 bg-gold/20" />
        <div className="h-10 w-72 bg-espresso/5" />
      </div>
      <ul className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i}>
            <ProductCardSkeleton />
          </li>
        ))}
      </ul>
    </div>
  );
}
