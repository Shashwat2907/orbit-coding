export const transferCategories=['acknowledgement','source','replay','other'] as const;
export type TransferCategory=typeof transferCategories[number];
export type TransferSample={bytes:number;queries:number;transactions:number};
export type TransferBreakdown=Record<TransferCategory,TransferSample>;
export type TransferTotals=TransferSample&{measuredSince?:string;updatedAt?:string;transferBreakdown?:TransferBreakdown};
export const transferCounters=['bytes','queries','transactions'] as const;
export const emptyTransferSample=():TransferSample=>({bytes:0,queries:0,transactions:0});
export const validTransferSample=(sample:TransferSample)=>transferCounters.every(key=>Number.isSafeInteger(sample[key])&&sample[key]>=0);
export type DatabaseUsage={
 enabled:boolean;state:'disabled'|'healthy'|'warning'|'paused'|'unavailable';period:string;
 estimatedBytes:number;queries:number;transactions:number;budgetBytes:number;warningBytes:number;pauseBytes:number;
 optionalWorkPaused:boolean;recheckAt:string;title:string;message:string;measuredSince?:string;updatedAt?:string;transferBreakdown?:TransferBreakdown;
};
export function transferConfiguration(env:Record<string,string|undefined>){
 if(env.ORBIT_TRANSFER_METER_ENABLED&& !['0','1'].includes(env.ORBIT_TRANSFER_METER_ENABLED))throw new Error('Transfer accounting enablement must be 0 or 1.');
 const budget=Number(env.ORBIT_TRANSFER_MONTHLY_BUDGET_BYTES||1_000_000_000);
 if(!Number.isSafeInteger(budget)||budget<1_000_000||budget>1_000_000_000_000)throw new Error('Choose an application transfer budget between 1 MB and 1 TB.');
 return {enabled:env.ORBIT_TRANSFER_METER_ENABLED==='1',budgetBytes:budget};
}
export function transferPeriod(now:number){return new Date(now).toISOString().slice(0,7)+'-01';}
export function databaseUsage(config:ReturnType<typeof transferConfiguration>,totals:TransferTotals|null,now=Date.now()):DatabaseUsage{
 const d=new Date(now),nextMonth=Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1),period=transferPeriod(now);
 const valid=totals&&validTransferSample(totals);
 const bytes=valid?totals!.bytes:0,warningBytes=Math.floor(config.budgetBytes*.7),pauseBytes=Math.floor(config.budgetBytes*.9);
 const state=!config.enabled?'disabled':!valid?'unavailable':bytes>=pauseBytes?'paused':bytes>=warningBytes?'warning':'healthy';
 const copy={disabled:['Transfer accounting is off','Usage has not been measured by this installation.'],healthy:['Database usage is within the app budget','Optional background work can run.'],warning:['Database usage is approaching the app budget','Review usage before running large downloads or repeated backups.'],paused:['Optional processing is paused for the app budget','Saved work and queued jobs remain intact. Interactive use and capture delivery remain available.'],unavailable:['Database usage could not be checked','Optional background work will wait until accounting is available. Saved work and capture delivery remain available.']}[state];
 const breakdown=config.enabled&&valid?totals.transferBreakdown:undefined;
 const validBreakdown=breakdown&&transferCategories.every(category=>breakdown[category]&&validTransferSample(breakdown[category]))&&
  transferCounters.every(key=>transferCategories.reduce((sum,category)=>sum+breakdown[category][key],0)===totals![key]);
 return {enabled:config.enabled,state,period,estimatedBytes:bytes,queries:valid?totals!.queries:0,transactions:valid?totals!.transactions:0,
  budgetBytes:config.budgetBytes,warningBytes,pauseBytes,optionalWorkPaused:state==='paused'||state==='unavailable',
  recheckAt:new Date(Math.min(nextMonth,now+(state==='paused'?6:1)*3600000)).toISOString(),title:copy[0],message:copy[1],
  ...(valid?{measuredSince:totals!.measuredSince,updatedAt:totals!.updatedAt}:{}),
  ...(validBreakdown?{transferBreakdown:breakdown}:{})};
}
