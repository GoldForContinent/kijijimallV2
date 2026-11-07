import { Skeleton, SkeletonText } from "@/components/ui";

export default function MarketplaceLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Skeleton className="h-10 w-64 rounded-full" />
      <Skeleton className="mt-3 h-5 w-96 rounded-full" />
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-(--radius-md) border border-edge bg-surface p-3">
            <Skeleton className="h-44 rounded-(--radius-sm)" />
            <Skeleton className="mt-3 h-4 w-3/4" />
            <Skeleton className="mt-2 h-4 w-1/2" />
            <Skeleton className="mt-3 h-10 w-full rounded-full" />
          </div>
        ))}
      </div>
      <div className="mt-8"><SkeletonText lines={2} /></div>
    </div>
  );
}
