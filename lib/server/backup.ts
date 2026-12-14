import {conversationKeySchema,conversationReset,conversationResetSchema,contextSegmentSchema} from '@/lib/domain/conversation-context';
import {messageThreadKey} from '@/lib/domain/coaching-thread';
import { developmentLinksSchema, developmentOutcome } from '@/lib/domain/development';
import { learningUnitSchema, savedResourceSchema, resourceUrl, taskResourceKind } from '@/lib/domain/resource-learning';
import type { Workspace } from '../domain/types';
import { z } from 'zod';
import { reviewFeedbackSchema } from '@/lib/domain/review-feedback';
import {githubProjectsSchema} from '@/lib/domain/github-projects';
import { contestReviewsSchema } from '@/lib/domain/contest-review';
import { practiceReviewsSchema } from '@/lib/domain/practice-schedule';
import { revisionListsSchema } from '@/lib/domain/revision-lists';
import { readCode, snapshot } from './store';
import { stageEditingActivityRestore } from './editing-restore';
import { editingActivityRows, editingActivityVersions } from '@/lib/server/storage-services';
import { publicState } from './credentials';
import {captureReceiptKey} from './capture-receipt.ts';
import { MissingCodeError } from './code-unavailable.ts';
const record = z.object({ id: z.string().min(1).max(240) }).passthrough();
const text = z.string();
const nullable = z.number().nullable();
export const backupSchema = z.object({ format: z.literal('orbit-backup'), version: z.literal(1), exportedAt: text, workspace: z.object({ chatContextResets: z.record(conversationKeySchema,conversationResetSchema).optional(), githubProjects: githubProjectsSchema.default([]), onboarding: z.object({ version: z.literal(1), completedAt: z.string().datetime() }).optional(), reviewFeedback: reviewFeedbackSchema.default({}), revisionLists: revisionListsSchema.default([]), practiceReviews: practiceReviewsSchema.optional(), contestReviews: contestReviewsSchema.optional(), version: z.literal(1), revision: z.number(), importedAt: text, tasks: z.array(record.extend({ savedResource: savedResourceSchema.optional(), learningUnit: learningUnitSchema.optional(), track: z.enum(['dsa', 'web']), title: text, date: text, status: z.enum(['not_started', 'in_progress', 'solved', 'assisted', 'independent', 'done', 'blocked', 'deferred']), minutes: z.number().nonnegative(), logged: z.number().nonnegative(), topic: text, instructions: text, criteria: text, minimum: text, resource: text, resourceTitle: text, buffer: z.number(), notes: text, evidence: text, prerequisite: text, scope: text, type: text, sourceRow: z.number().int() })).max(2000), problems: z.array(record.extend({ title: text, url: text, difficulty: text, topic: text, pattern: text, assistance: text, notes: text, lastSolved: text, submissionUrl: text, timeReported: text, source: text, revision: text, sourceRow: z.number() })).max(5000), checks: z.array(record.extend({ date: text, title: text, minutes: z.number(), instructions: text, criteria: text, repair: text, grades: z.array(nullable).length(4), actual: nullable })).max(2000), development: z.array(record.extend({ learningLinks: developmentLinksSchema.optional() })).default([]), attempts: z.array(record.extend({ timestamp: z.string().datetime(), provider: z.enum(['leetcode', 'codeforces', 'manual']), providerId: text, problemUrl: z.string().url(), title: text, verdict: text, language: text, assistance: text })).max(100000), sessions: z.array(record.extend({ taskId: text, startedAt: text, resumedAt: text.nullable(), pausedAt: text.nullable(), endedAt: text.nullable(), seconds: z.number().nonnegative() })).max(20000), messages: z.array(record.extend({ contextSegmentId: contextSegmentSchema.optional(), contestCoachingMedia: z.enum(['saved-source', 'attachment', 'excerpt']).optional(), role: z.enum(['user', 'assistant']), text, timestamp: text, intent: text, evidenceIds: z.array(text) })).max(100000), settings: z.object({ startDate: text, absences: z.array(text), weekdayMinutes: z.number().min(0).max(480), weekendMinutes: z.number().min(0).max(720), weekdayMax: z.literal(480), weekendMax: z.literal(720), dsaRatio: z.number().min(.1).max(.9), collegeMinutes: z.number().min(0).max(180), homeworkMinutes: z.number().min(0).max(480), maintenanceMinutes: z.union([z.literal(0), z.number().min(30).max(60)]), theme: z.enum(['light', 'dark', 'system']), reminders: z.boolean(), startReminder: text, endReminder: text, reviewReminder: text, robotMotion: z.boolean(), aiConsent: z.boolean(), calendars: z.array(text) }).passthrough(), proposals: z.array(record).default([]), insights: z.array(record).default([]), setupAcknowledged: z.boolean() }).passthrough(), codes: z.record(z.string(), z.string().max(5000000)).default({}), sourceFiles: z.object({ included: z.number().int().nonnegative(), missing: z.array(z.object({ kind: z.enum(['attempt', 'message', 'development']), id: z.string().min(1).max(240) })).max(200000), replay: z.literal('not_included') }).optional(), editingActivity: z.array(z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), seconds: z.number().int().min(0).max(86400), intervals: z.array(z.tuple([z.number().finite(), z.number().finite()])).max(20000) })).max(10000).optional() });
type SourceFile = {
    kind: 'attempt' | 'message' | 'development';
    id: string;
    archiveId: string;
    key: string;
};
function sourceFiles(s: Workspace): SourceFile[] {
    const files: SourceFile[] = [];
    for (const m of s.messages)
        if (m.context?.codeKey)
            files.push({ kind: 'message', id: m.id, archiveId: 'coach-' + m.id, key: m.context.codeKey });
    for (const a of s.attempts)
        if (a.codeKey)
            files.push({ kind: 'attempt', id: a.id, archiveId: a.id, key: a.codeKey });
    for (const c of s.development || [])
        if (c.patchKey)
            files.push({ kind: 'development', id: c.id, archiveId: c.id, key: c.patchKey });
    return files;
}
export async function exportBackup(owner: string, s: Workspace) {
    const workspace = publicState(s, false);
    workspace.notifications = [];
    workspace.connections = workspace.connections.map(c => ({ ...c, data: c.id === 'icloud' ? undefined : c.data }));
    const codes: Record<string, string> = Object.create(null);
    const missing: {
        kind: SourceFile['kind'];
        id: string;
    }[] = [];
    // Read each immutable object once. Serial reads avoid a connection burst.
    const contents = new Map<string, string | null>();
    for (const file of sourceFiles(s)) {
        if (!contents.has(file.key))
            try {
                contents.set(file.key, await readCode(owner, file.key));
            }
            catch (error) {
                if (!(error instanceof MissingCodeError))
                    throw error;
                contents.set(file.key, null);
            }
        const code = contents.get(file.key)!;
        if (code === null)
            missing.push({ kind: file.kind, id: file.id });
        else
            codes[file.archiveId] = code;
    }
    const editingActivity = await editingActivityRows(owner);
    return { format: 'orbit-backup', version: 1, exportedAt: new Date().toISOString(), workspace, codes, editingActivity,
        sourceFiles: { included: Object.keys(codes).length, missing, replay: 'not_included' as const } };
}
export async function restoreBackup(owner: string, current: Workspace, input: unknown) {
    const b = backupSchema.parse(input);
    delete b.workspace[captureReceiptKey];
    const candidate = b.workspace as unknown as Workspace;
    delete candidate.practicePreviouslyAttempted;
    // A backup may have fewer resets than the live workspace. Keep the live
    // boundary wherever the restored transcript has the same saved key.
    const resets=new Map(Object.entries(candidate.chatContextResets??{}));
    for(const message of candidate.messages){
        const key=messageThreadKey(message),currentReset=conversationReset(current,key);
        if(currentReset)resets.set(key,currentReset);
    }
    if(resets.size)candidate.chatContextResets=Object.fromEntries(resets);
    delete candidate.activeCoachRequest;
    // Missing archive bytes may retain an identical reference already in this
    // owner's workspace. Never import a foreign reference or silently erase one.
    const existing = new Map(sourceFiles(current).map(file => [file.kind + ':' + file.id, file.key]));
    for (const file of sourceFiles(candidate))
        if (!Object.hasOwn(b.codes, file.archiveId) && existing.get(file.kind + ':' + file.id) !== file.key)
            throw new Error('This backup is missing source files that are not in this workspace. Recover those files before replacing your records.');
    if (b.editingActivity) {
        const dates = new Set<string>();
        for (const row of b.editingActivity) {
            const start = Date.parse(row.day + 'T00:00:00+05:30');
            if (!Number.isFinite(start) || new Date(start + 19800000).toISOString().slice(0, 10) !== row.day || dates.has(row.day))
                throw new Error('Invalid or duplicate editing day.');
            dates.add(row.day);
            let last = start;
            for (const [a, c] of row.intervals) {
                if (a < last || c <= a || c > start + 86400000)
                    throw new Error('Invalid editing activity intervals.');
                last = c;
            }
            if (row.intervals.length && Math.round(row.intervals.reduce((n, [a, c]) => n + c - a, 0) / 1000) !== row.seconds)
                throw new Error('Editing total does not match its intervals.');
        }
        const expected = await editingActivityVersions(owner);
        stageEditingActivityRestore(candidate, b.editingActivity, expected);
    }
    const ids = new Set<string>();
    for (const list of [candidate.development || [], candidate.tasks, candidate.problems, candidate.checks, candidate.attempts, candidate.sessions, candidate.messages])
        for (const item of list) {
            if (ids.has(item.id))
                throw new Error('Backup contains duplicate record identifiers.');
            ids.add(item.id);
        }
    for (const t of candidate.tasks) {
        if (t.minutes < 0 || t.logged < 0 || (t.savedResource ? (t.date !== '' || t.sourceRow !== 0 || t.scope !== 'Optional' || t.prerequisite !== '' || t.type !== 'Theory' || !resourceUrl.safeParse(t.resource).success || taskResourceKind(t) !== 'resource') : !/^\d{4}-\d{2}-\d{2}$/.test(t.date)))
            throw new Error('Backup contains invalid task data.');
        if (t.prerequisite && !candidate.tasks.some(x => x.id === t.prerequisite))
            throw new Error('Backup has an unresolved prerequisite.');
    }
    for (const c of candidate.development || [])
        for (const link of c.learningLinks || [])
            if (!c.taskIds?.includes(link.taskId) || !candidate.tasks.some(t => t.id === link.taskId && developmentOutcome(t)))
                throw new Error('Backup has an unresolved development outcome link.');
    if (candidate.sessions.filter(x => !x.endedAt).length > 1)
        throw new Error('Backup has multiple active timers.');
    candidate._credentials = current._credentials;
    candidate._extensionDevices = current._extensionDevices;
    candidate.notifications = current.notifications;
    candidate.revision = current.revision;
    candidate.jobs = [];
    candidate.sheetBaselines = current.sheetBaselines;
    candidate.connections = current.connections;
    candidate.proposals = (candidate.proposals || []).map(p => p.status === 'pending' ? { ...p, status: 'rejected', context: 'Restored proposal; generate a fresh version before approval.' } : p);
    for (const session of candidate.sessions)
        if (!session.endedAt) {
            session.resumedAt = null;
            session.pausedAt = new Date().toISOString();
        }
    candidate.audit = current.audit;
    candidate.searchIndex = [];
    candidate.insights = candidate.insights || [];
    candidate.aiUsage = current.aiUsage;
    for (const a of candidate.attempts) {
        if (Object.hasOwn(b.codes, a.id))
            a.codeKey = await snapshot(owner, a.id, b.codes[a.id]);
    }
    for (const m of candidate.messages)
        if (m.context) {
            if (Object.hasOwn(b.codes, 'coach-' + m.id))
                m.context.codeKey = await snapshot(owner, 'coach-' + m.id, b.codes['coach-' + m.id]);
        }
    for (const c of candidate.development || []) {
        if (Object.hasOwn(b.codes, c.id))
            c.patchKey = await snapshot(owner, 'development-' + c.sha, b.codes[c.id]);
    }
    return candidate;
}
