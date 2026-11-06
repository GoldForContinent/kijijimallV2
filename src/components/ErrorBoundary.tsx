"use client";

import React, { type ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { Card } from "./ui";

export class ErrorBoundary extends React.Component<{ children: ReactNode; fallback?: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <Card className="p-4 mt-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
              <div className="flex-1">
                <p className="font-bold text-body">Something went wrong in this tab.</p>
                <p className="mt-1 text-xs text-quiet">Try refreshing the page. If the issue persists, contact support.</p>
              </div>
            </div>
          </Card>
        )
      );
    }

    return this.props.children;
  }
}
