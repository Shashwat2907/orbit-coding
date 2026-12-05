'use client';
import {ArrowUpRight} from 'lucide-react';
import type {Workspace} from '@/lib/domain/types';
import PlatformIcon from './PlatformIcon';
import {providerProfileUrl,type HandleProvider} from '@/lib/domain/provider-handle';

// Identity and platform links belong to this workspace, including empty accounts.
export default function ProfileIdentity({s}:{s:Workspace}) {
  const identity=s.identity;
  const accounts=[['leetcode',identity?.handles.leetcode],['codeforces',identity?.handles.codeforces],['github',identity?.handles.github]].filter((a):a is [HandleProvider,string]=>!!a[1]);
  return <section className="profile-identity"><div className="profile-person"><span className="profile-monogram">{identity?.name?.slice(0,1)||'O'}</span><div><h1>{identity?.name||'Your profile'}</h1><p>{identity?.username?'@'+identity.username:'Your private coding workspace'}</p></div><span className="profile-private">Private profile</span></div><div className="profile-accounts">{accounts.map(([provider,handle])=><a key={provider} href={providerProfileUrl(provider,handle)} target="_blank" rel="noreferrer"><PlatformIcon provider={provider}/><span>{handle}</span><ArrowUpRight size={14}/></a>)}</div></section>;
}
