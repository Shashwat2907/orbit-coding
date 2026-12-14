type Cues={onPreparing?:()=>void;onStart?:()=>void;onBoundary?:()=>void;onLevel?:(level:number)=>void};
export function naturalVoice(options:{warmup?:(signal:AbortSignal)=>Promise<unknown>;request:(payload:{text:string},signal?:AbortSignal)=>Promise<any>;onNotice?:(message:string)=>void}):{speak:(text:string,signal:AbortSignal,cues?:Cues)=>Promise<void>;prepareSpeech:()=>void;cancelSpeech:()=>void;disposeSpeech:()=>void};
export function requestSpeech(payload:{text:string}|{prepare:true},signal?:AbortSignal,headers?:Record<string,string>):Promise<any>;
