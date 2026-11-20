import { useEffect, useCallback } from "react";

export function useKeyboardShortcuts({
  onRefresh,
  onTab,
  onCloseModal,
  enabled = true,
}: {
  onRefresh?: () => void;
  onTab?: (key: string) => void;
  onCloseModal?: () => void;
  enabled?: boolean;
}) {
  const handleKey = useCallback(
    (e: KeyboardEvent) => {
      if (!enabled) return;
      // Ignore if user is typing in an input/textarea/select
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      const key = e.key.toLowerCase();

      if (key === "r" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        onRefresh?.();
        return;
      }

      if (key === "escape") {
        onCloseModal?.();
        return;
      }

      if (key === "?") {
        e.preventDefault();
        // Help hint via console (keep dependency-free)
        console.info(
          "PataKaribu shortcuts: r = sync/refresh · 1-6 = jump tab · Esc = close modal · ? = this help"
        );
        return;
      }

      if (onTab && key >= "1" && key <= "6") {
        e.preventDefault();
        onTab(key);
      }
    },
    [enabled, onRefresh, onCloseModal, onTab]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [handleKey]);
}
