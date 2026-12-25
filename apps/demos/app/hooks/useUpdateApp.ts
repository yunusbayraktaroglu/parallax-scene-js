import { useEffect } from 'react';

import { GLOBAL_CLOCK, GLOBAL_ANIMATOR, GLOBAL_UNIFORMS } from '@/globals';

export function useUpdateApp()
{
	useEffect( () => {

		let animationFrameId = 0;

		const tick = () => {
			
			const deltaTime = GLOBAL_CLOCK.tick();

			const { elapsedTime, elapsedPausedTime } = GLOBAL_CLOCK.getTime();

			// Update uniforms FIRST — any onBegin fired inside animator.tick()
			// must see the exact "now" the shader will render this frame.
			GLOBAL_UNIFORMS.time.value = elapsedTime;
			GLOBAL_UNIFORMS.pausedTime.value = elapsedPausedTime;
			GLOBAL_UNIFORMS.deltaTime.value = deltaTime;

			GLOBAL_ANIMATOR.tick();

			animationFrameId = requestAnimationFrame( tick );

		};

		animationFrameId = requestAnimationFrame( tick );
		
		const handleVisibilityChange = () => {
			if ( document.hidden ){
				GLOBAL_CLOCK.pause();
			} else {
				GLOBAL_CLOCK.resume();
			}
		};

		document.addEventListener( 'visibilitychange', handleVisibilityChange );

		return () => {
			cancelAnimationFrame( animationFrameId );
			document.removeEventListener( 'visibilitychange', handleVisibilityChange );
		};
		
	}, [] );
}