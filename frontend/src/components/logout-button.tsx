"use client";

import { useRouter } from "next/navigation";

import { useAuth } from "@/lib/auth/auth-context";
import { Button } from "@/components/ui/button";
import { useModal } from "@/components/ui/modal-manager";
import { useToast } from "@/components/ui/toast-manager";

export function LogoutButton() {
  const router = useRouter();
  const { signOut } = useAuth();
  const modal = useModal();
  const toast = useToast();

  const requestLogout = async () => {
    const didLogout = await modal.confirm({
      title: "Log out?",
      message: "You will need to sign in again to access your account.",
      type: "warning",
      confirmText: "Log out",
      cancelText: "Stay signed in",
      onConfirm: async () => {
        try {
          await signOut();
          return true;
        } catch {
          toast.show({
            title: "Could not log out",
            message: "Your session is still active. Please try again.",
            type: "error",
          });
          return false;
        }
      },
    });

    if (didLogout) {
      toast.show({
        title: "Signed out",
        message: "You have safely signed out.",
        type: "success",
      });
      router.replace("/");
    }
  };

  return (
    <Button type="button" variant="ghost" onClick={requestLogout}>
      Log out
    </Button>
  );
}
