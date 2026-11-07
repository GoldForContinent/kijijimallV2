import { Skeleton, SkeletonLine, SkeletonText } from "@/components/ui";

export default function StoreLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <Skeleton className="h-40 rounded-(--radius-xl)" />
      <div className="mt-6 flex gap-2">
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="h-9 w-24 rounded-full" />
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="rounded-(--radius-md) border border-edge bg-surface p-2.5">
            <Skeleton className="h-32 rounded-(--radius-sm)" />
            <SkeletonLine className="mt-3 w-3/4" />
            <SkeletonLine className="mt-2 w-1/2" />
            <Skeleton className="mt-3 h-10 w-full rounded-full" />
          </div>
        ))}
      </div>
      <div className="mt-8"><SkeletonText lines={3} /></div>
    </div>
  );
}
