export const speechModels:string[];
export function chooseSpeechModel(models:{name:string}[]):string;
export function speechRequest(model:string,text:string):{url:string;body:unknown};
export function speechAudio(result:any):{data:string;mimeType:string};
