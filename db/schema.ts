import {sql} from 'drizzle-orm';
import {sqliteTable,text,integer,primaryKey,index,uniqueIndex} from 'drizzle-orm/sqlite-core';
export const workspaces=sqliteTable('workspaces',{owner:text('owner').primaryKey(),revision:integer('revision').notNull().default(1),data:text('data').notNull(),updatedAt:text('updated_at').notNull(),storageVersion:integer('storage_version').notNull().default(1),writeToken:text('write_token')});
function recordTable(name:string){return sqliteTable(name,{owner:text('owner').notNull().references(()=>workspaces.owner),id:text('id').notNull(),version:integer('version').notNull().default(1),position:integer('position').notNull(),data:text('data').notNull(),updatedAt:text('updated_at').notNull()},t=>[primaryKey({columns:[t.owner,t.id]}),index(name+'_owner_position').on(t.owner,t.position)]);}
export const tasks=recordTable('tasks');
export const problems=recordTable('problems');
export const learningChecks=recordTable('learning_checks');
export const coachingMessages=recordTable('coaching_messages');
export const insights=recordTable('insights');
export const scheduleProposals=recordTable('schedule_proposals');
export const syncJobs=recordTable('sync_jobs');
export const connections=recordTable('connections');
export const studyBlocks=recordTable('study_blocks');
export const auditEvents=recordTable('audit_events');
export const searchDocuments=recordTable('search_documents');
export const deviceSubscriptions=recordTable('device_subscriptions');
export const attempts=sqliteTable('attempts',{owner:text('owner').notNull().references(()=>workspaces.owner),id:text('id').notNull(),version:integer('version').notNull().default(1),position:integer('position').notNull(),data:text('data').notNull(),updatedAt:text('updated_at').notNull(),provider:text('provider').generatedAlwaysAs(sql`json_extract(data, '$.provider')`),providerId:text('provider_id').generatedAlwaysAs(sql`json_extract(data, '$.providerId')`),timestamp:text('timestamp').generatedAlwaysAs(sql`json_extract(data, '$.timestamp')`),problemUrl:text('problem_url').generatedAlwaysAs(sql`json_extract(data, '$.problemUrl')`)},t=>[primaryKey({columns:[t.owner,t.id]}),index('attempts_owner_position').on(t.owner,t.position),uniqueIndex('attempts_provider_identity').on(t.owner,t.provider,t.providerId),index('attempts_timeline').on(t.owner,t.timestamp,t.id),index('attempts_problem_timeline').on(t.owner,t.problemUrl,t.timestamp)]);
export const sessions=sqliteTable('sessions',{owner:text('owner').notNull().references(()=>workspaces.owner),id:text('id').notNull(),version:integer('version').notNull().default(1),position:integer('position').notNull(),data:text('data').notNull(),updatedAt:text('updated_at').notNull(),endedAt:text('ended_at').generatedAlwaysAs(sql`json_extract(data, '$.endedAt')`)},t=>[primaryKey({columns:[t.owner,t.id]}),index('sessions_owner_position').on(t.owner,t.position),uniqueIndex('sessions_one_active').on(t.owner).where(sql`ended_at IS NULL`)]);

export const syncLeases=sqliteTable('sync_leases',{owner:text('owner').primaryKey().references(()=>workspaces.owner),token:text('token').notNull(),expiresAt:text('expires_at').notNull()});

export const developmentChanges=recordTable('development_changes');

// Temporary D1 adapter for the evidence API; these records migrate into Postgres editor_events.
export const editorEvents=sqliteTable('editor_events',{owner:text('owner').notNull().references(()=>workspaces.owner),id:text('id').notNull(),deviceId:text('device_id').notNull(),episodeId:text('episode_id').notNull(),sequence:integer('sequence').notNull(),problemIdentity:text('problem_identity').notNull(),problemUrl:text('problem_url').notNull(),provider:text('provider').notNull(),occurredAt:text('occurred_at').notNull(),activeMs:integer('active_ms').notNull().default(0),engagedMs:integer('engaged_ms'),kind:text('kind').notNull(),objectKey:text('object_key').notNull(),contentHash:text('content_hash').notNull(),expiresAt:text('expires_at').notNull()},t=>[primaryKey({columns:[t.owner,t.id]}),uniqueIndex('editor_events_sequence').on(t.owner,t.deviceId,t.episodeId,t.sequence),index('editor_events_problem').on(t.owner,t.problemIdentity,t.occurredAt),index('editor_events_activity').on(t.owner,t.occurredAt),index('editor_events_expiry').on(t.owner,t.expiresAt)]);
export const editingActivity=sqliteTable('editing_activity',{owner:text('owner').notNull().references(()=>workspaces.owner),day:text('day').notNull(),version:integer('version').notNull().default(1),seconds:integer('seconds').notNull().default(0),intervals:text('intervals').notNull().default('[]')},t=>[primaryKey({columns:[t.owner,t.day]})]);
