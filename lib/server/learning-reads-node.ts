import {postgresConnection} from './storage-services-node.ts';
import {PostgresLearningReads} from './postgres-learning-reads.ts';
import type {ProfileProvider} from './learning-read-types.ts';
function reader() {return new PostgresLearningReads(postgresConnection());}
export function readDashboardDay(owner:string,day:string) {return reader().dashboardDay(owner,day);}
export function readTracker(owner:string) {return reader().tracker(owner);}
export function readAttempt(owner:string,id:string) {return reader().attempt(owner,id);}
export function readJournalSource(owner:string,problemId:string,attemptId:string) {return reader().journalSource(owner,problemId,attemptId);}
export function readJournal(owner:string,id:string) {return reader().journal(owner,id);}
export function readProfile(owner:string,provider:ProfileProvider) {return reader().profile(owner,provider);}
export function readProcessing(owner:string) {return reader().processing(owner);}
