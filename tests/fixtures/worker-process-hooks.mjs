export async function resolve(specifier,context,next) {
  if(specifier==='pg'||specifier==='@supabase/supabase-js')return {url:new URL('./worker-process-transport.mjs',import.meta.url).href,shortCircuit:true};
  return next(specifier,context);
}
