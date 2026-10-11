import type {Metadata,Viewport} from 'next';
import './globals.css';
import './workspace.css';
import './chats.css';
import './tokens.css';
import 'katex/dist/katex.min.css';
export const metadata:Metadata={title:'Orbit — Your coding workspace',description:'A private workspace for deliberate learning, DSA, and web development.',manifest:'/manifest.webmanifest',icons:{icon:'/favicon.svg',apple:'/icon-192.png'},appleWebApp:{capable:true,statusBarStyle:'default',title:'Orbit'}};
export const viewport:Viewport={width:'device-width',initialScale:1,themeColor:'rgb(27,29,32)'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><body>{children}</body></html>;}
