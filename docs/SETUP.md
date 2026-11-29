# Setting up Freedom Wave (Supabase + Vercel)

This takes about 30 minutes and costs nothing on the free plans. You need: a GitHub account (you have one), a
**Supabase** account (database, logins, server API) and a **Vercel** account (hosts the website).

> **Never share these:** the database password, the `service_role` / secret key, or a Supabase access token.
> They go only into the private "Secrets" settings described below. The two values the website needs
> (Project URL and publishable/anon key) are public and safe.

## 1. Create the Supabase project

1. Sign up at <https://supabase.com> and click **New project**.
2. Name: `freedom-wave`. Region: **Cape Town (af-south-1)** if offered, otherwise the closest one.
3. Choose a strong **database password** and save it in a password manager.
4. When the project is ready, note two things from **Project Settings**:
   - **General → Reference ID** (looks like `abcdefghijklmnop`)
   - **API Keys** (older dashboards: **API**): the **Project URL** and the **publishable** key (or the legacy `anon` key)

## 2. Let GitHub install the database and server API for you

1. Create an access token at <https://supabase.com/dashboard/account/tokens> (name it `github-deploy`).
2. In GitHub open the `freedom-wave` repository → **Settings → Secrets and variables → Actions → New repository secret** and add:

   | Name | Value |
   | --- | --- |
   | `SUPABASE_ACCESS_TOKEN` | the token from step 1 |
   | `SUPABASE_PROJECT_ID` | the Reference ID |
   | `SUPABASE_DB_PASSWORD` | the database password |

3. Go to **Actions → Deploy database and server API to Supabase → Run workflow**. It creates every table, the
   security rules, the daily POPIA clean-up job and the `api` server function. It also runs automatically
   whenever these files change on `main`.

## 3. Server API secrets

Supabase → **Edge Functions → Secrets** (or **Project Settings → Edge Functions**), add:

| Name | Value |
| --- | --- |
| `ADMIN_EMAILS` | the email address(es) allowed to become administrator, comma-separated, e.g. `you@gmail.com` |
| `IP_HASH_SALT` | any long random text (used to rate-limit abuse without storing IP addresses) |
| `ALLOWED_ORIGINS` | your website address, e.g. `https://freedom-wave.vercel.app` (add your own domain later, comma-separated) |

`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_DB_URL` are provided to the function automatically.

## 4. Put the website on Vercel

1. Sign up at <https://vercel.com> with your GitHub account and click **Add New → Project → Import** `freedom-wave`.
2. Before deploying, open **Environment Variables** and add:

   | Name | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | the Project URL |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | the publishable (or anon) key |
   | `VITE_SITE_URL` | `https://<your-project>.vercel.app` (change it when you add a domain) |

3. Click **Deploy**. Vercel rebuilds the site automatically whenever `main` changes.

## 5. Login emails

1. Supabase → **Authentication → URL Configuration**: set **Site URL** to your website address and add
   `https://<your-site>/**` under **Redirect URLs**.
2. Supabase → **Authentication → Sign In / Providers → Email**: keep **Confirm email** switched on.
3. **Important:** Supabase's built-in email sender is only for testing (a handful of emails per hour, and on
   newer projects only to your own team's addresses). Before real customers register, connect an email
   service under **Authentication → Emails → SMTP Settings**. Free options: Resend, Brevo or Mailgun.
   You need the SMTP host, port, username, password and a sender address on a domain you control.

## 6. Become the administrator

1. Register on the website with an email listed in `ADMIN_EMAILS` and confirm it.
2. Open `https://<your-site>/admin`. Click **Activate admin access**.
3. Fill in **Admin → Settings** (contact details, WhatsApp, booking hours, referral rewards),
   then add your **Packages** and **Service areas**. Nothing is invented: the site shows only what you enter.

You can add more administrators later under **Admin → Team & admins**.

## Custom domain (later)

Vercel → Project → **Settings → Domains** → add your domain and follow the DNS steps. Then update
`VITE_SITE_URL` in Vercel, the Site URL and Redirect URLs in Supabase, and `ALLOWED_ORIGINS`, and redeploy.
