'use client';
import {useCallback,useLayoutEffect,useRef} from 'react';

// Stable event identity lets unchanged views skip rendering. Update only after
// commit, so an abandoned render never exposes its draft state to a live action.
// These are event handlers; don't invoke them while rendering a component.
export function useStableAction<Args extends unknown[],Result>(action:(...args:Args)=>Result){
 const latest=useRef(action);
 useLayoutEffect(()=>{latest.current=action;},[action]);
 return useCallback((...args:Args)=>latest.current(...args),[]);
}
