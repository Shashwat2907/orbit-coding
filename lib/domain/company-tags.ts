import catalog from '../../data/company-catalog.json' with {type:'json'};
import {problemIdentity} from './problem-history.ts';
import type {Problem} from './types';
export function companyTags(url:string):NonNullable<Problem['companies']>{
 const identity=problemIdentity(url);if(!identity.startsWith('leetcode:'))return [];
 const names=(catalog.problems as Record<string,string[]>)[identity.slice(9)]||[];
 return names.map(name=>({name,sourceUrl:`${catalog.repository}/blob/${catalog.commit}/${encodeURIComponent((catalog.sourceDirectories as Record<string,string>)[name])}/all.csv`,observedAt:catalog.observedAt,window:'Community snapshot · 12 July 2026'}));
}
export function repairProblemLink(p:Problem){
 // Some imported hyperlink cells contained their display text rather than a URL.
 // Repair only a matching numeric ID AND exact normalized published title.
 if(/^https?:\/\//i.test(p.url))return;
 const match=p.url.match(/^(\d+)\.\s*(.+)$/);if(!match)return;
 const normalize=(text:string)=>text.toLowerCase().replace(/[^a-z0-9]/g,'');
 const slug=(catalog.identifiers as Record<string,string>)[match[1]],title=(catalog.titles as Record<string,string>)[match[1]];
 if(!slug||!title||normalize(match[2])!==normalize(title))return;
 p.importedUrl=p.importedUrl||p.url;p.url=`https://leetcode.com/problems/${slug}/`;
}
export function enrichCompanies(problems:Problem[]){for(const p of problems){repairProblemLink(p);const sourced=companyTags(p.url);if(sourced.length)p.companies=[...(p.companies||[]).filter(c=>!c.sourceUrl.startsWith(catalog.repository)&&!c.sourceUrl.startsWith('https://github.com/hxu296/leetcode-company-wise-problems-2022')),...sourced];}}
