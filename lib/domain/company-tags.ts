import catalog from '../../data/company-catalog.json' with {type:'json'};
import {problemIdentity} from './problem-history.ts';
import type {Problem} from './types';
export function companyTags(url:string):NonNullable<Problem['companies']>{
 const identity=problemIdentity(url);if(!identity.startsWith('leetcode:'))return [];
 const names=(catalog.problems as Record<string,string[]>)[identity.slice(9)]||[];
 return names.map(name=>({name,sourceUrl:`${catalog.repository}/blob/${catalog.commit}/companies/${encodeURIComponent(name)}.csv`,observedAt:catalog.observedAt,window:'Community historical snapshot · May 2022'}));
}
export function enrichCompanies(problems:Problem[]){for(const p of problems){const sourced=companyTags(p.url);if(sourced.length)p.companies=[...(p.companies||[]).filter(c=>!c.sourceUrl.startsWith(catalog.repository)),...sourced];}}
