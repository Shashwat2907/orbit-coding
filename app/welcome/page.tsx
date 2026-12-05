import type {Metadata} from 'next';
import LandingPage from '@/components/public/LandingPage';
import '../public.css';
export const metadata:Metadata={title:'Orbit — Go beyond the accepted',description:'A private home for your code, the ideas behind it, and the problems worth coming back to. Meet Orby and build understanding that stays.'};
export default function Welcome(){return <LandingPage/>;}
