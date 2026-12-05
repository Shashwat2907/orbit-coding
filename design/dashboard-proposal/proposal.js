const main=document.querySelector('main');
const toast=document.querySelector('.toast');
let toastTimer;
function notify(text){toast.textContent=text;toast.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('visible'),3500);}
function replay(){main.classList.remove('animate-entrance');requestAnimationFrame(()=>requestAnimationFrame(()=>main.classList.add('animate-entrance')));}
document.fonts.ready.then(replay);
window.addEventListener('message',event=>{if(event.origin===location.origin&&event.data?.type==='replay-design-entrance')replay();});
document.querySelector('#replay-entrance').addEventListener('click',replay);
const dialog=document.querySelector('#inspector');
const dialogTitle=document.querySelector('#dialog-title');
const dialogBody=document.querySelector('#dialog-body');
function openDialog(title, content) {
  dialogTitle.textContent = title;
  const template = document.createElement('template');
  // The preview renders only the fixed markup declared below.
  template.innerHTML = content;
  dialogBody.replaceChildren(template.content);
  dialog.showModal();
}
document.querySelector('#close-dialog').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{if(event.target===dialog){const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();}});
const notice='<p class="notice">Design preview · sample records. Nothing is saved to your real workspace.</p>';
const taskBody='<p>Delayed re-solve from a blank editor. No algorithmic help.</p><h3>Before you finish</h3><ul><li>Write the sliding-window invariant.</li><li>Trace the first and last windows.</li><li>Explain why each number enters and leaves once.</li></ul><label for="task-note">Your saved note</label><textarea id="task-note">Trace the first and last windows.</textarea><div class="dialog-actions"><a class="primary-button" href="https://leetcode.com/problems/maximum-average-subarray-i/" target="_blank" rel="noreferrer">Open problem <svg><use href="#i-external"/></svg></a></div>'+notice;
document.querySelectorAll('[data-preview]').forEach(button=>button.addEventListener('click',()=>notify(button.dataset.preview+' stays available in Orbit. This proposal previews the Dashboard only.')));
document.querySelectorAll('[data-action]').forEach(button=>button.addEventListener('click',()=>{
  switch(button.dataset.action){
    case 'task':openDialog('Maximum Average Subarray I',taskBody);break;
    case 'finish':openDialog('Finish your session','<p>Orbit’s existing completion and learning check flow would open here, keeping acceptance, assistance and mastery separate.</p>'+notice);break;
    case 'orby':openDialog('Think with Orby','<p>Maximum Average Subarray I</p><label for="orby-question">What would you like to work through?</label><textarea id="orby-question" placeholder="Ask about your current approach…"></textarea><p class="notice">The real app attaches this task’s context. AI requests are disabled in this design preview.</p>');break;
    case 'search':openDialog('Search your workspace','<label for="workspace-search">Search or ask Orby</label><input id="workspace-search" placeholder="Problem, task or conversation…"><p class="notice">This design preview does not query your saved records.</p>');document.querySelector('#workspace-search').focus();break;
    case 'availability':openDialog('Your availability','<p>Your existing study windows, college schedule and connected calendar continue to define your available time.</p><h3>Sample evening window</h3><p>21:00–22:30 · 90 minutes</p>'+notice);break;
    case 'today':document.querySelector('[data-day="9"]').click();break;
  }
}));
let running=false,seconds=120,timer;
const resume=document.querySelector('#resume');
resume.addEventListener('click',()=>{running=!running;resume.querySelector('span').textContent=running?'Pause':'Resume';resume.querySelector('use').setAttribute('href',running?'#i-pause':'#i-play');const label=running?'In focus':'Session paused';document.querySelector('#session-label').textContent=label;document.querySelector('#agenda-session-label').textContent=label;clearInterval(timer);if(running)timer=setInterval(()=>{seconds++;document.querySelector('#clock-value').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');},1000);});
let selectedFilter='all',selectedDay='9';
function filterAgenda() {
  const isSampleDay = selectedDay === '9';
  document.querySelector('.agenda-entries').hidden = !isSampleDay;
  document.querySelector('.other-day').hidden = isSampleDay;
  document.querySelector('.unallocated').hidden = !isSampleDay || selectedFilter === 'dev';
  document.querySelectorAll('.agenda-row').forEach(row => {
    row.hidden = selectedFilter !== 'all' && row.dataset.track !== selectedFilter;
  });
  const minutes = isSampleDay ? (selectedFilter === 'all' ? 70 : 35) : 0;
  document.querySelector('#agenda-total').textContent = minutes + ' min planned';
}
document.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>{selectedFilter=button.dataset.filter;document.querySelectorAll('[data-filter]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));filterAgenda();}));
document.querySelectorAll('[data-day]').forEach(button=>button.addEventListener('click',()=>{selectedDay=button.dataset.day;document.querySelectorAll('[data-day]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));filterAgenda();}));
document.querySelectorAll('.week-arrow').forEach(button=>button.addEventListener('click',()=>notify('The real date picker remains. This proposal uses the sample week of 9 November.')));
document.addEventListener('keydown',event=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();if(!dialog.open)document.querySelector('[data-action="search"]').click();}});
if(new URLSearchParams(location.search).has('capture'))document.body.classList.add('review-capture');
