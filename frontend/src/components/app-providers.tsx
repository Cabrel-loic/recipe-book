"use client";

import type { ReactNode } from "react";

import { AuthProvider } from "@/lib/auth/auth-context";
import { BannerProvider } from "@/components/ui/banner-manager";
import { ModalProvider } from "@/components/ui/modal-manager";
import { ToastProvider } from "@/components/ui/toast-manager";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <BannerProvider>
        <ModalProvider>
          <AuthProvider>{children}</AuthProvider>
        </ModalProvider>
      </BannerProvider>
    </ToastProvider>
  );
}
