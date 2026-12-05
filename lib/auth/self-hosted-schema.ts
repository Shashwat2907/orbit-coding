import {pgSchema, uuid, text, boolean, timestamp, integer, bigint, jsonb,index, uniqueIndex} from 'drizzle-orm/pg-core';

const authSchema = pgSchema('orbit_auth');
const dates = () => ({createdAt: timestamp('created_at', {withTimezone: true}).notNull(), updatedAt: timestamp('updated_at', {withTimezone: true}).notNull()});
export const user = authSchema.table('users', {
  id: uuid('id').defaultRandom().primaryKey(), name: text('name').notNull(), email: text('email').notNull(),
  emailVerified: boolean('email_verified').notNull().default(false), image: text('image'), ...dates(),
}, table => [uniqueIndex('auth_email_unique').on(table.email)]);
export const session = authSchema.table('sessions', {
  id: uuid('id').defaultRandom().primaryKey(), expiresAt: timestamp('expires_at', {withTimezone: true}).notNull(),
  token: text('token').notNull(), ...dates(), ipAddress: text('ip_address'), userAgent: text('user_agent'),
  userId: uuid('user_id').notNull().references(() => user.id, {onDelete: 'cascade'}),
}, table => [uniqueIndex('auth_session_token_unique').on(table.token), index('auth_sessions_user').on(table.userId)]);
export const account = authSchema.table('accounts', {
  id: uuid('id').defaultRandom().primaryKey(), accountId: text('account_id').notNull(), providerId: text('provider_id').notNull(),
  userId: uuid('user_id').notNull().references(() => user.id, {onDelete: 'cascade'}),
  accessToken: text('access_token'), refreshToken: text('refresh_token'), idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at', {withTimezone: true}),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at', {withTimezone: true}),
  scope: text('scope'), password: text('password'), ...dates(),
}, table => [index('auth_accounts_user').on(table.userId), uniqueIndex('auth_provider_account_unique').on(table.providerId, table.accountId)]);
export const verification = authSchema.table('verifications', {
  id: uuid('id').defaultRandom().primaryKey(), identifier: text('identifier').notNull(), value: text('value').notNull(),
  expiresAt: timestamp('expires_at', {withTimezone: true}).notNull(), ...dates(),
}, table => [index('auth_verification_identifier').on(table.identifier)]);
export const rateLimit = authSchema.table('rate_limits', {
  id: uuid('id').defaultRandom().primaryKey(), key: text('key').notNull(), count: integer('count').notNull(),
  lastRequest: bigint('last_request', {mode: 'number'}).notNull(),
}, table => [uniqueIndex('auth_rate_key_unique').on(table.key)]);
export const mailOutbox=authSchema.table('mail_outbox',{
 id:uuid('id').defaultRandom().primaryKey(),payload:jsonb('payload'),status:text('status').notNull().default('pending'),
 attempts:integer('attempts').notNull().default(0),nextAt:timestamp('next_at',{withTimezone:true}).notNull().defaultNow(),
 expiresAt:timestamp('expires_at',{withTimezone:true}).notNull(),claim:uuid('claim'),claimedUntil:timestamp('claimed_until',{withTimezone:true}),
 createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),sentAt:timestamp('sent_at',{withTimezone:true}),
});
export const selfHostedAuthSchema = {user, session, account, verification, rateLimit,mailOutbox};
