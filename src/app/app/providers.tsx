"use client";

import { SWRConfig } from "swr";
import { ToastProvider } from "@/components/ui/Toast";

/** Browser-side providers for the signed-in app: the data cache and toasts. */
export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <SWRConfig value={{ revalidateOnFocus: true, errorRetryCount: 3 }}>
      <ToastProvider>{children}</ToastProvider>
    </SWRConfig>
  );
}
