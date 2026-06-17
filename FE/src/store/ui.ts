import { create } from "zustand";

/**
 * Global UI overlays (sheets, dialogs). Lives separately from feature
 * stores so any screen can `open()` without dragging the sheet
 * component into its tree.
 */
type UiState = {
  notificationsSheetOpen: boolean;
  openNotifications: () => void;
  closeNotifications: () => void;
};

export const useUiStore = create<UiState>((set) => ({
  notificationsSheetOpen: false,
  openNotifications: () => set({ notificationsSheetOpen: true }),
  closeNotifications: () => set({ notificationsSheetOpen: false }),
}));
