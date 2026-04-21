"use client";

import { useQuery } from "@tanstack/react-query";
import { alertsApi } from "@/lib/api";
import type { AlertsSummary } from "@/types/alerts";

export function useAlertsSummary() {
  return useQuery({
    queryKey: ["alerts-summary"],
    queryFn: () => alertsApi.getSummary().then((r) => r.data as AlertsSummary),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
}
