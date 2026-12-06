'use client';
import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Plus} from 'lucide-react';
import {githubProjectLimit,githubProjectSchema,githubProjectsSchema,githubRepository,type GitHubProject} from '@/lib/domain/github-projects';
import type {Workspace} from '@/lib/domain/types';
import Dialog from './Dialog';

type Save=(path:string,payload:Record<string,unknown>,method:string)=>Promise<Workspace|null>;
type Editor={action:'add'|'edit'|'remove';index:number;project:GitHubProject;baseline:GitHubProject[]};
const blank={title:'',url:'',description:''};
const projectKey=(list:GitHubProject[])=>JSON.stringify(list.map(({title,url,description})=>[title,url,description]));

export default function GitHubProjects({projects,busy,mutate}:{projects:GitHubProject[];busy:boolean;mutate:Save}){
 const [editor,setEditor]=useState<Editor|null>(null);
 const [error,setError]=useState('');
 const [fields,setFields]=useState<Partial<Record<keyof GitHubProject,string>>>({});
 const addButton=useRef<HTMLButtonElement>(null),heading=useRef<HTMLHeadingElement>(null);
 const list=useRef<HTMLUListElement>(null);
 const trigger=useRef<HTMLButtonElement>(null);
 const formError=useRef<HTMLParagraphElement>(null);
 const changed=editor&&projectKey(editor.baseline)!==projectKey(projects);
 const currentIndex=editor&&editor.action!=='add'?projects.findIndex(project=>project.url.toLowerCase()===editor.baseline[editor.index].url.toLowerCase()):-1;
 const currentProject=currentIndex>=0?projects[currentIndex]:undefined;
 const inFlight=useRef(false);
 useEffect(()=>{if(!busy&&(error||changed))formError.current?.focus();},[busy,error,changed]);

 function open(button:HTMLButtonElement,action:Editor['action'],index=projects.length){
  trigger.current=button;
  setFields({});setError('');
  setEditor({action,index,project:projects[index]||blank,baseline:projects});
 }

 function cancel(){
  setEditor(null);
  requestAnimationFrame(()=>{
   const previous=trigger.current;
   if(previous?.isConnected&&!previous.disabled)previous.focus();
   else if(addButton.current&&!addButton.current.disabled)addButton.current.focus();
   else heading.current?.focus();
  });
 }

 async function save(){
  if(!editor||busy||changed||inFlight.current)return;
  setFields({});setError('');
  const {action,index,baseline,project}=editor;
  const next=baseline.slice();
  if(action==='remove')next.splice(index,1);
  else{
   const fieldResult=githubProjectSchema.safeParse(project);
   if(!fieldResult.success){
    const invalid=Object.fromEntries(fieldResult.error.issues.map(issue=>[String(issue.path[0]),issue.message]));
    setFields(invalid);
    document.getElementById('github-project-'+Object.keys(invalid)[0])?.focus();
    return;
   }
   next.splice(index,action==='add'?0:1,fieldResult.data);
  }
  const result=githubProjectsSchema.safeParse(next);
  if(!result.success){
   const issue=result.error.issues[0];
   if(issue.path[1]==='url'){
    setFields({url:'This repository is already in GitHub projects.'});
    document.getElementById('github-project-url')?.focus();
   }else setError(issue.message);
   return;
  }
  inFlight.current=true;
  try{
   if(!await mutate('github-projects',{projects:result.data,expectedProjects:baseline},'PUT')){
    setError('Could not save GitHub projects. Your input is still here. Try again after checking the current list.');
    return;
   }
  }finally{inFlight.current=false;}
  setEditor(null);
  requestAnimationFrame(()=>{
   const row=list.current?.children[action==='remove'?Math.min(index,next.length-1):index];
   (row?.querySelector<HTMLElement>('a')||addButton.current||heading.current)?.focus();
  });
 }

 function field(key:keyof GitHubProject){
  return {id:'github-project-'+key,value:editor?.project[key]??'',disabled:busy,
   'aria-invalid':Boolean(fields[key]),'aria-describedby':fields[key]?'github-project-'+key+'-error':undefined,
   onChange:(event:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>{
    const value=event.target.value;
    setEditor(current=>current&&{...current,project:{...current.project,[key]:value}});
    setFields(current=>({...current,[key]:undefined}));
   }};
 }

 function fieldError(key:keyof GitHubProject){
  return fields[key]&&<span className="command-error" id={'github-project-'+key+'-error'}>{fields[key]}</span>;
 }

 return <section className="profile-projects" aria-labelledby="github-project-heading">
  <div className="section-header"><h2 id="github-project-heading" tabIndex={-1} ref={heading}>GitHub projects</h2>
   <button className="button secondary" ref={addButton} disabled={busy||projects.length>=githubProjectLimit} onClick={event=>open(event.currentTarget,'add')}><Plus size={16}/>Add project</button>
  </div>
  {!projects.length&&<p className="quiet-note">Add a repository you want to keep on your profile.</p>}
  {projects.length>0&&<ul ref={list} className="profile-project-list">{projects.map((project,index)=>{
   const repository=githubRepository(project.url);
   if(!repository)return null;
   return <li key={project.url.toLowerCase()}>
    <div><a href={repository.url} target="_blank" rel="noreferrer">{project.title}<ArrowUpRight size={14}/></a>
     <p className="quiet-note">{repository.owner}/{repository.repository}</p>
     {project.description&&<p className="profile-project-description">{project.description}</p>}
    </div>
    <div className="profile-project-actions">
     <button className="text-button" aria-label={'Edit '+project.title} disabled={busy} onClick={event=>open(event.currentTarget,'edit',index)}>Edit</button>
     <button className="text-button" aria-label={'Remove '+project.title} disabled={busy} onClick={event=>open(event.currentTarget,'remove',index)}>Remove</button>
    </div>
   </li>;
  })}</ul>}
  {projects.length===githubProjectLimit&&<p className="quiet-note">You have six projects. Remove one to add another.</p>}
  {editor&&<Dialog title={editor.action==='remove'?'Remove GitHub project?':editor.action==='edit'?'Edit GitHub project':'Add GitHub project'}
   onClose={cancel} beforeClose={()=>!busy}>
   <form className="tracker-add-form" noValidate onSubmit={event=>{event.preventDefault();void save();}}>
    {editor.action==='remove'?<p>Remove <strong>{editor.project.title}</strong> from your profile?</p>:<>
     <div className="github-project-field"><label htmlFor="github-project-title">Project title<input {...field('title')} autoFocus required/></label>{fieldError('title')}</div>
     <div className="github-project-field"><label htmlFor="github-project-url">Repository link<input {...field('url')} type="url" required placeholder="https://github.com/owner/repository"/></label>{fieldError('url')}</div>
     <div className="github-project-field"><label htmlFor="github-project-description">Description <span>Optional</span><textarea {...field('description')} rows={3}/></label>{fieldError('description')}</div>
    </>}
    {changed?<div>
     <p ref={formError} tabIndex={-1} role="alert" className="command-error">Your projects changed on another device. Review the current list before saving.</p>
     <details open><summary>Current GitHub projects</summary>
      {projects.length?<ul>{projects.map(saved=><li key={saved.url}><strong>{saved.title}</strong> · {saved.url}{saved.description&&<p>{saved.description}</p>}</li>)}</ul>:<p>No projects are saved.</p>}
     </details>
     {editor.action==='add'&&projects.length<githubProjectLimit||currentProject?
      <button type="button" className="button secondary" onClick={()=>{
       setEditor({...editor,baseline:projects,index:editor.action==='add'?projects.length:currentIndex,
        project:editor.action==='remove'&&currentProject?currentProject:editor.project});
       setError('');
      }}>Use current list</button>:editor.action==='edit'&&projects.length<githubProjectLimit?
      <button type="button" className="button secondary" onClick={()=>{
       setEditor({...editor,action:'add',baseline:projects,index:projects.length});setError('');
      }}>Keep draft as a new project</button>:null}
    </div>:error&&<p ref={formError} tabIndex={-1} role="alert" className="command-error">{error}</p>}
    <div className="dialog-actions">
     <button type="button" autoFocus={editor.action==='remove'} className="button secondary" disabled={busy} onClick={cancel}>Cancel</button>
     <button type="submit" className="button primary" disabled={busy||Boolean(changed)}>{busy?'Saving…':editor.action==='remove'?'Remove project':'Save project'}</button>
    </div>
   </form>
  </Dialog>}
 </section>;
}
