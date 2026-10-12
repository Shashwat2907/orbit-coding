// Establish the initial surface in a painted frame before starting the native
// transition. Avoid a synchronous layout read during showModal/focus handling.
export function openDialogSurface(dialog:HTMLDialogElement,instant:boolean){
 let preparation=0,entrance=0,disposed=false;
 if(!instant)dialog.classList.add('is-entering');
 dialog.showModal();
 if(!instant)preparation=requestAnimationFrame(()=>{
  preparation=0;
  entrance=requestAnimationFrame(()=>{
   entrance=0;
   if(!disposed&&dialog.open)dialog.classList.remove('is-entering');
  });
 });
 return()=>{disposed=true;cancelAnimationFrame(preparation);cancelAnimationFrame(entrance);dialog.classList.remove('is-entering');};
}
