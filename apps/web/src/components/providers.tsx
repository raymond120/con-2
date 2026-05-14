"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { useState } from "react";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster
        position="top-right"
        theme="light"
        richColors={false}
        closeButton
        toastOptions={{
          style: {
            background: "white",
            color: "hsl(222 14% 8%)",
            border: "1px solid hsl(36 12% 90%)",
            borderRadius: "16px",
            boxShadow:
              "0 1px 2px rgba(15,17,21,0.04), 0 8px 32px rgba(15,17,21,0.06)",
            fontFamily: "var(--font-sans)",
            fontSize: "13px",
            padding: "12px 16px",
          },
        }}
      />
    </QueryClientProvider>
  );
}
