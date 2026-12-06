export function resolveWorkspaceRoute(href:string){
 const url=new URL(href),params=url.searchParams;
 const legacyWeek=params.get('view')==='roadmap';
 if(legacyWeek){
  params.set('view','dashboard');
  params.set('plan','week');
 }
 const view=params.get('view'),weeklyPlan=view==='dashboard'&&params.get('plan')==='week';
 const kind=params.get('kind')||'task',id=params.get('record');
 const linkedTask=weeklyPlan&&kind==='task'&&(id!==null||params.get('kind')==='task');
 const detail=id||linkedTask||kind==='revision-list'?{kind,id:id??'',attemptId:params.get('attempt')||undefined}:null;
 return {view,weeklyPlan,tab:params.get('tab'),coach:params.get('coach'),detail,replacement:legacyWeek?url:null};
}
