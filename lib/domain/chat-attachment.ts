export const attachmentTypes=['image/png','image/jpeg','image/webp','application/pdf','text/plain'] as const;
export type AttachmentType=typeof attachmentTypes[number];
export type AttachmentInfo={id:string;name:string;type:AttachmentType;size:number};
export type AttachmentInput=AttachmentInfo&{data:string};
export const attachmentMaxBytes=1024*1024;
export const attachmentTextMaxBytes=48*1024;
export const attachmentNameMax=160;
export const encodedAttachmentMax=4*Math.ceil(attachmentMaxBytes/3);

export function binaryAttachmentType(bytes:Uint8Array):Exclude<AttachmentType,'text/plain'>|undefined{
 const starts=(signature:number[])=>signature.every((byte,index)=>bytes[index]===byte);
 if(starts([137,80,78,71,13,10,26,10]))return 'image/png';
 if(starts([255,216,255]))return 'image/jpeg';
 if(starts([82,73,70,70])&&bytes[8]===87&&bytes[9]===69&&bytes[10]===66&&bytes[11]===80)return 'image/webp';
 if(starts([37,80,68,70,45]))return 'application/pdf';
}

export function utf8AttachmentText(bytes:Uint8Array){
 if(bytes.length>attachmentTextMaxBytes)throw new Error('Text and code files can be up to 48 KiB.');
 let text:string;
 try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
 catch{throw new Error('Choose a UTF-8 text or code file.');}
 if(!text.trim()||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text))throw new Error('Choose a non-empty text or code file.');
 return text;
}
