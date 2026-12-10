import { ProductCardSkeleton } from "@/features/product/components/ProductCard";

export default function StoreLoading() {
  return (
    <div aria-hidden="true" className="mx-auto max-w-6xl px-6 py-14">
      <div className="mb-12 animate-pulse space-y-4">
        <div className="h-4 w-32 bg-gold/20" />
        <div className="h-12 w-72 max-w-full bg-espresso/5" />
        <div className="h-4 w-96 max-w-full bg-espresso/5" />
      </div>
      <ul className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <li key={i}>
            <ProductCardSkeleton />
          </li>
        ))}
      </ul>
    </div>
  );
}
