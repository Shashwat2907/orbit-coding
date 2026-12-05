import type {Task,Problem} from '../domain/types';
export type SheetMapping = {
  version:1; webSpreadsheetId:string; dsaSpreadsheetId:string;
  taskOrigins:Record<string,Pick<Task,'date'|'dateDerived'>>;
  problemOrigins:Record<string,Pick<Problem,'difficulty'|'pattern'|'revision'|'assistance'>>;
  checkRows:Record<string,number>;
};
