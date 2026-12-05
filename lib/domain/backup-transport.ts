// The archive stays ordinary JSON on disk. Gzip is only used while transferring
// it, so existing backups remain readable without a provider-specific format.
export const BACKUP_GZIP_TYPE='application/vnd.orbit.backup+gzip';
export const BACKUP_JSON_LIMIT=20_000_000;
export const BACKUP_TRANSFER_LIMIT=4_000_000;

export class BackupTransportError extends Error {
 status:number;
 constructor(status:number,message:string){super(message);this.status=status;}
}

async function boundedBytes(stream:ReadableStream<Uint8Array>|null,limit:number){
 if(!stream)throw new BackupTransportError(400,'The backup request is empty.');
 const reader=stream.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   size+=value.byteLength;
   if(size>limit){await reader.cancel().catch(()=>{});throw new BackupTransportError(413,'This backup exceeds the transfer limit. Use a smaller archive or the local recovery tool.');}
   chunks.push(value);
  }
 }finally{reader.releaseLock();}
 const result=new Uint8Array(size);let offset=0;
 for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.byteLength;}
 return result;
}

export async function compressBackup(value:unknown){
 const text=JSON.stringify(value),bytes=new TextEncoder().encode(text);
 if(bytes.byteLength>BACKUP_JSON_LIMIT)throw new BackupTransportError(413,'The backup upload limit is 20 MB of JSON.');
 const compressed=await boundedBytes(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip')),BACKUP_TRANSFER_LIMIT);
 return new Blob([compressed],{type:BACKUP_GZIP_TYPE});
}

export async function readBackupTransfer(message:Request|Response):Promise<unknown>{
 const compressed=message.headers.get('content-type')?.split(';')[0].trim()===BACKUP_GZIP_TYPE;
 let bytes:Uint8Array;
 if(compressed){
  const packed=await boundedBytes(message.body,BACKUP_TRANSFER_LIMIT);
  try{bytes=await boundedBytes(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip')),BACKUP_JSON_LIMIT);}
  catch(error){if(error instanceof BackupTransportError)throw error;throw new BackupTransportError(400,'This compressed backup is damaged or incomplete.');}
 }else bytes=await boundedBytes(message.body,BACKUP_JSON_LIMIT);
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
 catch{throw new BackupTransportError(400,'This backup is not valid UTF-8 JSON.');}
}
