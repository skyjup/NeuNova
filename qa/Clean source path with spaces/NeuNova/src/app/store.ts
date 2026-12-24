import { create } from 'zustand';
import { defaultSettings } from '../types/defaults';
import type { Profile, Settings } from '../types/domain';
export type Toast = { id: number; text: string; kind: 'success' | 'error' | 'info' };
interface UIState {
  settings: Settings;
  profile: Profile;
  ready: boolean;
  fatal: string;
  toasts: Toast[];
  mobileMenu: boolean;
  newSession: boolean;
  commandOpen: boolean;
  guideOpen: boolean;
  generating: Record<string, boolean>;
  setSettings: (settings: Settings) => void;
  setProfile: (profile: Profile) => void;
  toast: (text: string, kind?: Toast['kind']) => void;
  dismiss: (id: number) => void;
  generation: (sessionId: string, working: boolean) => void;
}
export const useApp = create<UIState>((set) => ({
  settings: defaultSettings(),
  profile: { name: 'Penjelajah', avatar: '', age: '', height: '', weight: '', description: '', metadata: {} },
  ready: false,
  fatal: '',
  toasts: [],
  mobileMenu: false,
  newSession: false,
  commandOpen: false,
  guideOpen: false,
  generating: {},
  setSettings: (settings) => set({ settings }),
  setProfile: (profile) => set({ profile }),
  toast: (text, kind = 'success') => {
    const id = Date.now() + Math.random();
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, kind }] }));
    setTimeout(
      () => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
      kind === 'error' ? 10000 : 4500,
    );
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  generation: (sessionId, working) => set((s) => ({ generating: { ...s.generating, [sessionId]: working } })),
}));
