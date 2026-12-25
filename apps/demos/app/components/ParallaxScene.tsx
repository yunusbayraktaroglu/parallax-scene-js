"use client";

import { useRef, useEffect, useMemo } from "react";
import { ParallaxScene as PType, type ParallaxSceneOptions } from "@pronotron/parallax-scene-js";

import { GLOBAL_UNIFORMS, GLOBAL_POINTER_CONTROLLER } from "../globals";

import { useParallaxScene } from "@/hooks/useParallaxScene";
import { POINTER_OUTPUT, subscribePointerFrame } from "@/hooks/useUpdatePointer";

import { LoadingBar } from "./LoadingBar";

export type ParallaxSceneProps = ParallaxSceneOptions & {
	/**
     * Defines how pointer movement is mapped to output values.
     *
     * - `standard`: Maps the pointer position directly to the target boundaries.
     * Top-left is -1 (or 0), Bottom-right is +1.
     * Best for: Mouse usage, UI sliders, and precise controls.
     * Note: On touch devices, tapping different spots causes values to "jump" instantly.
     *
     * - `glide`: Movement is calculated as a delta from the initial pointer-(over|down) position.
     * The center point is dynamic (wherever the user starts touching).
     * Best for: Touch devices, virtual joysticks, and camera look controls.
     * Note: Highly dependent on sensitivity; extreme movements may be required to reach full values.
	 * 
	 * @default 'standard'
     */
	controlType: 'standard' | 'glide';
	/**
	 * Use different pointer control area instead of Scene rect itself
	 * 
	 * @default 'self'
	 */
	controlRect?: 'self' | 'window' | HTMLElement;
	/**
	 * If true, activates controls only when the pointer is on the ParallaxScene
	 * 
	 * @default true
	 */
	limitControl?: boolean;
};

export type SceneRect = {
    left: number;
    top: number;
    bottom: number;
    width: number;
    height: number;
};

type ScenePointerProps = {
	scene: PType;
	sceneRect: SceneRect;
	sceneRef: React.RefObject<HTMLDivElement>;
	limitControl: boolean;
};

export function ParallaxScene( { id, layers, controlType = 'standard', controlRect = 'self', limitControl = true }: ParallaxSceneProps )
{
	const sceneRef = useRef<HTMLDivElement>( null ! );
	
	const { scene, sceneRect, loaded } = useParallaxScene( { sceneRef, id, layers, controlType, controlRect, limitControl } );

	const pointer = useMemo( () => {

		if ( ! scene || ! sceneRect ){
			return null;
		}

		const pointerProps = { scene, sceneRect, sceneRef, limitControl } as const;

		switch ( controlType )
		{
			case "glide":
				return <SceneGlidePointer { ...pointerProps } />;
			case "standard":
			default:
				return <SceneStandardPointer { ...pointerProps } />;
		};

	}, [ scene, sceneRect, controlType, limitControl, sceneRef ] );

	return (
		<div ref={ sceneRef } className="parallaxScene flex w-full h-full items-center justify-center text-center">
			{/* Wait for sceneRect that helps to start with correct pointer start position */}
			{ ( ! scene || ! sceneRect ) ? <LoadingBar loaded={ loaded } sceneID={ id } /> : pointer }
		</div>
	);
}


function SceneStandardPointer( { scene, sceneRect, sceneRef, limitControl }: ScenePointerProps )
{
	/**
	 * Maintains an independent eased pointer position for this scene.
	 *
	 * Easing pauses while another scene is active, preserving the previous
	 * position and preventing snapping when this scene becomes active again.
	 */
	const sceneEasedPointerRef = useRef( scene.pointer );

	const { left, top, width, height } = sceneRect;

	useEffect( () => {

		const unsubscribe = subscribePointerFrame( () => {

			const currentTarget = GLOBAL_POINTER_CONTROLLER.getPointerTarget();

			// Preserve the scene's easing state while inactive.
			if ( limitControl && sceneRef.current !== currentTarget ) return;

			const pointer = POINTER_OUTPUT.pointer;
			const easedPointer = sceneEasedPointerRef.current;

			// Convert screen coordinates into scene-local normalized coordinates.
			const targetX = Math.min( Math.max( ( pointer.x - left ) / width, 0 ), 1 );
			const targetY = Math.min( Math.max( ( pointer.y - top ) / height, 0 ), 1 );

			// Nothing to interpolate when the pointer has already settled.
			if ( targetX === easedPointer.x && targetY === easedPointer.y ) return;

			const ease = POINTER_OUTPUT.frameEasingFactor;

			easedPointer.x += ( targetX - easedPointer.x ) * ease;
			easedPointer.y += ( targetY - easedPointer.y ) * ease;

		} );

		return unsubscribe;

	}, [ scene, sceneRect, sceneRef, limitControl ] );

	return null;
}

function SceneGlidePointer( { scene, sceneRef, limitControl }: ScenePointerProps )
{
	useEffect( () => {

		const unsubscribe = subscribePointerFrame( () => {

			const currentTarget = GLOBAL_POINTER_CONTROLLER.getPointerTarget();

			if ( limitControl && sceneRef.current !== currentTarget ) return;

			const additive = POINTER_OUTPUT.additivePointerDeltaRemaining;
			const current = scene.pointer;

			// Apply the remaining eased additive movement
			const x = Math.min( Math.max( current.x + additive.x * 0.0001, 0 ), 1 );
			const y = Math.min( Math.max( current.y + additive.y * 0.0001, 0 ), 1 );

			scene.setPointer( x, y );

		} );

		return unsubscribe;

	}, [ scene, sceneRef, limitControl ] );

	return null;
}