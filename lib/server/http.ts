import {deviceOwner} from './device-access';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {Conflict} from './store';
import {z} from 'zod';
export class HttpError extends Error{constructor(public status:number,message:string){super(message);}}
export async function owner(request:Request,write=false){if(new URL(request.url).pathname.startsWith('/api/extension/device/')){try{return await deviceOwner(request);}catch(e){throw new HttpError(401,e instanceof Error?e.message:'Device pairing unavailable.');}}const user=await getChatGPTUser();if(!user)throw new HttpError(401,'Sign in to open your private workspace.');if(write){const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin)throw new HttpError(403,'This request did not originate from your workspace.');}return user.userId;}
export function json(value:unknown,status=200){return Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}
export async function endpoint(fn:()=>Promise<Response>){try{return await fn();}catch(e){if(e instanceof z.ZodError)return json({error:e.issues.map(i=>i.message).join('; ')},400);if(e instanceof Conflict)return json({error:e.message},409);if(e instanceof HttpError)return json({error:e.message},e.status);return json({error:e instanceof Error?e.message:'Unable to complete this action.'},422);}}
export async function body(request:Request){const text=await request.text();if(text.length>2_000_000)throw new HttpError(413,'This request is too large.');try{return JSON.parse(text);}catch{throw new HttpError(400,'Invalid request.');}}
export const version=z.number().int().positive();
