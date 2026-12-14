import type {Workspace} from '../domain/types';

export const captureReceiptKey = '_captureReceipt';
export const captureReceiptVersion = 1;

export type CaptureFingerprint = {
 digest:string;
 source?:{digest:string;size:number};
};
type Receipt = {attemptId:string;digest:string};
const staged = new WeakMap<Workspace,{owner:string;receipt:Receipt}>();

async function sha256(bytes:Uint8Array<ArrayBuffer>){
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}

export async function captureFingerprint(input:Record<string,unknown>&{code?:string}):Promise<CaptureFingerprint>{
 // The validated fields are scalars or an ordered string array. Ignore JSON
 // property order while retaining field presence, exact values and tag order.
 const encoder=new TextEncoder();
 const payload=encoder.encode(JSON.stringify(input,Object.keys(input).sort()));
 const code=input.code===undefined?undefined:encoder.encode(input.code);
 const [digest,sourceDigest]=await Promise.all([sha256(payload),code&&sha256(code)]);
 return {digest,source:code&&sourceDigest?{digest:sourceDigest,size:code.byteLength}:undefined};
}

export function stageCaptureReceipt(state:Workspace,owner:string,receipt:Receipt){
 staged.set(state,{owner,receipt});
}

export function takeCaptureReceipt(state:Workspace,owner:string){
 const entry=staged.get(state);
 staged.delete(state);
 return entry?.owner===owner?entry.receipt:undefined;
}
