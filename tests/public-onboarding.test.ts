import {test} from 'node:test';
import assert from 'node:assert/strict';
import {workspaceUserAllowed,pairedAccountAllowed,canonicalLocalAuthUrl} from '../lib/auth/policy.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {applyOnboardingProfile,onboardingStatus,onboardingCompletion} from '../lib/domain/onboarding.ts';
import {splitWorkspace,joinWorkspace} from '../lib/server/records.ts';
const alice='00000000-0000-4000-8000-000000000001',bob='00000000-0000-4000-8000-000000000002';
test('public admission is explicit and requires a verified non-anonymous user',()=>{
 const verified={id:bob,email_confirmed_at:'2026-10-20T00:00:00Z'};
 assert.equal(workspaceUserAllowed(verified,{ORBIT_ALLOWED_USER_IDS:alice}),false);
 assert.equal(workspaceUserAllowed(verified,{ORBIT_PUBLIC_SIGNUP_ENABLED:'1'}),true);
 assert.equal(workspaceUserAllowed({id:bob},{ORBIT_PUBLIC_SIGNUP_ENABLED:'1'}),false);
 assert.equal(workspaceUserAllowed({...verified,is_anonymous:true},{ORBIT_PUBLIC_SIGNUP_ENABLED:'1'}),false);
 assert.equal(workspaceUserAllowed({id:'forged',email_confirmed_at:verified.email_confirmed_at},{ORBIT_PUBLIC_SIGNUP_ENABLED:'1'}),false);
 assert.equal(workspaceUserAllowed({id:alice},{ORBIT_ALLOWED_USER_IDS:alice}),true);
 assert.equal(pairedAccountAllowed(bob,{ORBIT_PUBLIC_SIGNUP_ENABLED:'0',ORBIT_ALLOWED_USER_IDS:alice}),false);
});
test('new-account setup contains no personal progress or default AI consent',()=>{
 const state=initialWorkspace(),status=onboardingStatus(state);
 assert.deepEqual(state.attempts,[]);assert.deepEqual(state.tasks,[]);assert.deepEqual(state.problems,[]);assert.deepEqual(state.identity?.handles,{});
 assert.equal(status.aiConsent,false);assert.equal(status.keySaved,false);assert.equal(status.paired,false);assert.equal(status.name,'');assert.equal(status.submissions,0);
});
test('setup profile preserves learning records, optional handles and unapproved schedules',()=>{
 const state=initialWorkspace();state.identity!.handles.leetcode='existing';state.messages.push({id:'kept',role:'user',text:'Keep this note',timestamp:new Date().toISOString(),intent:'discuss',evidenceIds:[]});
 applyOnboardingProfile(state,{name:'Learner',leetcode:'',codeforces:'tourist',weekdayMinutes:30,weekendMinutes:60});
 assert.equal(state.identity?.name,'Learner');assert.equal(state.identity?.handles.leetcode,'existing');assert.equal(state.identity?.handles.codeforces,'tourist');
 assert.equal(state.messages.length,1);assert.equal(state.setupAcknowledged,false);assert.deepEqual(state.proposals,[]);assert.equal(state.settings.aiConsent,false);
 assert.throws(()=>applyOnboardingProfile(state,{name:'',weekdayMinutes:30,weekendMinutes:60}));
});
test('setup refuses a platform account replacement that already owns captured work',()=>{
 const state=initialWorkspace();state.identity!.handles.leetcode='existing';state.attempts.push({id:'a',provider:'leetcode',providerId:'1',title:'Test',problemUrl:'https://leetcode.com/problems/two-sum/',timestamp:new Date().toISOString(),verdict:'Accepted',language:'cpp',assistance:'unknown'});
 assert.throws(()=>applyOnboardingProfile(state,{name:'Learner',leetcode:'different',weekdayMinutes:30,weekendMinutes:60}),/already has activity/);
});
test('setup status exposes readiness without credentials, tokens or chat contents',()=>{
 const state=initialWorkspace();state._credentials={GEMINI_API_KEY:'sealed-private-value'};state._extensionDevices=[{id:'private-device',extensionId:'private-extension',expiresAt:1000}];
 assert.equal(onboardingStatus(state,500).paired,true);assert.equal(onboardingStatus(state,1001).paired,false);
 const serialized=JSON.stringify(onboardingStatus(state,500));assert(!serialized.includes('sealed-private-value'));assert(!serialized.includes('private-device'));
});
test('completed setup persists as owned metadata and validates its shape',()=>{
 const state=initialWorkspace();state.onboarding={version:1,completedAt:'2026-10-20T00:00:00Z'};
 const split=splitWorkspace(state);assert.deepEqual(joinWorkspace(split.metadata,{}).onboarding,state.onboarding);
 assert.equal(onboardingCompletion.safeParse({version:1,completedAt:'invalid'}).success,false);
});
test('new credential forms canonicalize loopback before any credentials are posted',()=>{
 const origin='http://localhost:5173';for(const path of ['/signup','/forgot-password','/start'])assert.equal(canonicalLocalAuthUrl(new Request('http://127.0.0.1:5173'+path),origin),origin+path);
 assert.equal(canonicalLocalAuthUrl(new Request('http://127.0.0.1:5173/signup',{method:'POST'}),origin),null);
});
