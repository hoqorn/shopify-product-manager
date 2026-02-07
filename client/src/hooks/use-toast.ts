import { useState, useCallback } from "react";

export interface Toast {
  id: string;
  title: string;
  description?: string;
  variant?: "default" | "destructive";
  timeout?: number;
}

let toastCounter = 0;
let globalSetToasts: React.Dispatch<React.SetStateAction<Toast[]>> | null = null;

function genId() {
  return String(++toastCounter);
}

export function useToast() {
  const toast = useCallback(
    ({
      title,
      description,
      variant = "default",
    }: {
      title: string;
      description?: string;
      variant?: "default" | "destructive";
    }) => {
      const id = genId();
      const newToast: Toast = { id, title, description, variant };
      if (globalSetToasts) {
        globalSetToasts((prev) => [...prev, newToast]);
        setTimeout(() => {
          if (globalSetToasts) {
            globalSetToasts((prev) => prev.filter((t) => t.id !== id));
          }
        }, 5000);
      }
    },
    []
  );

  return { toast };
}

export function useToastState() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  globalSetToasts = setToasts;

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return { toasts, dismissToast };
}
