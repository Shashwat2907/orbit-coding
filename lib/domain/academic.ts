// Transcribed from the user's SY-II / E2 timetable, Semester I 2026–27.
// Mentor meet is excluded; Tuesday CEP ends at 16:00 at the user's direction.
export const instructionEnd='2026-11-05';
export const classes:Record<number,{start:string;end:string;label:string}[]>={
 1:[{start:'10:00',end:'11:00',label:'MDM'},{start:'11:00',end:'12:00',label:'COA'},{start:'12:45',end:'13:45',label:'UHV'},{start:'13:45',end:'14:45',label:'DS'},{start:'15:00',end:'17:00',label:'DSL · E2'}],
 2:[{start:'10:00',end:'12:00',label:'COAL · E2'},{start:'12:45',end:'13:45',label:'DM'},{start:'13:45',end:'14:45',label:'COA'},{start:'15:00',end:'16:00',label:'CEP · E2'}],
 3:[{start:'10:00',end:'11:00',label:'DS'},{start:'11:00',end:'12:00',label:'MDM tutorial · E2'},{start:'12:45',end:'13:45',label:'EEFM'},{start:'13:45',end:'14:45',label:'UHV'},{start:'15:00',end:'17:00',label:'PDCR · E2'}],
 4:[{start:'11:00',end:'12:00',label:'DM'},{start:'12:45',end:'14:45',label:'FLS · E2'},{start:'15:00',end:'17:00',label:'DSL · E2'}],
 5:[{start:'10:00',end:'11:00',label:'MDM'},{start:'11:00',end:'12:00',label:'COA'},{start:'12:45',end:'13:45',label:'DM'},{start:'13:45',end:'14:45',label:'DS'}]
};
export function minute(time:string){const [h,m]=time.split(':').map(Number);return h*60+m;}
export function collegeCapacity(day:string){if(day>instructionEnd)return 0;const weekday=new Date(day+'T12:00:00Z').getUTCDay();return Math.min(180,420-(classes[weekday]||[]).reduce((n,c)=>n+minute(c.end)-minute(c.start),0));}
export function commitments(day:string){return day<=instructionEnd?classes[new Date(day+'T12:00:00Z').getUTCDay()]||[]:[];}
