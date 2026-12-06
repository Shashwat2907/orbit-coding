import {attachmentMaxBytes,attachmentTextMaxBytes,attachmentNameMax,binaryAttachmentType,utf8AttachmentText,type AttachmentInfo,type AttachmentInput} from '../domain/chat-attachment.ts';

export type LocalAttachment=AttachmentInfo&{blob:Blob};
const inputMax=12*1024*1024;
const imageMaxEdge=2048;
const cacheMax=50*1024*1024;

async function prepareImage(file:File,type:string){
 const image=await createImageBitmap(file).catch(()=>{throw new Error('This screenshot couldn’t be read. Try a PNG or JPEG.');});
 try{
  const ratio=Math.min(1,imageMaxEdge/Math.max(image.width,image.height));
  if(ratio===1&&file.size<=attachmentMaxBytes)return file.slice(0,file.size,type);
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.width*ratio));
  canvas.height=Math.max(1,Math.round(image.height*ratio));
  const context=canvas.getContext('2d',{alpha:false});
  if(!context)throw new Error('This browser couldn’t prepare the screenshot.');
  context.fillStyle='#fff';
  context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(image,0,0,canvas.width,canvas.height);
  for(const quality of [.9,.75,.55]){
   const scaled=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
   if(scaled&&scaled.size<=attachmentMaxBytes)return scaled;
  }
  throw new Error('This screenshot is still too large. Crop it and try again.');
 }finally{image.close();}
}

export async function prepareAttachment(file:File):Promise<LocalAttachment>{
 if(!file.size||file.size>inputMax)throw new Error('Choose a non-empty file up to 12 MiB.');
 const binary=binaryAttachmentType(new Uint8Array(await file.slice(0,12).arrayBuffer()));
 let blob:Blob;
 if(binary?.startsWith('image/'))blob=await prepareImage(file,binary);
 else if(binary==='application/pdf'){
  if(file.size>attachmentMaxBytes)throw new Error('PDFs can be up to 1 MiB.');
  blob=file.slice(0,file.size,binary);
 }else{
  if(file.type.startsWith('image/')||file.type==='application/pdf')throw new Error('Choose a PNG, JPEG, WebP, PDF, or UTF-8 text or code file.');
  if(file.size>attachmentTextMaxBytes)throw new Error('Text and code files can be up to 48 KiB.');
  utf8AttachmentText(new Uint8Array(await file.arrayBuffer()));
  blob=file.slice(0,file.size,'text/plain');
 }
 const originalName=file.name.replace(/[\\/\x00-\x1f\x7f]/g,'_').slice(0,attachmentNameMax)||'Attachment';
 const name=binary?.startsWith('image/')&&binary!==blob.type?originalName.replace(/\.[^.]+$/,'').slice(0,attachmentNameMax-4)+'.jpg':originalName;
 return {id:crypto.randomUUID(),name,type:blob.type as AttachmentInfo['type'],size:blob.size,blob};
}

export async function attachmentInput(file:LocalAttachment):Promise<AttachmentInput>{
 const bytes=new Uint8Array(await file.blob.arrayBuffer());
 let raw='';
 for(let offset=0;offset<bytes.length;offset+=8192)raw+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
 return {id:file.id,name:file.name,type:file.type,size:file.size,data:btoa(raw)};
}

type CacheRow={key:string;blob:Blob;size:number;savedAt:number};
function openCache(){
 return new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open('orbit-chat-files',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('files',{keyPath:'key'}).createIndex('ageAndSize',['savedAt','size']);
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(new Error('Attachment storage is busy.'));
 });
}

async function transact<T>(mode:IDBTransactionMode,run:(store:IDBObjectStore,done:(value:T)=>void)=>void){
 const db=await openCache();
 try{
  return await new Promise<T>((resolve,reject)=>{
   const tx=db.transaction('files',mode);
   let result:T;
   tx.oncomplete=()=>resolve(result);
   tx.onabort=()=>reject(tx.error||new Error('Attachment storage was interrupted.'));
   tx.onerror=()=>reject(tx.error||new Error('Couldn’t access attachment storage.'));
   run(tx.objectStore('files'),value=>{result=value;});
  });
 }finally{db.close();}
}

export function rememberAttachment(owner:string,file:LocalAttachment){
 const key=owner+':'+file.id;
 return transact<void>('readwrite',(store,done)=>{
  const cursor=store.index('ageAndSize').openKeyCursor();
  const oldest:{key:string;size:number}[]=[];
  let total=file.size;
  cursor.onsuccess=()=>{
   const current=cursor.result;
   if(current){
    const id=String(current.primaryKey),size=Number((current.key as [number,number])[1]);
    if(id!==key){oldest.push({key:id,size});total+=size;}
    current.continue();
    return;
   }
   for(const row of oldest){
    if(total<=cacheMax)break;
    store.delete(row.key);
    total-=row.size;
   }
   store.put({key,blob:file.blob,size:file.size,savedAt:Date.now()} satisfies CacheRow);
   done();
  };
 });
}

export function readAttachment(owner:string,id:string){
 return transact<Blob|undefined>('readonly',(store,done)=>{
  const request=store.get(owner+':'+id);
  request.onsuccess=()=>done((request.result as CacheRow|undefined)?.blob);
 });
}

export function removeAttachment(owner:string,id:string){
 return transact<void>('readwrite',(store,done)=>{store.delete(owner+':'+id);done();});
}
