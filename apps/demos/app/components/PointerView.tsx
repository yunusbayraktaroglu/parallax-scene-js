"use client";

import { useEffect, useRef } from "react";

import { usePointerStore } from "../stores/pointerStore";
import { POINTER_OUTPUT, subscribePointerFrame } from "../hooks/useUpdatePointer";

export function PointerView()
{
	const ref = useRef<HTMLDivElement>( null );
	
	const state = usePointerStore( store => store.state );
	const targetInteractable = usePointerStore( store => store.targetInteractable );

	useEffect( () => {

		const element = ref.current;

		if ( ! element ){
			return;
		}

		let lastX = NaN;
		let lastY = NaN;

		const apply = () => {

			const { x, y } = POINTER_OUTPUT.pointerPositionEased;

			// The lerp keeps creeping toward the target, so ignore invisible changes
			if ( Math.abs( x - lastX ) < 0.05 && Math.abs( y - lastY ) < 0.05 ){
				return;
			}

			lastX = x;
			lastY = y;

			element.style.translate = `${ x }px ${ y }px`;
		};

		apply();

		return subscribePointerFrame( apply );

	}, [] );

	return (
		<div
			ref={ ref }
			className="pointer"
			data-interactable={ targetInteractable }
			data-state={ state }
		>
			<div className="pointer-inside" />
		</div>
	);
}