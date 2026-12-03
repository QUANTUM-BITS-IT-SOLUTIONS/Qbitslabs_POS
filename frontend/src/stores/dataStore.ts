import { create } from 'zustand';

// Bumped by the API client whenever a mutation succeeds, so pages that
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
