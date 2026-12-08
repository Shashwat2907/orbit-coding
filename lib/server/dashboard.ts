import {dashboardActivity} from '../domain/dashboard';
import {editorActivity} from './editor-evidence';
import {readDashboardDay} from '@/lib/server/learning-reads';
import {load} from '@/lib/server/store';
export async function readDashboardActivity(owner:string,day:string){
 const records=await readDashboardDay(owner,day)??await load(owner);
 const activity=dashboardActivity(records,day);
 try{const captured=await editorActivity(owner,day);return {...activity,capturedSeconds:captured.seconds,captureStatus:'available' as const};}
 catch{return {...activity,capturedSeconds:null,captureStatus:'unavailable' as const};}
}
