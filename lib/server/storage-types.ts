import type {DeviceClaims} from '../domain/device-token.ts';

export type DeviceGrantKey = Pick<DeviceClaims,'device'|'extensionId'|'expiresAt'>;
export type HistoryKind = 'attempts' | 'messages' | 'sessions' | 'development';
export type HistoryOptions = {limit: number; before?: {at: string; id: string}};
export type RuntimeValueKey = 'speech-model'|'last-sync'|'last-reminders'|'worker-status';
