import { create } from 'zustand';
import type { User } from '../types/api.ts';

interface AuthState {
  accessToken: string | null;
  user: User | null;
  initialized: boolean;
  setSession: (token: string, user: User) => void;
  clear: () => void;
  setInitialized: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  initialized: false,
  setSession: (accessToken, user) => set({ accessToken, user, initialized: true }),
  clear: () => set({ accessToken: null, user: null, initialized: true }),
  setInitialized: () => set({ initialized: true }),
}));

interface UiState { sidebarCollapsed: boolean; toggleSidebar: () => void; theme: 'light' | 'dark'; toggleTheme: () => void }
export const useUiStore = create<UiState>((set) => ({
  sidebarCollapsed: false,
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  theme: 'light',
  toggleTheme: () => set((state) => ({ theme: state.theme === 'light' ? 'dark' : 'light' })),
}));
