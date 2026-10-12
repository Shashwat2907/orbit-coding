"use client"

import * as React from "react"
import { Tooltip as TooltipPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import {useOverlayTransition} from "./use-overlay-transition"
const LeavingContext=React.createContext(false);

function TooltipProvider({
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  )
}

function Tooltip({open,defaultOpen,onOpenChange,...props}: React.ComponentProps<typeof TooltipPrimitive.Root>) {
 const state=useOverlayTransition({open,defaultOpen,onOpenChange},125);
 return <LeavingContext.Provider value={state.leaving}><TooltipPrimitive.Root data-slot="tooltip" {...props} open={state.open} onOpenChange={state.onOpenChange}/></LeavingContext.Provider>;
}

function TooltipTrigger({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

function TooltipContent({
  className,
  sideOffset = 0,
  children,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content>) {
  const leaving=React.useContext(LeavingContext);
  return (
    <TooltipPrimitive.Portal forceMount={leaving||undefined}>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        data-leaving={leaving||undefined}
        inert={leaving}
        sideOffset={sideOffset}
        className={cn(
          "z-50 w-fit origin-(--radix-tooltip-content-transform-origin) rounded-md bg-foreground px-3 py-1.5 text-xs text-balance text-background ",
          className
        )}
        {...props}
      >
        {children}
        <TooltipPrimitive.Arrow className="z-50 size-2.5 translate-y-[calc(-50%_-_2px)] rotate-45 rounded-[2px] bg-foreground fill-foreground" />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }
