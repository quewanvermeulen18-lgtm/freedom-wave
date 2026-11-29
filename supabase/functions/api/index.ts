/**
 * Freedom Wave server API (Supabase Edge Function).
 *
 * Every action that changes personal or business data runs here, on the server, never in the browser:
 * validation, rate limiting, referral attribution, booking capacity, admin checks and audit history.
 *
 * Request:  POST /functions/v1/api/<action>   body: { "data": { ... } }   (Authorization: Bearer <user token> when logged in)
 * Response: { "result": ... }  or  { "error": { "status": "INVALID_ARGUMENT", "message": "..." } }
 */
import { callerOf, env, HttpError, ipHashOf, type Ctx } from './lib.ts';
import { cancelAccountDeletion, completeRegistration, requestAccountDeletion, submitContactMessage, trackShare, updateProfile } from './customers.ts';
import { declineBooking, resolveReferralCode, submitLead } from './leads.ts';
import { adminUpdateBooking, createBooking, getAvailability } from './bookings.ts';
import { adminCustomerActivity, adminDeleteLead, adminProcessDeletion, adminSetAdmin, adminSetCustomerStatus, adminUpdateLead, adminUpdateReward, claimAdmin } from './admin.ts';

const actions: Record<string, (ctx: Ctx) => Promise<unknown>> = {
  completeRegistration,
  updateProfile,
  requestAccountDeletion,
  cancelAccountDeletion,
  submitContactMessage,
  trackShare,
  resolveReferralCode,
  submitLead,
  declineBooking,
  getAvailability,
  createBooking,
  adminUpdateBooking,
  claimAdmin,
  adminSetAdmin,
  adminUpdateLead,
  adminDeleteLead,
  adminSetCustomerStatus,
  adminProcessDeletion,
  adminUpdateReward,
  adminCustomerActivity,
};

function corsHeaders(req: Request): Record<string, string> {
  const origin = (req.headers.get('origin') ?? '').replace(/\/$/, '');
  const allowed = !env.allowedOrigins.length || env.allowedOrigins.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  return {
    'access-control-allow-origin': allowed && origin ? origin : env.allowedOrigins[0] ?? '*',
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
    'access-control-allow-methods': 'POST, OPTIONS',
    vary: 'origin',
  };
}

function reply(req: Request, status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...corsHeaders(req) } });
}

export async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, 405, { error: { status: 'INVALID_ARGUMENT', message: 'Use POST.' } });
  const name = new URL(req.url).pathname.split('/').filter(Boolean).pop() ?? '';
  const action = Object.hasOwn(actions, name) ? actions[name] : undefined;
  if (!action) return reply(req, 404, { error: { status: 'NOT_FOUND', message: 'Unknown action.' } });
  try {
    let body: { data?: unknown } = {};
    try {
      body = await req.json();
    } catch {
      /* empty body */
    }
    const data = body && typeof body.data === 'object' && body.data !== null && !Array.isArray(body.data) ? (body.data as Record<string, unknown>) : {};
    const ctx: Ctx = { data, ipHash: await ipHashOf(req), caller: await callerOf(req) };
    const result = await action(ctx);
    return reply(req, 200, { result: result ?? null });
  } catch (err) {
    if (err instanceof HttpError) return reply(req, err.httpStatus, { error: { status: err.status, message: err.message } });
    console.error(`api/${name} failed`, err);
    return reply(req, 500, { error: { status: 'INTERNAL', message: 'Something went wrong. Please try again.' } });
  }
}

Deno.serve(handle);
