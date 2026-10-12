import {readFileSync,existsSync,statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,relative,dirname} from 'node:path';
import ts from 'typescript';
const root=process.cwd(),files=[...new Set(execFileSync('git',['ls-files','-co','--exclude-standard'],{encoding:'utf8'}).trim().split('\n'))];
const excluded=/^(?:outputs|data|drizzle|vendor|public\/orbit-extension|extension\/(?:assets|guide-assets|math|licenses)|\.openai|\.codex|\.agents|skills)\//;
const code=files.filter(p=>/\.(?:[cm]?tsx?|[cm]?jsx?|css|py|sh)$/.test(p)&&!excluded.test(p)&&existsSync(p));
const config=ts.readConfigFile('tsconfig.json',ts.sys.readFile),options=ts.parseJsonConfigFileContent(config.config,ts.sys,root).options;
const graph=new Map(),packages=new Map();
const pkgName=s=>s.startsWith('@')?s.split('/').slice(0,2).join('/'):s.split('/')[0];
for(const file of code){
 const text=readFileSync(file,'utf8'),edges=new Set(),imports=new Set();
 const add=s=>{
  if(!s)return;
  if(s.startsWith('.')||s.startsWith('@/')){
   const exact=resolve(dirname(resolve(file)),s),alias=s.startsWith('@/')?resolve(root,s.slice(2)):exact;
   const result=existsSync(alias)&&statSync(alias).isFile()?alias:ts.resolveModuleName(s,resolve(file),options,ts.sys).resolvedModule?.resolvedFileName;
   if(result&&!result.includes('/node_modules/'))edges.add(relative(root,result));
  }else if(!s.startsWith('node:')&&!s.startsWith('cloudflare:'))imports.add(pkgName(s));
 };
 if(/\.[cm]?[jt]sx?$/.test(file)){
  const source=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,file.endsWith('x')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
  const visit=node=>{
   if((ts.isImportDeclaration(node)||ts.isExportDeclaration(node))&&node.moduleSpecifier&&ts.isStringLiteral(node.moduleSpecifier))add(node.moduleSpecifier.text);
   if(ts.isCallExpression(node)&&(node.expression.kind===ts.SyntaxKind.ImportKeyword||node.expression.getText(source)==='require')&&ts.isStringLiteral(node.arguments[0]||{}))add(node.arguments[0].text);
   if(ts.isStringLiteral(node)&&/^(?:\.\.?\/|scripts\/|extension\/|shared\/|build\/|db\/|app\/)/.test(node.text)&&/\.(?:[cm]?tsx?|[cm]?jsx?|css|py|sh)$/.test(node.text)){
    const target=node.text.startsWith('.')?resolve(dirname(resolve(file)),node.text):resolve(root,node.text);
    if(existsSync(target))edges.add(relative(root,target));
   }
   ts.forEachChild(node,visit);
  };visit(source);
 }
 if(file.endsWith('.css'))for(const m of text.matchAll(/@import\s+["']([^"']+)["']/g))add(m[1]);
 graph.set(file,edges);packages.set(file,imports);
}
const appRoots=code.filter(p=>/^app\/.*(?:page|layout|route|error|loading|not-found|global-error)\.[jt]sx?$/.test(p));
const supportRoots=code.filter(p=>/^(?:tests|scripts|build|extension|db)\//.test(p)||!/\//.test(p)||p==='public/sw.js');
// Prepared provider UI/auth adapters are intentionally retained for the agreed
// Supabase/hosting work, even while the active runtime remains D1.
const preservedRoots=code.filter(p=>/^lib\/supabase\//.test(p)||/^examples\//.test(p)||/\.d\.[cm]?ts$/.test(p)||p==='lib/connectors.ts'||p==='components/connector-error.tsx');
const walk=roots=>{const reached=new Set(),queue=[...roots];while(queue.length){const p=queue.pop();if(reached.has(p))continue;reached.add(p);for(const next of graph.get(p)||[])queue.push(next);}return reached;};
const application=walk(appRoots),retained=walk([...appRoots,...supportRoots,...preservedRoots]);
const used=new Set([...retained].flatMap(p=>[...packages.get(p)||[]]));
const declared=JSON.parse(readFileSync('package.json','utf8')).dependencies;
const report={scanned:code.length,applicationRoots:appRoots.length,applicationReachable:code.filter(p=>application.has(p)).length,retainedReachable:code.filter(p=>retained.has(p)).length,unreachable:code.filter(p=>!retained.has(p)).sort(),potentiallyUnusedDependencies:Object.keys(declared).filter(p=>!used.has(p)).sort(),intentionallyPreserved:preservedRoots};
console.log(JSON.stringify(report,null,2));
