import type {CSSProperties} from 'react';

/** Real text remains in the document; masks are a presentation-only enhancement. */
export default function KineticTitle({lines,as:Tag='h2',id,enter=false,className='',variant='rise'}:{lines:string[];as?:'h1'|'h2';id?:string;enter?:boolean;className?:string;variant?:'rise'|'wipe'|'focus'|'assemble'}){
 let word=0;
 return <Tag id={id} className={'kinetic-title '+(enter?'kinetic-enter ':'')+className} data-motion={variant} data-reveal="type" aria-label={lines.join(' ')}>{lines.map((line,index)=><span className="kinetic-line" key={index} aria-hidden="true">{line.split(' ').map((text,i)=><span className="kinetic-mask" key={i}><span className="kinetic-word" style={{'--word-index':word++} as CSSProperties}>{text}{i<line.split(' ').length-1?'\u00a0':''}</span></span>)}</span>)}</Tag>;
}
