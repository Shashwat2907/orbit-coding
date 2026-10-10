export const liteModels=['gemini-3.5-flash-lite','gemini-3.1-flash-lite','gemini-2.5-flash-lite'];
export function chooseGeminiModel(models:{name:string;supportedGenerationMethods?:string[]}[],requested?:string){
 const available=new Set(models.filter(m=>m.supportedGenerationMethods?.includes('generateContent')).map(m=>m.name.replace(/^models\//,'')));
 if(requested){if(!available.has(requested))throw new Error('The configured model is unavailable for this key. Choose an available text-generation model.');return requested;}
 const model=liteModels.find(m=>available.has(m));if(!model)throw new Error('No supported Flash-Lite model is available for this key. Your key is saved; model access needs attention.');return model;
}
