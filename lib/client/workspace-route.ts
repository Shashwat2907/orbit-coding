export function resolveWorkspaceRoute(href:string,isArchivedTask:(id:string)=>boolean=()=>false){
 const url=new URL(href),params=url.searchParams;
 const original=url.href;
 if(params.get('view')==='roadmap'){
  params.set('view','dashboard');
  params.set('plan','week');
 }
 const kind=params.get('kind')||'task',id=params.get('record');
 if(params.get('view')==='development'||params.get('tab')==='development'||
  id&&(kind==='development'||kind==='archived-session'||kind==='task'&&isArchivedTask(id))){
  params.set('view','profile');
  params.set('archive','development');
  params.delete('tab');
  params.delete('plan');
 }
 if(kind==='profile'&&id==='github'){
  params.set('view','profile');
  params.delete('kind');
  params.delete('record');
 }
 const view=params.get('view'),weeklyPlan=view==='dashboard'&&params.get('plan')==='week';
 const archivedDevelopment=view==='profile'&&params.get('archive')==='development';
 const linkedTask=weeklyPlan&&kind==='task'&&(id!==null||params.get('kind')==='task');
 const hasDetail=Boolean(params.get('record'))||linkedTask||kind==='revision-list';
 const detail=hasDetail?{kind,id:id??'',attemptId:params.get('attempt')||undefined}:null;
 return {view,weeklyPlan,archivedDevelopment,tab:params.get('tab'),coach:params.get('coach'),detail,replacement:url.href!==original?url:null};
}
