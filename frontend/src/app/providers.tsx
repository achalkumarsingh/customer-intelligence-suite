"use client";

import { QueryClient, QueryClientProvider, MutationCache, QueryCache } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "@/store/toastStore";
import { AxiosError } from "axios";
import { ThemeProvider } from "@/lib/theme-context";

function getApiErrorMessage(err: unknown): string | undefined {
  if (err instanceof AxiosError) {
    const detail = err.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) return detail[0]?.msg ?? "Validation error";
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return undefined;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [qc] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
        queryCache: new QueryCache({
          onError: (err, query) => {
            // Only show toast for background queries (not initial loads)
            if (query.state.data !== undefined) {
              const msg = getApiErrorMessage(err);
              toast.error("Failed to refresh data", msg);
            }
          },
        }),
        mutationCache: new MutationCache({
          onError: (err) => {
            const msg = getApiErrorMessage(err);
            // 401 is handled globally by axios interceptor → redirect to login
            if (err instanceof AxiosError && err.response?.status === 401) return;
            toast.error("Action failed", msg);
          },
        }),
      })
  );

  return (
    <ThemeProvider>
      <QueryClientProvider client={qc}>
        {children}
      </QueryClientProvider>
    </ThemeProvider>
  );
}
