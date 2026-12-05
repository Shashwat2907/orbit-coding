import seed from './legacy-seed';
import type {Workspace} from '../domain/types';
import type {SheetMapping} from './sheet-context-types';
const mapping:SheetMapping={version:1,
  webSpreadsheetId:'1RG1HQdeAkdRkE7aPb8wGBqV1Qa5GiktTVTa6jEoKZBQ',dsaSpreadsheetId:'1cbpqbXYBMun5cy5YOaxBiBtELgvZtSnYzHgl8RJTHDc',
  taskOrigins:Object.fromEntries(seed.tasks.map(task=>[task.id,{date:task.date,dateDerived:task.dateDerived}])),
  problemOrigins:Object.fromEntries(seed.problems.map(problem=>[problem.id,{difficulty:problem.difficulty,pattern:problem.pattern,revision:problem.revision,assistance:problem.assistance}])),
  checkRows:Object.fromEntries(seed.checks.map((check,index)=>[check.id,index+7])),
};
// The unused argument deliberately matches the native per-workspace contract.
export function sheetContext(state:Workspace):SheetMapping {void state;return mapping;}
