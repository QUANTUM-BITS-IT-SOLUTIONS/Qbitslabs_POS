import { create } from 'zustand';

// Bumped by mock services whenever in-memory demo data mutates, so pages that
// subscribed via useDataVersion re-render with fresh data.
interface DataState {
  version: number;
  bump: () => void;
}

export const useDataStore = create<DataState>((set) => ({
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 })),
}));

export function useDataVersion(): number {
  return useDataStore((s) => s.version);
}
