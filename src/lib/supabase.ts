import { createClient, type SupabaseClient } from '@supabase/supabase-js';
// Loaded before the client is created, so it can see sign-in tokens in the address bar before they are removed.
import './session';

const env = import.meta.env;

const url = (env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
/** The PUBLIC "publishable" (or legacy "anon") key. Safe in the browser: Row Level Security protects the data. */
const publicKey = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || '';

/** True once the website has been connected to a Supabase project via environment variables. */
export const isSupabaseConfigured = Boolean(url && publicKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url, publicKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;

export const SUPABASE_PUBLIC_KEY = publicKey;
/** Base URL of the Edge Functions (override only for local development). */
export const FUNCTIONS_URL = (env.VITE_FUNCTIONS_URL || (url ? `${url}/functions/v1` : '')).replace(/\/$/, '');

export class NotConfiguredError extends Error {
  constructor() {
    super('This feature is not available yet because the website has not been connected to its database.');
  }
}

/** An error whose message is written for the visitor and can be shown as-is. */
export class UserError extends Error {}

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new NotConfiguredError();
  return supabase;
}

export const SITE_URL = (env.VITE_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/$/, '');

// ---------- Row helpers: the database uses snake_case column names, the website uses camelCase ----------

const toCamelKey = (k: string) => k.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
const toSnakeKey = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** Converts the top-level keys of a database row to camelCase (JSON columns such as `address` are stored as-is). */
export function fromRow<T>(row: Record<string, unknown>): T {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [toCamelKey(k), v])) as T;
}

/** Converts the top-level keys of an object to snake_case column names, dropping undefined values. */
export function toRow(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined).map(([k, v]) => [toSnakeKey(k), v]));
}

/** Admin: creates (no id) or updates (with id) a row of a website-content table. Row Level Security checks admin access. */
export async function saveRow(table: string, id: string | undefined, data: Record<string, unknown>): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = data;
  const db = requireSupabase();
  const row = toRow(rest);
  const { error } = id ? await db.from(table).update(row).eq('id', id) : await db.from(table).insert(row);
  if (error) {
    if (error.code === '23505') throw new UserError('That web address (slug) is already used by another entry.');
    throw error;
  }
}

/** Admin: deletes a row of a website-content table. */
export async function deleteRow(table: string, id: string): Promise<void> {
  const { error } = await requireSupabase().from(table).delete().eq('id', id);
  if (error) throw error;
}
