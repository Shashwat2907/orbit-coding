import {z} from 'zod';
export const finding=z.object({title:z.string().min(1).max(160),body:z.string().min(1).max(3000),uncertainty:z.string().min(1).max(1500),action:z.string().min(1).max(1200),kind:z.enum(['win','focus','risk'])});
export const findingResponseSchema={type:'OBJECT',properties:{title:{type:'STRING'},body:{type:'STRING'},uncertainty:{type:'STRING'},action:{type:'STRING'},kind:{type:'STRING',enum:['win','focus','risk']}},required:['title','body','uncertainty','action','kind']};
