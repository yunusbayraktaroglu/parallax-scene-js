import { 
	type TapEventDetail,
	type HoldEventDetail, 
	type ReleaseEventDetail,
	PointerController,
	PointerBase
} from "@pronotron/pointer";

import { PronotronAnimator, PronotronClock, isTouchDevice } from "@pronotron/utils";
import { PronotronIOVerticalObserver } from "@pronotron/io";

/**
 * Mutable Uniforms data
 */
export const GLOBAL_UNIFORMS = {
	time: {
		value: 0
	},
	pausedTime: {
		value: 0
	},
	deltaTime: {
		value: 0
	},
	// --- Pointer Data
	pointer: {
		value: { x: 0, y: 0 }
	},
	pointerNormalized: {
		value: { x: 0, y: 0 }
	},
	pointerEased: {
		value: { x: 0, y: 0 }
	},
	pointerNormalizedEased: {
		value: { x: 0, y: 0 }
	},
	pointerDelta: {
		value: { x: 0, y: 0 }
	},
	pointerDeltaAdditive: {
		value: { x: 0, y: 0 }
	},
	// --- End Pointer Data
	resolution: {
		value: { x: 0, y: 0 }
	},
	/**
	 * InverseResolution is (2.0 / screenResolution), 
	 * 2.0 value helps to normalize between [ -1, +1 ], Helps to faster pointer normalization
	 */
	inverseResolution: {
		value: { x: 0, y: 0 }
	},
	resolutionAspect: {
		value: 0
	},
} satisfies { [ uniform: string ]: { value: unknown } };

export const GLOBAL_CLOCK = new PronotronClock();
export const GLOBAL_ANIMATOR = new PronotronAnimator( GLOBAL_CLOCK );

const _pointer = new PointerBase( {
	tapThreshold: 0.25,
	idleThreshold: 0.5,
	movingDeltaLimit: 10,
	clock: GLOBAL_CLOCK,
	animator: GLOBAL_ANIMATOR,
	isInteractable: ( node: HTMLElement ) => !! node.closest( "a, button, .holdable" ),
} );

export const GLOBAL_POINTER_CONTROLLER = new PointerController( _pointer );

export const GLOBAL_IO_CONTROLLER = new PronotronIOVerticalObserver();