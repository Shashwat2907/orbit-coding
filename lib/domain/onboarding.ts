import {z} from 'zod';
import type {Workspace} from './types';
import {providerHandle,setProviderHandle} from './provider-handle.ts';
export const onboardingCompletion=z.object({version:z.literal(1),completedAt:z.string().datetime()});
export const onboardingStatusSchema=z.object({revision:z.number().int().positive(),name:z.string(),handles:z.object({leetcode:z.string(),codeforces:z.string()}),weekdayMinutes:z.number(),weekendMinutes:z.number(),paired:z.boolean(),submissions:z.number(),aiConsent:z.boolean(),keySaved:z.boolean(),completed:z.boolean()});
export const onboardingProfile=z.object({name:z.string().trim().min(1).max(60),leetcode:providerHandle.or(z.literal('')).default(''),codeforces:providerHandle.or(z.literal('')).default(''),weekdayMinutes:z.number().int().min(0).max(480),weekendMinutes:z.number().int().min(0).max(720)}).strict();
export function applyOnboardingProfile(state:Workspace,input:unknown){
 const value=onboardingProfile.parse(input);
 for(const provider of ['leetcode','codeforces'] as const)if(value[provider])setProviderHandle(state,provider,value[provider]);
 state.identity??={name:'Your workspace',username:'',handles:{}};state.identity.name=value.name;
 state.settings.weekdayMinutes=value.weekdayMinutes;state.settings.weekendMinutes=value.weekendMinutes;
 return state;
}
export function onboardingStatus(state:Workspace,now=Date.now()){
 return {revision:state.revision,name:state.identity?.name==='Your workspace'?'':state.identity?.name||'',handles:{leetcode:state.identity?.handles.leetcode||'',codeforces:state.identity?.handles.codeforces||''},weekdayMinutes:state.settings.weekdayMinutes,weekendMinutes:state.settings.weekendMinutes,paired:Boolean(state._extensionDevices?.some(device=>device.expiresAt>now)),submissions:state.totals?.attempts??state.attempts.length,aiConsent:state.settings.aiConsent,keySaved:Boolean(state._credentials?.GEMINI_API_KEY),completed:Boolean(state.onboarding)};
}
export type OnboardingStatus=ReturnType<typeof onboardingStatus>;
