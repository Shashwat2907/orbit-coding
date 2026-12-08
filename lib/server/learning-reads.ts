// Legacy preview queries. Native Next replaces this module at build time.
import {environment} from './runtime';
import {D1LearningReads} from './learning-reads-d1.ts';
import type {ProfileProvider} from './learning-read-types.ts';
function reader() {const db=environment().DB;if(!db)throw new Error('Learning storage is unavailable.');return new D1LearningReads(db);}
export function readDashboardDay(owner:string,day:string) {return reader().dashboardDay(owner,day);}
export function readTracker(owner:string) {return reader().tracker(owner);}
export function readAttempt(owner:string,id:string) {return reader().attempt(owner,id);}
export function readJournalSource(owner:string,problemId:string,attemptId:string) {return reader().journalSource(owner,problemId,attemptId);}
export function readJournal(owner:string,id:string) {return reader().journal(owner,id);}
export function readProfile(owner:string,provider:ProfileProvider) {return reader().profile(owner,provider);}
// Independent worker receipts are not part of the frozen legacy runtime.
export async function readProcessing(owner:string):Promise<import('../domain/processing-status.ts').ProcessingRecords> {if(!owner)throw new Error('Private workspace required.');return {supported:false,checkedAt:new Date().toISOString(),worker:null,leaseExpiresAt:null,jobs:[]};}
