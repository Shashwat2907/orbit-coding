import {z} from 'zod';
import {parseSheetMapping} from './sheet-context-node.ts';
import {canonical,type MigrationSnapshot} from './migration-snapshot.ts';
import {ownedTransaction,type TransactionalSql} from './postgres-repository.ts';
import type {SheetMapping} from './sheet-context-types.ts';

const seedSchema=z.object({
  tasks:z.array(z.object({id:z.string().min(1),date:z.string(),dateDerived:z.boolean().optional(),sourceRow:z.number().int().positive()})),
  problems:z.array(z.object({id:z.string().min(1),difficulty:z.string(),pattern:z.string(),revision:z.string(),assistance:z.string(),sourceRow:z.number().int().positive()})),
  checks:z.array(z.object({id:z.string().min(1)})),
});
/** Explicit operator input only. Never import a personal seed into the native runtime. */
export function legacySheetMapping(snapshot:MigrationSnapshot,seedInput:unknown,ids:{webSpreadsheetId:string;dsaSpreadsheetId:string}) {
  const parsed=seedSchema.safeParse(seedInput);if(!parsed.success)throw new Error('Source sheet origins are invalid.');
  const seed=parsed.data;
  for(const [kind,values] of [['tasks',seed.tasks],['problems',seed.problems],['checks',seed.checks]] as const) {
    if(new Set(values.map(value=>value.id)).size!==values.length)throw new Error('Duplicate source sheet origins.');
    for(const value of values) {
      const record=snapshot.records.find(row=>row.kind===kind&&row.id===value.id);
      if(!record||('sourceRow' in value&&record.data.sourceRow!==value.sourceRow))throw new Error('Source sheet origins do not match the archived workspace.');
    }
  }
  return parseSheetMapping({version:1,...ids,
    taskOrigins:Object.fromEntries(seed.tasks.map(task=>[task.id,{date:task.date,...(task.dateDerived===undefined?{}:{dateDerived:task.dateDerived})}])),
    problemOrigins:Object.fromEntries(seed.problems.map(problem=>[problem.id,{difficulty:problem.difficulty,pattern:problem.pattern,revision:problem.revision,assistance:problem.assistance}])),
    checkRows:Object.fromEntries(seed.checks.map((check,index)=>[check.id,index+7])),
  });
}

/** Expected post-attachment source for an exact, read-only retry reconciliation. */
export function sourceWithSheetMapping(source:MigrationSnapshot,current:MigrationSnapshot,mapping:SheetMapping,archiveSha256:string) {
  const expected=structuredClone(source),sheet=expected.records.find(row=>row.kind==='connections'&&row.id==='sheets');
  const currentSheet=current.records.find(row=>row.kind==='connections'&&row.id==='sheets');
  if(!sheet||!currentSheet)throw new Error('Sheets connection missing from migration.');
  const data=(sheet.data.data||{}) as Record<string,unknown>;
  if(data.mapping!==undefined) {
    if(canonical(parseSheetMapping(data.mapping))!==canonical(mapping))throw new Error('Source already has a different Sheets mapping.');
    return expected;
  }
  expected.root.revision++;expected.root.metadata.revision=expected.root.revision;
  // Only these two timestamps are assigned by the actual attachment transaction.
  expected.root.updatedAt=current.root.updatedAt;sheet.updatedAt=currentSheet.updatedAt;sheet.version++;
  sheet.data={...sheet.data,data:{...data,mapping,mappingMigration:{archiveSha256}}};
  return expected;
}

/** Only attach after full archive reconciliation. No Google calls or sheet writes. */
export async function attachMigratedSheetMapping(input:{db:TransactionalSql;owner:string;expectedRevision:number;mapping:SheetMapping;archiveSha256:string}) {
  const mapping=parseSheetMapping(input.mapping);if(!/^[a-f0-9]{64}$/.test(input.archiveSha256))throw new Error('Archive identity required.');
  return ownedTransaction(input.db,input.owner,async tx=>{
    const root=(await tx.query<{revision:number}>('SELECT revision FROM orbit_runtime.workspaces WHERE owner=$1 FOR UPDATE',[input.owner])).rows[0];
    const row=(await tx.query<{data:Record<string,unknown>}>('SELECT data FROM orbit_runtime.records WHERE owner=$1 AND kind=\'connections\' AND id=\'sheets\' FOR UPDATE',[input.owner])).rows[0];
    if(!root||!row)throw new Error('Imported workspace or Sheets connection missing.');
    const data=row.data.data;
    if(data!==undefined&&(!data||typeof data!=='object'||Array.isArray(data)))throw new Error('Existing Sheets metadata is invalid.');
    const current=(data||{}) as Record<string,unknown>;
    if(current.mapping!==undefined) {
      if(canonical(parseSheetMapping(current.mapping))!==canonical(mapping))throw new Error('An existing Sheets mapping differs; no mapping was replaced.');
      return {attached:false,revision:root.revision};
    }
    if(root.revision!==input.expectedRevision)throw new Error('Workspace changed before Sheets mapping could be attached.');
    const next={...row.data,data:{...current,mapping,mappingMigration:{archiveSha256:input.archiveSha256}}};
    await tx.query('UPDATE orbit_runtime.records SET data=$2::jsonb,version=version+1,updated_at=now() WHERE owner=$1 AND kind=\'connections\' AND id=\'sheets\'',[input.owner,JSON.stringify(next)]);
    await tx.query("UPDATE orbit_runtime.workspaces SET revision=revision+1,metadata=jsonb_set(metadata,'{revision}',to_jsonb(revision+1)),updated_at=now() WHERE owner=$1",[input.owner]);
    return {attached:true,revision:root.revision+1};
  });
}
