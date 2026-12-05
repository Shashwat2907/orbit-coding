export const speechModels:string[];
export function chooseSpeechModel(models:{name:string}[]):string;
export function speechCanStream(model:string):boolean;
export function speechRequest(model:string,text:string,options?:{stream?:boolean}):{url:string;body:unknown};
export function speechAudio(result:any):{data:string;mimeType:string};
