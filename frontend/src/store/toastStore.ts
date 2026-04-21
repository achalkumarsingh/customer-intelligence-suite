import { create } from "zustand";

export type ToastType = "success" | "error" | "warning" | "info";

export interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  duration?: number;
}

interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, "id">) => void;
  remove: (id: string) => void;
}

let counter = 0;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (t) => {
    const id = `toast-${++counter}`;
    const duration = t.duration ?? 4000;
    set((s) => ({ toasts: [...s.toasts, { ...t, id }] }));
    if (duration > 0) {
      setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), duration);
    }
  },
  remove: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}));

// Convenience helpers
export const toast = {
  success: (title: string, message?: string) =>
    useToastStore.getState().push({ type: "success", title, message }),
  error: (title: string, message?: string) =>
    useToastStore.getState().push({ type: "error", title, message, duration: 6000 }),
  warning: (title: string, message?: string) =>
    useToastStore.getState().push({ type: "warning", title, message }),
  info: (title: string, message?: string) =>
    useToastStore.getState().push({ type: "info", title, message }),
};
