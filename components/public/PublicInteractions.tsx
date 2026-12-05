'use client';
import Link from 'next/link';
import {useEffect,useRef,type ReactNode} from 'react';
import {Accordion} from '@base-ui/react/accordion';
import {motion,useReducedMotion,useScroll,useSpring,useTransform} from 'motion/react';
import {ArrowUpRight,Plus} from 'lucide-react';

export function LandingMotion(){
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const nodes=Array.from(document.querySelectorAll<HTMLElement>('.orbit-cinematic [data-reveal], .orbit-cinematic [data-story-reveal]'));
  const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){(entry.target as HTMLElement).dataset.pending='false';observer.unobserve(entry.target);}}},{threshold:.1});
  for(const node of nodes){if(!media.matches&&node.getBoundingClientRect().top>innerHeight)node.dataset.pending='true';observer.observe(node);}
  const settle=()=>{if(media.matches)for(const node of nodes)node.dataset.pending='false';};
  media.addEventListener('change',settle);
  return()=>{observer.disconnect();media.removeEventListener('change',settle);for(const node of nodes)delete node.dataset.pending;};
 },[]);
 return null;
}

export function OrbitCTA({href,children}:{href:string;children:ReactNode}){
 return <Link href={href} className="orbit-cta"><span className="orbit-cta-copy">{children}</span><span className="orbit-cta-arrow" aria-hidden="true"><ArrowUpRight size={19}/><ArrowUpRight size={19}/></span></Link>;
}

export function ScrollScene({children,className='',depth=1}:{children:ReactNode;className?:string;depth?:number}){
 const ref=useRef<HTMLDivElement>(null),reduced=useReducedMotion();
 const {scrollYProgress}=useScroll({target:ref,offset:['start end','end start']});
 const progress=useSpring(scrollYProgress,{duration:.5,bounce:0});
 const transform=useTransform(progress,[0,.5,1],[`perspective(1300px) translate3d(0,${25*depth}px,0) rotateX(${3*depth}deg) rotateY(${-3*depth}deg)`,`perspective(1300px) translate3d(0,0px,0) rotateX(0deg) rotateY(0deg)`,`perspective(1300px) translate3d(0,${-20*depth}px,0) rotateX(${-2*depth}deg) rotateY(${3*depth}deg)`]);
 return <div ref={ref} className={'scroll-scene '+className}><motion.div className="scroll-scene-camera" style={{transform:reduced?'none':transform}}>{children}</motion.div></div>;
}

export function AnimatedFAQ({questions}:{questions:readonly (readonly [string,string])[]}){
 return <Accordion.Root className="orbit-faq-list">{questions.map(([question,answer],i)=><Accordion.Item key={question} value={i} className="orbit-faq-item"><Accordion.Header><Accordion.Trigger className="orbit-faq-trigger"><span><small>{String(i+1).padStart(2,'0')}</small>{question}</span><Plus size={20}/></Accordion.Trigger></Accordion.Header><Accordion.Panel className="orbit-faq-panel" keepMounted><div className="orbit-faq-answer">{answer}</div></Accordion.Panel></Accordion.Item>)}</Accordion.Root>;
}
