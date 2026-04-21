"use client";
import { create } from "zustand";

export interface ActiveCallState {
  callId: string;
  callReference: string;
  customerName: string;
  customerPhone: string;
  startTime: number;
  isMuted: boolean;
  isOnHold: boolean;
  twilioConnection: { disconnect: () => void; mute: (v: boolean) => void } | null;
}

interface UIState {
  sidebarCollapsed: boolean;
  copilotOpen: boolean;
  activeTicketId: string | null;
  activeCall: ActiveCallState | null;
  setSidebarCollapsed: (v: boolean) => void;
  toggleSidebar: () => void;
  setCopilotOpen: (v: boolean) => void;
  setActiveTicketId: (id: string | null) => void;
  setActiveCall: (call: ActiveCallState | null) => void;
  updateActiveCall: (updates: Partial<ActiveCallState>) => void;
  clearActiveCall: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarCollapsed: false,
  copilotOpen: true,
  activeTicketId: null,
  activeCall: null,
  setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setCopilotOpen: (v) => set({ copilotOpen: v }),
  setActiveTicketId: (id) => set({ activeTicketId: id }),
  setActiveCall: (call) => set({ activeCall: call }),
  updateActiveCall: (updates) =>
    set((s) =>
      s.activeCall ? { activeCall: { ...s.activeCall, ...updates } } : {}
    ),
  clearActiveCall: () => set({ activeCall: null }),
}));
