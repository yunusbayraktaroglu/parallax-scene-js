import { create } from 'zustand';

type AppStore = {
	firstInteracted: boolean;
	setInteractStart: () => void;
};

export const useAppStore = create<AppStore>()( ( set ) => ( {
	firstInteracted: false,
	setInteractStart: () => set( { firstInteracted: true } ),
} ) );