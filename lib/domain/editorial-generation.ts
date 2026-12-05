import type {Attempt,EditorialGeneration} from './types';

/** Save only allowlisted response metadata, never prompts, API keys or headers. */
export function providerGenerationMetadata(input:unknown):Pick<EditorialGeneration,'modelVersion'|'responseId'|'usage'> {
 const value=input&&typeof input==='object'?input as Record<string,unknown>:{};
 const safeId=(v:unknown)=>typeof v==='string'&&v.length<=200&&/^[A-Za-z0-9._:/=+-]+$/.test(v)?v:undefined;
 const raw=value.usageMetadata&&typeof value.usageMetadata==='object'?value.usageMetadata as Record<string,unknown>:{};
 const usage:NonNullable<EditorialGeneration['usage']>={};
 for(const [field,key] of Object.entries({inputTokens:'promptTokenCount',outputTokens:'candidatesTokenCount',thinkingTokens:'thoughtsTokenCount',cachedTokens:'cachedContentTokenCount',toolTokens:'toolUsePromptTokenCount',totalTokens:'totalTokenCount'})){
  const n=raw[key];if(typeof n==='number'&&Number.isSafeInteger(n)&&n>=0)usage[field as keyof typeof usage]=n;
 }
 return {...(safeId(value.modelVersion)?{modelVersion:safeId(value.modelVersion)}:{}),...(safeId(value.responseId)?{responseId:safeId(value.responseId)}:{}),...(Object.keys(usage).length?{usage}:{})};
}
export function appendEditorialGeneration(attempt:Attempt,receipt:EditorialGeneration){
 // The published draft retains its own receipt when old attempts are pruned.
 attempt.editorialGenerations=[...(attempt.editorialGenerations||[]),receipt].slice(-12);
}
export function generationOutcomeLabel(outcome:EditorialGeneration['outcome']){
 return {requesting:'Request started · result not recorded',published:'Published',rejected:'Response received · draft rejected',failed:'Request failed',rate_limited:'Provider quota reached',interrupted:'Request interrupted · provider completion unknown'}[outcome];
}
