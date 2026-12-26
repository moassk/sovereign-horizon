import { create } from 'zustand';

/** Which tab the construction panel shows; the electricity alert opens it on its own tab. */
export const useBuildTab = create<{ tab: 'construction' | 'companies' | 'power'; setTab: (tab: 'construction' | 'companies' | 'power') => void }>(
  (set) => ({ tab: 'construction', setTab: (tab) => set({ tab }) }),
);
