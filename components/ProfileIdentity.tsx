'use client';
import {ArrowUpRight} from 'lucide-react';
import type {Workspace} from '@/lib/domain/types';
import PlatformIcon from './PlatformIcon';

// This identity comes from the existing personal workspace import. Supabase
// accounts will supply their own record after the owner-mapping cutover.
export default function ProfileIdentity({s}:{s:Workspace}) {
  const identity=s.identity;
  const accounts=[['leetcode',identity?.handles.leetcode],['codeforces',identity?.handles.codeforces],['github',identity?.handles.github]].filter((a):a is [string,string]=>!!a[1]);
  const urls:Record<string,string>={leetcode:'https://leetcode.com/u/',codeforces:'https://codeforces.com/profile/',github:'https://github.com/'};
  const lc=s.connections.find(c=>c.id==='leetcode'),cf=s.connections.find(c=>c.id==='codeforces');
  return <section className="profile-identity"><div className="profile-person"><span className="profile-monogram">{identity?.name?.slice(0,1)||'O'}</span><div><h1>{identity?.name||'Your profile'}</h1><p>{identity?.username?'@'+identity.username:'Your private coding workspace'}</p></div><span className="profile-private">Private profile</span></div><div className="profile-accounts">{accounts.map(([provider,handle])=><a key={provider} href={urls[provider]+encodeURIComponent(handle)+(provider==='leetcode'?'/':'')} target="_blank" rel="noreferrer"><PlatformIcon provider={provider}/><span>{handle}</span><ArrowUpRight size={14}/></a>)}</div><div className="provider-highlights"><div><span>LeetCode lifetime solves</span><strong>{lc?.stats?.All??'Not fetched'}</strong><small>{lc?.lastSync?'Updated '+new Date(lc.lastSync).toLocaleDateString('en-IN'):'Waiting for a provider refresh'}</small></div><div><span>Codeforces rating</span><strong>{cf?.stats?.rating??'Not fetched'}</strong><small>{cf?.stats?.rank??'Waiting for a provider refresh'}</small></div><div><span>Codeforces contests</span><strong>{cf?.stats?.contests??'Not fetched'}</strong><small>From provider rating history</small></div></div></section>;
}
