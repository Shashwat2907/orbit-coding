import {z} from 'zod';
const text=z.string().min(1).max(2500);
export const attemptReview=z.object({
 classification:z.enum(['baseline','fix','pivot','refinement','unchanged','uncertain']),summary:text,
 changes:z.array(z.object({category:z.enum(['Correctness','Complexity','Approach','Implementation']),observation:text,evidence:text,nextStep:text})).max(6),
 editorial:z.array(z.object({level:z.enum(['Brute','Better','Optimal']),approach:text,explanation:text,time:text,space:text,relationship:z.enum(['submitted','previous','alternative','unverified'])})).length(3),
 uncertainty:text,recallPrompt:text,
});
const string={type:'STRING'};
export const attemptReviewResponseSchema={type:'OBJECT',properties:{classification:{...string,enum:['baseline','fix','pivot','refinement','unchanged','uncertain']},summary:string,uncertainty:string,recallPrompt:string,changes:{type:'ARRAY',items:{type:'OBJECT',properties:{category:{...string,enum:['Correctness','Complexity','Approach','Implementation']},observation:string,evidence:string,nextStep:string},required:['category','observation','evidence','nextStep']}},editorial:{type:'ARRAY',items:{type:'OBJECT',properties:{level:{...string,enum:['Brute','Better','Optimal']},approach:string,explanation:string,time:string,space:string,relationship:{...string,enum:['submitted','previous','alternative','unverified']}},required:['level','approach','explanation','time','space','relationship']}}},required:['classification','summary','changes','editorial','uncertainty','recallPrompt']};
