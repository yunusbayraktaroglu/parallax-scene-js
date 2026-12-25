import { useEffect } from "react";

import { GLOBAL_POINTER_CONTROLLER, GLOBAL_UNIFORMS } from "../globals";

import { usePointerStore } from "../stores/pointerStore";

type Vec2 = {
	x: number;
	y: number;
};

const frameListeners = new Set<() => void>();

/**
 * Subscribes to the global pointer update loop.
 *
 * Listeners are invoked once per animation frame, after POINTER_OUTPUT
 * has been updated. Useful for scene-specific pointer processing without
 * creating additional requestAnimationFrame loops.
 *
 * @returns Unsubscribe function.
 */
export function subscribePointerFrame( listener: () => void )
{
	frameListeners.add( listener );

	return () => {
		frameListeners.delete( listener );
	};
}

/**
 * Shared pointer data, updated in-place every animation frame.
 *
 * Object references remain stable so they can be safely shared with
 * shader uniforms and other systems that consume mutable pointer data.
 */
export const POINTER_OUTPUT = {
	
	/** Shared easing factor calculated once per animation frame. */
	frameEasingFactor: 0,

	/** Current pointer position in screen-space pixels. */
	pointer: { x: 0, y: 0 },

	/** Smoothed global pointer position in screen-space pixels. */
	pointerPositionEased: { x: 0, y: 0 },

	/** Pointer movement delta from the controller. */
	pointerDelta: { x: 0, y: 0 },

	/**
	 * Accumulated, unconsumed pointer movement.
	 *
	 * Acts as the target for inertia and glide calculations.
	 * Unlike pointerDelta, this value represents accumulated movement.
	 */
	additivePointerDelta: { x: 0, y: 0 },

	/**
	 * Remaining distance between additivePointerDelta and its eased
	 * accumulated value.
	 *
	 * This is a progressively decreasing movement signal, intended
	 * for inertia/glide effects. It approaches zero as the eased
	 * accumulator catches up with the accumulated movement.
	 */
	additivePointerDeltaRemaining: { x: 0, y: 0 },

	/**
	 * Normalized pointer position using the inverse resolution.
	 * Coordinates are transformed into a signed range.
	 *
	 * Currently reserved; direct calculation is not enabled.
	 */
	normalizedPointerPosition: { x: 0, y: 0 },

	/** Normalized version of pointerPositionEased. */
	normalizedPointerPositionEased: { x: 0, y: 0 },

	/**
	 * Normalized pointer movement delta.
	 *
	 * Reserved for future normalized additive movement calculations.
	 */
	normalizedAdditivePointerDelta: { x: 0, y: 0 },

	/** Reserved for future eased normalized additive movement calculations. */
	normalizedAdditivePointerDeltaEased: { x: 0, y: 0 }

};

/**
 * Accumulated version of additivePointerDelta after easing.
 *
 * Kept internally because the public Remaining value represents
 * the difference between the raw accumulated target and this value.
 */
const easedAdditivePointerDelta: Vec2 = { x: 0, y: 0 };

/** Fraction of the remaining distance covered per frame at 60 Hz. */
const EASE_FACTOR = 0.1;

/** Maximum frame delta in seconds, preventing large easing jumps after stalls. */
const MAX_DT = 0.1;

/**
 * Updates all shared pointer data.
 *
 * Position easing uses an exponential interpolation factor to maintain
 * consistent smoothing across different refresh rates.
 *
 * Additive movement easing maintains an accumulated eased position and
 * exposes its remaining distance as a continuous movement signal.
 *
 * @param pointerPosition Current pointer position in screen pixels.
 * @param pointerDelta Latest pointer movement delta.
 * @param additivePointerDelta Accumulated unconsumed pointer movement.
 * @param dt Frame delta time in seconds.
 */
