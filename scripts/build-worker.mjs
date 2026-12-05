import {build} from 'esbuild';
import path from 'node:path';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
const root=process.cwd(),boundaries=new Set(['runtime','identity','initial-workspace','storage-services','learning-reads','editor-evidence','provider-defaults','sheet-context']);
const result=await build({entryPoints:{main:'worker/main.ts','auth-mail':'worker/auth-mail.ts'},outdir:'.worker',outExtension:{'.js':'.mjs'},platform:'node',format:'esm',target:'node22',bundle:true,write:false,packages:'external',metafile:true,sourcemap:false,plugins:[{
  name:'independent-runtime',setup(api){api.onResolve({filter:/^(?:@\/|\.)/},args=>{
    let resolved=args.path.startsWith('@/')?path.join(root,args.path.slice(2)):path.resolve(args.resolveDir,args.path);
    const name=path.basename(resolved).replace(/\.ts$/,'');
    if(path.dirname(resolved)===path.join(root,'lib/server')&&boundaries.has(name))resolved=path.join(root,'lib/server',name+'-node.ts');
    for(const candidate of [resolved,resolved+'.ts',resolved+'.js',resolved+'.mjs',resolved+'.json'])if(existsSync(candidate))return {path:candidate};
    return null;
  });},
}]});
const inputs=Object.keys(result.metafile.inputs),imports=Object.values(result.metafile.outputs).flatMap(value=>value.imports.map(item=>item.path));
if(inputs.some(file=>/data\/seed\.json|legacy-seed|lib\/server\/(runtime|identity|initial-workspace|storage-services|learning-reads|editor-evidence|provider-defaults|sheet-context)\.ts$/.test(file))||imports.some(name=>/^(?:next(?:\/|$)|cloudflare:|vinext)/.test(name)))throw new Error('Worker build contains a framework or legacy dependency.');
mkdirSync('.worker',{recursive:true});for(const file of result.outputFiles)writeFileSync(file.path,file.contents);writeFileSync('.worker/build.json',JSON.stringify({inputs,externalImports:imports},null,2)+'\n');
console.log('Independent Node worker built; no browser, Sites identity or personal seed dependency.');
