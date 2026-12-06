import {z} from 'zod';
import {attachmentMaxBytes,attachmentNameMax,attachmentTypes,binaryAttachmentType,encodedAttachmentMax,utf8AttachmentText,type AttachmentInput} from '../domain/chat-attachment.ts';

export const attachmentSchema=z.object({
 id:z.string().uuid(),name:z.string().min(1).max(attachmentNameMax).regex(/^[^\\/\x00-\x1f\x7f]+$/),
 type:z.enum(attachmentTypes),size:z.number().int().positive().max(attachmentMaxBytes),
 data:z.string().min(4).max(encodedAttachmentMax).regex(/^[A-Za-z0-9+/]+={0,2}$/),
}).strict();

export function attachmentContent(attachment:AttachmentInput){
 const bytes=Uint8Array.from(atob(attachment.data),c=>c.charCodeAt(0));
 if(bytes.length!==attachment.size)throw new Error('The attachment size doesn’t match. Select the file again.');
 if(attachment.type==='text/plain')return {text:utf8AttachmentText(bytes)};
 if(binaryAttachmentType(bytes)!==attachment.type)throw new Error('This file doesn’t match its attachment type.');
 return {inlineData:{mimeType:attachment.type,data:attachment.data}};
}