function updatePointerData(
	pointerPosition: Vec2,
	pointerDelta: Vec2,
	additivePointerDelta: Vec2,
	dt: number
)
{
	// Raw pointer data.
	POINTER_OUTPUT.pointer.x = pointerPosition.x;
	POINTER_OUTPUT.pointer.y = pointerPosition.y;

	POINTER_OUTPUT.pointerDelta.x = pointerDelta.x;
	POINTER_OUTPUT.pointerDelta.y = pointerDelta.y;

	// Accumulated additive movement.
	POINTER_OUTPUT.additivePointerDelta.x = additivePointerDelta.x;
	POINTER_OUTPUT.additivePointerDelta.y = additivePointerDelta.y;

	// Clamp frame time to prevent large easing jumps after stalls.
	const clampedDt = Math.min( Math.max( dt, 0 ), MAX_DT );

	// Refresh-rate independent easing.
	const ease = 1 - Math.pow( 1 - EASE_FACTOR, clampedDt * 60 );

	POINTER_OUTPUT.frameEasingFactor = ease;
	
	// -----------------------------------------------------------------
	// A. Global pointer position easing
	// -----------------------------------------------------------------

	POINTER_OUTPUT.pointerPositionEased.x += ( pointerPosition.x - POINTER_OUTPUT.pointerPositionEased.x ) * ease;
	POINTER_OUTPUT.pointerPositionEased.y += ( pointerPosition.y - POINTER_OUTPUT.pointerPositionEased.y ) * ease;

	// -----------------------------------------------------------------
	// B. Additive pointer movement easing (inertia / glide)
	// -----------------------------------------------------------------

	// Calculate the remaining distance between the accumulated target
	// and the progressively eased accumulated movement.
	const remainingX = additivePointerDelta.x - easedAdditivePointerDelta.x;
	const remainingY = additivePointerDelta.y - easedAdditivePointerDelta.y;

	// Expose the remaining distance as the movement signal.
	// Consumers can accumulate this value to produce glide effects.
	POINTER_OUTPUT.additivePointerDeltaRemaining.x = remainingX;
	POINTER_OUTPUT.additivePointerDeltaRemaining.y = remainingY;

	// Advance the eased accumulated movement towards its target.
	easedAdditivePointerDelta.x += remainingX * ease;
	easedAdditivePointerDelta.y += remainingY * ease;

	// -----------------------------------------------------------------
	// C. Normalized pointer position
	// -----------------------------------------------------------------

	// Normalize the already eased position using inverse resolution.
	POINTER_OUTPUT.normalizedPointerPositionEased.x = POINTER_OUTPUT.pointerPositionEased.x * GLOBAL_UNIFORMS.inverseResolution.value.x - 1.0;
	POINTER_OUTPUT.normalizedPointerPositionEased.y = POINTER_OUTPUT.pointerPositionEased.y * GLOBAL_UNIFORMS.inverseResolution.value.y - 1.0;

}

/**
 * Starts the global pointer update loop.
 *
 * Reads pointer data from GLOBAL_POINTER_CONTROLLER, updates POINTER_OUTPUT,
 * notifies frame subscribers, and synchronizes the pointer interaction state.
 *
 * Mount this hook once in the root of the pointer system.
 */
export function useUpdatePointer()
{
	const setState = usePointerStore( state => state.setState );
	const setTargetInteractable = usePointerStore( state => state.setTargetInteractable );

	// -----------------------------------------------------------------
	// Initialize shared pointer data and uniform references.
	// -----------------------------------------------------------------

	useEffect( () => {

		const { x, y } = GLOBAL_POINTER_CONTROLLER.getPosition();
		const additivePointerDelta = GLOBAL_POINTER_CONTROLLER.getDeltaAdditive();

		// Initialize raw and eased pointer positions together.
		// This prevents an initial interpolation from the origin.
		POINTER_OUTPUT.pointer.x = x;
		POINTER_OUTPUT.pointer.y = y;

		POINTER_OUTPUT.pointerPositionEased.x = x;
		POINTER_OUTPUT.pointerPositionEased.y = y;

		// Initialize additive movement and its eased accumulator.
		// Both start at the same position, so there is no artificial
		// remaining movement when the controller first mounts.
		POINTER_OUTPUT.additivePointerDelta.x = additivePointerDelta.x;
		POINTER_OUTPUT.additivePointerDelta.y = additivePointerDelta.y;

		easedAdditivePointerDelta.x = additivePointerDelta.x;
		easedAdditivePointerDelta.y = additivePointerDelta.y;

		POINTER_OUTPUT.additivePointerDeltaRemaining.x = 0;
		POINTER_OUTPUT.additivePointerDeltaRemaining.y = 0;

		// Share stable references with shader uniforms.
		GLOBAL_UNIFORMS.pointer.value = POINTER_OUTPUT.pointer;
		GLOBAL_UNIFORMS.pointerDelta.value = POINTER_OUTPUT.pointerDelta;
		GLOBAL_UNIFORMS.pointerDeltaAdditive.value = POINTER_OUTPUT.additivePointerDelta;

		GLOBAL_UNIFORMS.pointerEased.value = POINTER_OUTPUT.pointerPositionEased;
		GLOBAL_UNIFORMS.pointerNormalized.value = POINTER_OUTPUT.normalizedPointerPosition;
		GLOBAL_UNIFORMS.pointerNormalizedEased.value = POINTER_OUTPUT.normalizedPointerPositionEased;

	}, [] );

	// -----------------------------------------------------------------
	// Global animation loop.
	// -----------------------------------------------------------------

	useEffect( () => {

		let animationFrameId = 0;

		const tick = () => {

			const pointerPosition = GLOBAL_POINTER_CONTROLLER.getPosition();
			const pointerDelta = GLOBAL_POINTER_CONTROLLER.getDelta();
			const additivePointerDelta = GLOBAL_POINTER_CONTROLLER.getDeltaAdditive();

			updatePointerData(
				pointerPosition,
				pointerDelta,
				additivePointerDelta,
				GLOBAL_UNIFORMS.deltaTime.value
			);

			// Notify subscribers after all pointer data has been updated.
			frameListeners.forEach( listener => listener() );

			// Synchronize interaction state.
			setState( GLOBAL_POINTER_CONTROLLER.getState() );
			setTargetInteractable( GLOBAL_POINTER_CONTROLLER.canInteract() );

			animationFrameId = requestAnimationFrame( tick );

		};

		animationFrameId = requestAnimationFrame( tick );

		return () => {
			cancelAnimationFrame( animationFrameId );
		};

	}, [] );

}