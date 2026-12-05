import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

/** Execute the actual module with explicit framework/platform dependencies. */
export function moduleAt<T>(path:string,modules:Record<string,unknown>,globals:Record<string,unknown>={}):T {
  const context=vm.createContext({exports:{},require:(name:string)=>{
    if(!(name in modules))throw new Error('Unexpected dependency '+name);return modules[name];
  },Date,JSON,Error,performance,crypto,structuredClone,Response,URL,TextEncoder,TextDecoder,Intl,...globals});
  vm.runInContext(ts.transpileModule(readFileSync(path,'utf8'),{fileName:path,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,context);
  return context.exports as T;
}
