'use client';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import type {ReactNode} from 'react';
/** Infrequent state feedback; the button's label remains the static cue. */
export default function IconSwap({state,children}:{state:string;children:ReactNode}){
 const reduce=useReducedMotion();
 return <span className="icon-swap" aria-hidden="true"><AnimatePresence initial={false} mode="popLayout"><motion.span key={state} initial={{opacity:0,transform:reduce?'none':'scale(0.25)',filter:reduce?'none':'blur(4px)'}} animate={{opacity:1,transform:reduce?'none':'scale(1)',filter:reduce?'none':'blur(0px)'}} exit={{opacity:0,transform:reduce?'none':'scale(0.25)',filter:reduce?'none':'blur(4px)'}} transition={{type:'spring',duration:0.3,bounce:0}}>{children}</motion.span></AnimatePresence></span>;
}
