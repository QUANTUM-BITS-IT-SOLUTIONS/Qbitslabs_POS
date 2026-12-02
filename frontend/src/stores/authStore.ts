import { create } from 'zustand';
import type { User } from '@/shared';

interface AuthState {
  user: User | null;
  terminalId: string;
  setUser: (user: User | null) => void;
  setTerminal: (id: string) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  terminalId: 'term-1',
  setUser: (user) => set({ user }),
  setTerminal: (terminalId) => set({ terminalId }),
}));
