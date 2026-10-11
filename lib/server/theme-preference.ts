type Theme = 'system' | 'light' | 'dark';
type ThemeState = {revision:number;settings:{theme:Theme}};

// Appearance is a single preference, not an edit to a snapshot of learning data.
export async function saveThemePreference<T extends ThemeState>(theme:Theme, store:{
  load:()=>Promise<T>;
  save:(state:T,revision:number)=>Promise<T>;
  isConflict:(error:unknown)=>boolean;
}):Promise<T>{
  for(let attempt=0;attempt<3;attempt++){
    const current=await store.load();
    current.settings.theme=theme;
    try{return await store.save(current,current.revision);}
    catch(error){if(!store.isConflict(error)||attempt===2)throw error;}
  }
  throw new Error('Appearance could not be saved.');
}

export function isThemeOnlyUpdate(settings:object,setupAcknowledged?:boolean):boolean{
  return Object.keys(settings).length===1&&'theme' in settings&&setupAcknowledged===undefined;
}
