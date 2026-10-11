export type AiUsage={date:string;count:number;legacy?:number;operations?:Partial<Record<'coaching'|'transcription'|'speech'|'analysis',number>>};
export const aiLimits:Record<'coaching'|'transcription'|'speech'|'analysis',number>;
export function aiAvailable(usage:AiUsage,kind:keyof typeof aiLimits,date:string):boolean;
export function useAi(usage:AiUsage,kind:keyof typeof aiLimits,date:string):AiUsage;
export function mergeAiUsage(base:AiUsage,observed:AiUsage,current:AiUsage):AiUsage;
