'use client';
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {useScroll} from 'motion/react';
import {ArrowUpRight,Bookmark,Check,Code2,FileText,History,Pencil,Sparkles} from 'lucide-react';
import {diffLines} from '@/lib/domain/diff';
import LearningResponse from '../LearningResponse';
import PlatformIcon from '../PlatformIcon';
import OrbitSpace from './OrbitSpace';
type ParticleShape='capture'|'compare'|'editorial'|'revision';

export default function LandingExperience(){
 const ref=useRef<HTMLDivElement>(null);
 const {scrollYProgress}=useScroll({target:ref,offset:['start start','end start']});
 return <div className="hero-space" ref={ref}><div className="arrival-light" aria-hidden="true"/><div className="hero-arrival"><OrbitSpace progress={scrollYProgress} eager cinematic/></div></div>;
}

const before=`int write = 0;
for (int read = 1; read < n; ++read) {
  if (nums[read] != nums[write])
    nums[write] = nums[read];
}
return write + 1;`;
const after=before.replace('nums[write] = nums[read];','nums[++write] = nums[read];');
const initialEditorial=`### Intuition
Keep the unique values at the front. The read pointer explores the array; the write pointer marks the last unique value.

### Your submitted approach · C++
When a new value appears, advance write before copying it. The prefix through write stays unique.

\`\`\`cpp
${after}
\`\`\`

**Time:** O(n) · **Extra space:** O(1)

### Dry run
For [1, 1, 2], skip the repeated 1. On 2, advance write to 1 and copy 2. Return 2.`;

const chapters:Record<string,{step:string;title:string;emphasis:string;description:string;shape:ParticleShape;caption:string}>={
 'preview-attempts':{step:'01 / CAPTURE',title:'Keep the attempt.',emphasis:'Find your turning point.',description:'The wrong turn matters too. Orbit keeps the code behind your submissions so you can return to the moment your approach changed.',shape:'capture',caption:'Scattered work becomes a record.'},
 'preview-insights':{step:'02 / UNDERSTAND',title:'See what changed.',emphasis:'Understand why.',description:'Compare what you tried with what worked. Turn a code difference into a specific lesson and a next step you can test.',shape:'compare',caption:'Two attempts. One turning point.'},
 'preview-editorial':{step:'03 / MAKE IT YOURS',title:'Make the idea',emphasis:'your own.',description:'Keep the intuition beside your C++ code. Edit the generated explanation until it reflects how you understand the solution.',shape:'editorial',caption:'A correction becomes understanding.'},
 'preview-revision':{step:'04 / RETURN',title:'Come back.',emphasis:'Know it this time.',description:'Save this problem to a personal revision list. Return to the same code and explanation, then reconstruct the idea without help.',shape:'revision',caption:'Understanding becomes something you can return to.'},
};
const StoryContext=createContext<{active:string;select:(id:string)=>void}>({active:'preview-attempts',select:()=>{}});
function JournalLeaf({id,label,icon,children}:{id:string;label:string;icon:ReactNode;children:ReactNode}){
 const chapter=chapters[id],story=useContext(StoryContext);
 return <article id={id} hidden={story.active!==id} className="journal-leaf-anchor"><div className="story-chapter"><div className="story-copy"><p className="launch-eyebrow">{chapter.step}</p><h3>{chapter.title}<em>{chapter.emphasis}</em></h3><p>{chapter.description}</p></div></div><div className="journal-leaf" data-story-reveal><header className="journal-leaf-label">{icon}<h4>{label}</h4><span>LIVE SAMPLE / TRY THE CONTROLS</span></header>{children}</div></article>;
}

