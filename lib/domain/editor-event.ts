import {z} from 'zod';
const context={eventId:z.string().guid(),deviceId:z.string().guid(),episodeId:z.string().guid(),sequence:z.number().int().min(0).max(10_000_000),provider:z.enum(['leetcode','codeforces']),problemUrl:z.string().url().max(1000),title:z.string().min(1).max(300),language:z.string().max(100),occurredAt:z.string().datetime(),activeMs:z.number().int().min(0).max(5000),engagedMs:z.number().int().min(0).max(5000).optional()};
export const editorEvent=z.discriminatedUnion('kind',[
 z.object({...context,kind:z.literal('checkpoint'),payload:z.object({code:z.string().max(100000)}).strict()}),
 z.object({...context,kind:z.literal('edit'),payload:z.object({prefix:z.number().int().min(0).max(100000),remove:z.number().int().min(0).max(100000),insert:z.string().max(100000),baseSequence:z.number().int().min(0)}).strict()}),
 z.object({...context,kind:z.enum(['focus','idle','submission_marker']),payload:z.object({providerId:z.string().max(200).optional()}).strict()})
]).superRefine((event,ctx)=>{if(event.engagedMs!==undefined&&event.activeMs>event.engagedMs)ctx.addIssue({code:z.ZodIssueCode.custom,path:['engagedMs'],message:'Problem-work time must include its editor activity.'});});
export type EditorEvent=z.infer<typeof editorEvent>;
