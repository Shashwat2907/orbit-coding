import {readFile,writeFile} from 'node:fs/promises';
import {selfHostedBootstrapSql} from '../lib/server/self-hosted-bootstrap.ts';
try {
 const [output,...extra]=process.argv.slice(2);
 if(!output||extra.length)throw new Error('A new private SQL output path is required.');
 const auth=await readFile(new URL('../lib/server/self-hosted-auth.sql',import.meta.url),'utf8');
 const workspace=await readFile(new URL('../lib/server/postgres-workspace.sql',import.meta.url),'utf8');
  const objects=await readFile(new URL('../lib/server/postgres-private-objects.sql',import.meta.url),'utf8');
  await writeFile(output,selfHostedBootstrapSql(auth,workspace,objects),{flag:'wx',mode:0o600});
 console.log('Prepared standalone schema. No database connection or migration was performed.');
}catch{console.error('Schema preparation failed. Use a new output file and review the schema templates. No database was changed.');process.exitCode=1;}
