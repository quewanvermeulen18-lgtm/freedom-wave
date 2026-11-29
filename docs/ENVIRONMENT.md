# Environment variables and secrets

## Website (Vercel → Settings → Environment Variables, or `.env.local` for development)

All `VITE_` values end up in the browser, so only public values belong here.

| Name | Required | What it is |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | yes | Supabase Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | yes | Supabase publishable key (or set `VITE_SUPABASE_ANON_KEY` with the legacy anon key). Public by design: Row Level Security protects the data. |
| `VITE_SITE_URL` | yes | Live website address without a trailing slash. Used for referral links, canonical URLs, robots.txt and the sitemap. |
| `VITE_GOOGLE_SITE_VERIFICATION` | no | Google Search Console HTML-tag verification code |
| `VITE_FUNCTIONS_URL` | no | Only for local development when the server API runs somewhere other than `<VITE_SUPABASE_URL>/functions/v1` |

Google Analytics is configured in **Admin → Settings → SEO** (no variable needed).

## Server API (Supabase → Edge Functions → Secrets, or `supabase/functions/.env` locally)

| Name | Required | What it is |
| --- | --- | --- |
| `ADMIN_EMAILS` | yes | Comma-separated emails that may claim admin access (their email must be confirmed). You can also list emails in the `admin_allowlist` table. |
| `IP_HASH_SALT` | yes | Long random text; visitor IPs are hashed with it for rate limiting (raw IPs are never stored) |
| `ALLOWED_ORIGINS` | recommended | Comma-separated website addresses allowed to call the API from a browser |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL` | automatic | Provided by Supabase. Never copy them anywhere else. |

## GitHub (Settings → Secrets and variables → Actions)

Used only by `.github/workflows/deploy-supabase.yml`: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_ID`, `SUPABASE_DB_PASSWORD`.
