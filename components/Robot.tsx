import {robotSvg} from '@/shared/robot.mjs';
export default function Robot({state='idle',className=''}:{state?:string;className?:string}){return <span className={'robot '+className} dangerouslySetInnerHTML={{__html:robotSvg(state)}}/>;}
