import {z} from 'zod';
import type {Workspace} from '../domain/types';
import type {SheetMapping} from './sheet-context-types';
const id=z.string().regex(/^[A-Za-z0-9_-]{20,100}$/),date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const schema=z.object({version:z.literal(1),webSpreadsheetId:id,dsaSpreadsheetId:id,
  taskOrigins:z.record(z.string(),z.object({date,dateDerived:z.boolean().optional()})),
  problemOrigins:z.record(z.string(),z.object({difficulty:z.string(),pattern:z.string(),revision:z.string(),assistance:z.string()})),
  checkRows:z.record(z.string(),z.number().int().min(1).max(1000000)),
});
export function parseSheetMapping(input:unknown):SheetMapping {
  const result=schema.safeParse(input);
  if(!result.success)throw new Error('Google Sheets mapping is not connected. Your progress stays saved in Orbit.');
  return result.data;
}
export function sheetContext(state:Workspace):SheetMapping {
  const connection=state.connections.find(c=>c.id==='sheets');
  const data=connection?.data as {mapping?:unknown}|undefined;
  return parseSheetMapping(data?.mapping);
}
