import {HttpError} from './http-error.ts';

export const geminiKeyHeader='X-Orbit-Gemini-Key';
export function requestGeminiKey(request:Request){
 const key=request.headers.get(geminiKeyHeader);
 if(!key)throw new HttpError(428,'Add your Gemini API key for this session, then try again.');
 if(!/^[A-Za-z0-9_-]{20,500}$/.test(key))throw new HttpError(400,'Enter a valid Gemini API key.');
 return key;
}
export function omitGeminiKey(text:string,key:string){return text.replaceAll(key,'[private]');}
export function geminiErrorMessage(error:unknown,key:string,fallback:string){
 return error instanceof SyntaxError?fallback:error instanceof Error?omitGeminiKey(error.message,key):fallback;
}

export function redactGeminiStream(key:string,emit:(text:string)=>void){
 let pending='';
 return {
  write(delta:string){
   const text=omitGeminiKey(pending+delta,key);
   // Hold only a suffix that could become the key in the next provider event.
   let keep=Math.min(key.length-1,text.length);
   while(keep>0&&!text.endsWith(key.slice(0,keep)))keep--;
   const safe=text.slice(0,text.length-keep);
   pending=text.slice(text.length-keep);
   if(safe)emit(safe);
  },
  flush(){if(pending)emit(pending);pending='';},
 };
}
