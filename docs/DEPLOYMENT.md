# Deployment

| Part | Where it runs | How it is deployed |
| --- | --- | --- |
| Website (React) | Vercel | Automatically on every push to `main` (Vercel's GitHub integration). Pull requests get preview links. |
| `/sitemap.xml` | Vercel function `api/sitemap.ts` | With the website |
| Database tables, security rules, daily clean-up job | Supabase Postgres | `.github/workflows/deploy-supabase.yml` runs `supabase db push` |
| Server API (`supabase/functions/api`) | Supabase Edge Functions | Same workflow: `supabase functions deploy api` |

First-time setup is in [SETUP.md](SETUP.md).

## Deploying by hand (optional)

```bash
npx supabase login
npx supabase link --project-ref <reference-id>
npx supabase db push                       # database changes in supabase/migrations
npx supabase functions deploy api --no-verify-jwt
```

## Changing the database

Add a new file in `supabase/migrations/` (e.g. `npx supabase migration new add_x`). Never edit a migration
that has already been applied to the live project. Test locally with `npm run db:reset`.

## Shared code

`shared/` (validation, statuses, booking rules) is used by the website and copied into
`supabase/functions/_shared` for the server. After changing `shared/`, run `npm run sync:shared` and commit both.
CI fails if they differ.

## After deploying

- `https://<site>/sitemap.xml` and `/robots.txt` load.
- In Google Search Console add the site, verify (HTML tag → `VITE_GOOGLE_SITE_VERIFICATION`), and submit the sitemap.
- Work through [TESTING_CHECKLIST.md](TESTING_CHECKLIST.md).