/** Public sample: real journal vocabulary, diff algorithm and editorial renderer. No workspace requests. */
export function LearningStory(){
 const runway=useRef<HTMLDivElement>(null),lastStep=useRef(-1);
 const [active,setActive]=useState('preview-attempts');
 useEffect(()=>{
  const media=matchMedia('(min-width: 1000px) and (min-height: 720px) and (prefers-reduced-motion: no-preference)');
  const scroll=()=>{const node=runway.current;if(!node||!media.matches)return;const r=node.getBoundingClientRect();if(r.top>0||r.bottom<innerHeight)return;const index=Math.min(3,Math.max(0,Math.floor((-r.top/Math.max(1,r.height-innerHeight))*4)));if(index!==lastStep.current){lastStep.current=index;setActive(Object.keys(chapters)[index]);}};
  window.addEventListener('scroll',scroll,{passive:true});return()=>window.removeEventListener('scroll',scroll);
 },[]);
 const select=(id:string)=>{setActive(id);};
 const chapter=chapters[active];
 const [bookmarked,setBookmarked]=useState(false);
 const [accepted,setAccepted]=useState(true),[compare,setCompare]=useState(true),[editing,setEditing]=useState(false),[draft,setDraft]=useState(initialEditorial),[saved,setSaved]=useState(initialEditorial);
 return <StoryContext.Provider value={{active,select}}><div ref={runway} className="journal-runway"><div className="journal-unfold feature-theatre" data-reveal="product">
  <header className="journal-preview-heading"><div><span className="journal-sample-label">INTERACTIVE PREVIEW · SAMPLE DATA</span><h3>Remove Duplicates from Sorted Array</h3><p><PlatformIcon provider="leetcode"/>LeetCode <span>Array · Two Pointers</span></p></div><a href="https://leetcode.com/problems/remove-duplicates-from-sorted-array/" target="_blank" rel="noreferrer">Open problem <ArrowUpRight size={15}/></a></header>

  <nav className="journal-preview-nav" aria-label="Explore journal preview">{Object.entries(chapters).map(([id,c],i)=><button type="button" key={id} aria-current={active===id?'step':undefined} aria-controls={id} onClick={()=>select(id)}><span>0{i+1}</span>{c.shape==='capture'?'Keep every attempt':c.shape==='compare'?'Find the correction':c.shape==='editorial'?'Make it yours':'Remember it'}</button>)}</nav>
  <div className="feature-trajectory" data-step={chapter.shape} aria-hidden="true"><div className="signal-step">{chapter.step}</div><div className="workflow-signal" key={active}>{chapter.shape==='capture'?<><span className="signal-muted">Wrong answer.</span><strong>Still worth keeping.</strong></>:chapter.shape==='compare'?<><code>nums[<span className="signal-insert">++</span>write] = nums[read];</code><span className="signal-caption">A SMALL CHANGE. A DIFFERENT OUTCOME.</span></>:chapter.shape==='editorial'?<><span className="signal-muted">From your code.</span><strong>Into your own words.</strong></>:<><span className="signal-muted">Solved once.</span><strong>Remembered for longer.</strong></>}</div><div className="signal-meter"><span style={{transform:`scaleX(${(Object.keys(chapters).indexOf(active)+1)/4})`}}/></div></div>
  <JournalLeaf id="preview-attempts" label="Attempts" icon={<History size={18}/>}><div className="journal-demo-attempts"><nav aria-label="Example submission timeline"><button aria-pressed={accepted} onClick={()=>setAccepted(true)}><span>2</span><div><strong>Accepted</strong><small>Second attempt · C++</small></div><Check size={14}/></button><button aria-pressed={!accepted} onClick={()=>setAccepted(false)}><span>1</span><div><strong>Wrong Answer</strong><small>First attempt · C++</small></div></button></nav><div className="journal-demo-code"><div className="journal-demo-toolbar"><span>cpp · leetcode</span>{accepted&&<button onClick={()=>setCompare(!compare)} aria-pressed={compare}>{compare?'Show full code':'Compare previous'}</button>}</div><p>{accepted?'The write pointer now advances before the new value is copied.':'The new value overwrites the current unique value.'}</p><pre tabIndex={0} aria-label={accepted&&compare?'Example code difference':'Example submitted code'}><code>{accepted&&compare?diffLines(before,after).map((line,i)=><span className={'demo-code-line '+line.type} key={i}><b aria-hidden="true">{line.type==='added'?'+':line.type==='removed'?'−':' '}</b>{line.text}{'\n'}</span>):accepted?after:before}</code></pre></div></div></JournalLeaf>
  <JournalLeaf id="preview-insights" label="Insights" icon={<Sparkles size={18}/>}><div className="journal-demo-insight"><span>Correctness · fix</span><h4>One change. One useful next step.</h4><p>Advance the write pointer only when you find a new value.</p><blockquote><code>nums[++write] = nums[read];</code></blockquote><div><ArrowUpRight size={18}/><p>Trace an all-equal array, then [1, 1, 2]. Explain why the prefix through write stays unique.</p></div><button type="button" className="inspect-change" onClick={()=>select('preview-attempts')}><Code2 size={15}/>Inspect the change</button><small>Illustrative analysis of the sample above. AI interpretations need verification.</small></div></JournalLeaf>
  <JournalLeaf id="preview-editorial" label="My editorial" icon={<FileText size={18}/>}><div className="journal-demo-editorial"><header><div><span>Your solution notebook · C++</span><p>Sample excerpt · try editing below</p></div><button onClick={()=>setEditing(!editing)} aria-pressed={editing}><Pencil size={14}/>{editing?'Preview':'Edit editorial'}</button></header>{editing?<label>Your editable editorial<textarea aria-label="Example editorial draft" value={draft} onChange={e=>setDraft(e.target.value)} rows={12}/></label>:<LearningResponse text={draft}/>}<footer><span role="status">{draft!==saved?'Unsaved sample edits':'Sample only · nothing saved to your account'}</span>{editing&&<button disabled={draft===saved} onClick={()=>{setSaved(draft);setEditing(false);}}>Save sample</button>}</footer></div></JournalLeaf>
  <JournalLeaf id="preview-revision" label="Revision lists" icon={<Bookmark size={18}/>}><div className="revision-sample"><div><span className="journal-sample-label">YOUR REVISION LIST</span><h3>Remove Duplicates from Sorted Array</h3><p>Two Pointers · C++</p></div><label><input type="checkbox" checked={bookmarked} onChange={event=>setBookmarked(event.target.checked)}/><Bookmark size={18}/><span>Save to a revision list<small>Interview revisit</small></span></label></div><p className="revision-sample-note" role="status">{bookmarked?'Saved in 1 revision list — sample only.':'Try saving this problem to your sample list.'} A bookmark does not schedule a task.</p></JournalLeaf>
  <p className="journal-note">Your attempts, your lesson, your words — kept together. Sample edits reset when you leave.</p>
 </div></div></StoryContext.Provider>;
}
