import type {Workspace} from '../domain/types';
import {dashboardActivity} from '../domain/dashboard';
import {editorActivity} from './editor-evidence';
export async function readDashboardActivity(owner:string,state:Workspace,day:string){
 const activity=dashboardActivity(state,day);
 try{const captured=await editorActivity(owner,day);return {...activity,capturedSeconds:captured.seconds,captureStatus:'available' as const};}
 catch{return {...activity,capturedSeconds:null,captureStatus:'unavailable' as const};}
}
