"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";

type ModalVariant = "danger" | "warning" | "info";
type ConfirmOptions = {
  title: string;
  message: string;
  type?: ModalVariant;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => boolean | void | Promise<boolean | void>;
};
type ModalRequest = ConfirmOptions & {
  resolve: (confirmed: boolean) => void;
};
type ModalManager = {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
};

const ModalContext = createContext<ModalManager | null>(null);

export function ModalProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<ModalRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const activeRequest = useRef<ModalRequest | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (request && dialog && !dialog.open) {
      dialog.showModal();
    } else if (!request && dialog?.open) {
      dialog.close();
    }
  }, [request]);

  const finish = useCallback((confirmed: boolean) => {
    const current = activeRequest.current;
    if (!current) return;
    activeRequest.current = null;
    setRequest(null);
    setBusy(false);
    setActionError(null);
    current.resolve(confirmed);
  }, []);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        if (activeRequest.current) {
          resolve(false);
          return;
        }
        const nextRequest = { ...options, resolve };
        activeRequest.current = nextRequest;
        setActionError(null);
        setRequest(nextRequest);
      }),
    [],
  );

  const handleConfirm = async () => {
    if (!request || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const shouldClose = await request.onConfirm();
      if (shouldClose !== false) finish(true);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "The action could not be completed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const variant = request?.type ?? "info";

  return (
    <ModalContext.Provider value={{ confirm }}>
      {children}
      <dialog
        ref={dialogRef}
        className="confirm-dialog"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        onCancel={(event) => {
          event.preventDefault();
          if (!busy) finish(false);
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current && !busy) finish(false);
        }}
      >
        {request ? (
          <div className="dialog-card">
            <div className={`dialog-symbol dialog-symbol-${variant}`} aria-hidden="true">
              {variant === "danger" ? "!" : variant === "warning" ? "?" : "i"}
            </div>
            <h2 id="confirm-dialog-title" className="dialog-title">
              {request.title}
            </h2>
            <p id="confirm-dialog-message" className="dialog-message">
              {request.message}
            </p>
            {actionError ? (
              <p className="dialog-error" role="alert">
                {actionError}
              </p>
            ) : null}
            <div className="dialog-actions">
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => finish(false)}
              >
                {request.cancelText ?? "Cancel"}
              </Button>
              <Button
                type="button"
                variant={variant === "danger" ? "danger" : "primary"}
                busy={busy}
                onClick={handleConfirm}
                autoFocus
              >
                {request.confirmText ?? "Confirm"}
              </Button>
            </div>
          </div>
        ) : null}
      </dialog>
    </ModalContext.Provider>
  );
}

export function useModal(): ModalManager {
  const context = useContext(ModalContext);
  if (!context) {
    throw new Error("useModal must be used within ModalProvider.");
  }
  return context;
}
