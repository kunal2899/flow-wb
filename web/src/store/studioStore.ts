import { create } from 'zustand';

interface StudioState {
  selectedNodeId: number | null;
  selectedEdgeId: number | null;
  activeExecutionId: number | null;
  executionDrawerOpen: boolean;
  triggersModalOpen: boolean;
  runModalOpen: boolean;
  setSelectedNodeId: (id: number | null) => void;
  setSelectedEdgeId: (id: number | null) => void;
  setActiveExecutionId: (id: number | null) => void;
  setExecutionDrawerOpen: (open: boolean) => void;
  setTriggersModalOpen: (open: boolean) => void;
  setRunModalOpen: (open: boolean) => void;
  resetSelection: () => void;
}

export const useStudioStore = create<StudioState>((set) => ({
  selectedNodeId: null,
  selectedEdgeId: null,
  activeExecutionId: null,
  executionDrawerOpen: false,
  triggersModalOpen: false,
  runModalOpen: false,
  setSelectedNodeId: (id) => set({ selectedNodeId: id, selectedEdgeId: null }),
  setSelectedEdgeId: (id) => set({ selectedEdgeId: id, selectedNodeId: null }),
  setActiveExecutionId: (id) => set({ activeExecutionId: id }),
  setExecutionDrawerOpen: (open) => set({ executionDrawerOpen: open }),
  setTriggersModalOpen: (open) => set({ triggersModalOpen: open }),
  setRunModalOpen: (open) => set({ runModalOpen: open }),
  resetSelection: () => set({ selectedNodeId: null, selectedEdgeId: null }),
}));
