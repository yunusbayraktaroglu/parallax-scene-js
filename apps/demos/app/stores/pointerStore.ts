import { create } from 'zustand';

type PointerPositionStore = {
	x: number;
	y: number;
	ex: number;
	ey: number;
	dx: number;
	dy: number;
	state: string;
	targetInteractable: boolean;
	canHold: boolean;
	setCanHold: ( canHold: boolean ) => void;
	setState: ( state: string ) => void;
	setTargetInteractable: ( targetInteractable: boolean ) => void;
	setPointer: ( x: number, y: number ) => void;
	setEasedPointer: ( x: number, y: number ) => void;
	setDeltaPointer: ( x: number, y: number ) => void;
};

export const usePointerStore = create<PointerPositionStore>()( ( set ) => ( {
	canHold: false,
	setCanHold: ( canHold ) => set( { canHold } ),
	x: 0,
	y: 0,
	ex: 0,
	ey: 0,
	dx: 0,
	dy: 0,
	state: "waiting",
	targetInteractable: false,
	setState: ( state ) => set( { state } ),
	setTargetInteractable: ( targetInteractable ) => set( { targetInteractable } ),
	setPointer: ( x, y ) => set( { x, y } ),
	setEasedPointer: ( ex, ey ) => set( { ex, ey } ),
	setDeltaPointer: ( dx, dy ) => set( { dx, dy } ),
} ) );