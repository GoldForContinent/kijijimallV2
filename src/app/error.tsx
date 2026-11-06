"use client";

import { useEffect } from "react";
import { WifiOff, RotateCcw, Home } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    // keep the console useful for debugging
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-50 dark:bg-rose-500/10">
        <WifiOff className="h-8 w-8 text-rose-500" />
      </span>
      <h1 className="font-display text-xl font-extrabold tracking-tight">This page couldn&apos;t be loaded</h1>
      <p className="max-w-sm text-sm leading-relaxed text-quiet">
        The mtaani network hiccuped. It&apos;s almost never your phone&apos;s fault — try again, or hop back to the
        homepage.
      </p>
      <div className="mt-2 flex gap-3">
        <Button onClick={() => reset()} size="lg">
          <RotateCcw className="h-4 w-4" /> Try again
        </Button>
        <Button onClick={() => router.replace("/")} variant="outline" size="lg">
          <Home className="h-4 w-4" /> Home
        </Button>
      </div>
      {error.digest && <p className="text-[11px] text-faint">Error ref: {error.digest}</p>}
    </div>
  );
}
