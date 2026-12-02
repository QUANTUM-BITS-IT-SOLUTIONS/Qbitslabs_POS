import { create } from 'zustand';

export interface Toast {
  id: string;
  title: string;
  description?: string;
  variant: 'default' | 'success' | 'error' | 'warning' | 'info';
}

interface UiState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (v: boolean) => void;
  toasts: Toast[];
  pushToast: (t: Omit<Toast, 'id'>) => void;
  dismissToast: (id: string) => void;
}

let toastSeq = 0;

export const useUiStore = create<UiState>((set) => ({
  sidebarCollapsed: false,
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
  toasts: [],
  pushToast: (t) => {
    const id = `toast-${++toastSeq}`;
    set((s) => ({ toasts: [...s.toasts, { ...t, id }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) }));
    }, 4200);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}));

// Convenience helpers used across the app
export const toast = {
  success: (title: string, description?: string) =>
    useUiStore.getState().pushToast({ title, description, variant: 'success' }),
  error: (title: string, description?: string) =>
    useUiStore.getState().pushToast({ title, description, variant: 'error' }),
  warning: (title: string, description?: string) =>
    useUiStore.getState().pushToast({ title, description, variant: 'warning' }),
  info: (title: string, description?: string) =>
    useUiStore.getState().pushToast({ title, description, variant: 'info' }),
};
