import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import postcss from 'postcss';
import ts from 'typescript';
const apply=process.argv.includes('--apply');
const paths=execFileSync('git',['ls-files','-co','--exclude-standard'],{encoding:'utf8'}).trim().split('\n').filter(p=>/^(app|components|lib|shared|extension)\//.test(p)&&/\.(?:[cm]?[jt]sx?)$/.test(p)&&!/(?:guide-assets|assets|math|licenses)\//.test(p)&&existsSync(p));
const words=new Set(['lucide','katex','katex-display','katex-html','katex-mathml']),prefixes=new Set();
for(const file of paths){
 const source=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const visit=node=>{if(ts.isStringLiteral(node)||ts.isNoSubstitutionTemplateLiteral(node)||ts.isTemplateHead(node)||ts.isTemplateMiddle(node)||ts.isTemplateTail(node)){
  for(const word of node.text.match(/[a-zA-Z_][\w-]*/g)||[]){words.add(word);if(word.endsWith('-'))prefixes.add(word);}
 }ts.forEachChild(node,visit);};visit(source);
}
const known=name=>words.has(name)||[...prefixes].some(prefix=>name.startsWith(prefix));
const report=[];
for(const file of ['app/globals.css','app/workspace.css','app/chats.css','app/motion.css']){
 const original=readFileSync(file,'utf8'),root=postcss.parse(original),removed=[];
 root.walkRules(rule=>{
  if(rule.parent.type==='atrule'&&rule.parent.name.endsWith('keyframes'))return;
  // Keep functional pseudo-classes/attribute selectors for manual review:
  // an unused class inside :not() or :is() does not make a rule unreachable.
  const dead=rule.selector.split(',').every(selector=>{
   if(/[([]/.test(selector))return false;
   return [...selector.matchAll(/\.([a-zA-Z_][\w-]*)/g)].some(m=>!known(m[1]));
  });
  if(dead){removed.push(rule.selector);if(apply)rule.remove();}
 });
 if(apply){root.walkAtRules(rule=>{if(['media','supports'].includes(rule.name)&&!rule.nodes?.length)rule.remove();});writeFileSync(file,root.toString());}
 report.push({file,bytesBefore:Buffer.byteLength(original),bytesAfter:Buffer.byteLength(root.toString()),removed});
}
console.log(JSON.stringify(report,null,2));
