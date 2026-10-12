// Formatting is synchronous and expensive to initialize. Keep the small set of
// locale/timezone/options combinations, rather than rebuilding one per row.
const formatters=new Map<string,Intl.DateTimeFormat>();
export function formatDate(value:Date,locale:string,options:Intl.DateTimeFormatOptions){
 const key=JSON.stringify([locale,options]);
 let formatter=formatters.get(key);
 if(!formatter){formatter=new Intl.DateTimeFormat(locale,options);if(formatters.size>=32)formatters.delete(formatters.keys().next().value!);formatters.set(key,formatter);}
 return formatter.format(value);
}
export function formatCalendarDay(day:string,options:Intl.DateTimeFormatOptions){
 return formatDate(new Date(day+'T12:00:00Z'),'en-IN',{...options,timeZone:'UTC'});
}
