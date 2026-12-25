"use client";

import { useEffect } from "react";

import { GLOBAL_POINTER_CONTROLLER } from "../globals";

import { useUpdateApp } from "../hooks/useUpdateApp";
import { useUpdatePointer } from "../hooks/useUpdatePointer";
import { usePronotronIO } from "../hooks/usePronotronIO";

export function AppUpdater()
{
	useUpdateApp();
	useUpdatePointer();
	usePronotronIO();

	useEffect( () => {
		GLOBAL_POINTER_CONTROLLER.startEvents( {
			target: document.body,
			startPosition: {
				x: window.innerWidth / 2,
				y: window.innerHeight / 2,
			},
		} );
	}, [] );

	return null;
}