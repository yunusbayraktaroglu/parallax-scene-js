"use client";

import { useEffect, useCallback } from 'react';
import { usePathname } from 'next/navigation'
import { ResizeObserver as Polyfill } from '@juggle/resize-observer';

import { GLOBAL_IO_CONTROLLER } from '../globals';

/**
 * User device viewport data
 */
type ViewportData = {
	height: number;
	offsetTop: number;
	scale: number;
};

/**
 * Using a provider helps the initialization of the IO controller in a top component,
 * calculating viewport props at the end after registering all nodes to IO controller
 */
export function usePronotronIO()
{
	const pathname = usePathname();
	
	const getViewport = useCallback<() => ViewportData>(() => {
		if ( window.visualViewport ){
			return {
				height: window.visualViewport.height,
				offsetTop: window.visualViewport.offsetTop,
				scale: window.visualViewport.scale,
			};
		}
		return {
			height: window.innerHeight,
			offsetTop: 0,
			scale: 1,
		};
	}, [] );

	const updateLayout = useCallback( ( vp: ViewportData ) => {
		GLOBAL_IO_CONTROLLER.updateViewportLayout( vp.offsetTop, vp.offsetTop + vp.height );
	}, [] );

	useEffect( () => {
		/**
		 * - If a page directly accessed, it runs before general setup
		 * - run handleScroll() for jumpy page starts
		 * 
		 * <Provider> (General Setup, set viewport, scroll/resize events)
		 *    <Page> (Reset tracking events, set scroll 0)
		 *    <Page> (Reset tracking events, set scroll 0)
		 * </Provider>
		 * 
		 * @important
		 * Using Next.js set scroll to false on <Link> components
		 * 
		 * @important
		 * React renders components child to parent
		 */
		window.scrollTo( { top: 0 } );

		const vp = getViewport();
		
		updateLayout( vp );
		GLOBAL_IO_CONTROLLER.setLastScroll( 0 );
		GLOBAL_IO_CONTROLLER.handleScroll( window.scrollY );

	}, [ pathname ] );

	useEffect( () => {

		/**
		 * Needs table loop:
		 * - Scroll event
		 * - ResizeObserver event (changes layout)
		 * - VisibleViewport mobile event (dont changes layout)
		 * - Zoom mobile event
		 */
		let needsTick = false;
		let animationFrameId = 0;

		let { height: lastHeight, scale: lastZoom } = getViewport();

		const scrollTicker = () => {
			needsTick = true;
		};
		const scroll = () => {
			GLOBAL_IO_CONTROLLER.handleScroll( window.scrollY );
			needsTick = false;
		};
		const layoutResize = () => {
			const vp = getViewport();
			updateLayout( vp );
			// Resizing updates layout. Needs recalculate node bounds
			GLOBAL_IO_CONTROLLER.updatePositions( document.documentElement.scrollHeight );
			// Request a scroll handle
			scrollTicker();
		};

		/**
		 * - Mobile statusbar shrink/expand
		 * - Mobile zoom
		 */
		const visualViewportResize = ( vp: ViewportData ) => {
			// VisualViewport changes doesnt affects layout
			updateLayout( vp );
			// Request a scroll handle
			scrollTicker();
		};

		/**
		 * Challenges:
		 * 
		 * - Mobile Zoom: When user zoomed-in(pinch) with mobile browser, just changing "visualViewport.offset" property. 
		 * Browser stops triggering scroll for a portion of area. Scroll event should manually triggered each frame.
		 * 
		 * - Mobile topbar shrink/expand behaviour: Browser stops triggering scroll while shrinking/expanding topbar. 
		 * Just changing "visualViewport.height" property. Scroll event should manually triggered each frame.
		 */
		const tick = () => {

			const vp = getViewport();

			// if ( lastZoom !== vp.scale ){
			// 	/**
			// 	 * Just update the viewport 1 time
			// 	 */
			// 	lastZoom = vp.scale;
			// 	visualViewportResize( vp );
			// }
			// if ( lastZoom !== 1 ){
			// 	/**
			// 	 * With the mobile zoom not 1.0, scroll events not triggered while user moving the screen.
			// 	 * Manually trigger scroll event
			// 	 */
			// 	scrollTicker()
			// }
			if ( lastHeight !== vp.height ){
				/**
				 * May mobile statusbar shrink/expand
				 */
				lastHeight = vp.height;
				visualViewportResize( vp );
			}
			if ( needsTick ){
				scroll();
			}

			animationFrameId = requestAnimationFrame( tick );
		};

		animationFrameId = requestAnimationFrame( tick );

		window.addEventListener( 'scroll', scrollTicker, { passive: true } );

		/**
		 * (x) window.addEventListener( 'resize', onResize );
		 * 
		 * - Do not use window.resize event, it's firing every scroll in mobile devices because of topbar behavior.
		 * - Use ResizeObserverPolyfill from '@juggle/resize-observer' to support old devices.
		 * 
		 * This is not running when mobile topbar shrink/expand
		 */
		const ResizeObserver = window.ResizeObserver || Polyfill;
		const ro = new ResizeObserver(() => {
			layoutResize();
		});
		ro.observe( document.body ); // Watch dimension changes on body

		//console.log( pronotronIO );

		return () => {
			window.removeEventListener( 'scroll', scrollTicker );
			cancelAnimationFrame( animationFrameId );
			ro.disconnect();
		}
		
	}, [] );

}