# Firebase setup (one-time)

This guide connects the Freedom Wave website to your own Firebase project. Allow about 45 minutes. You only need a Google account and a computer with [Node.js 22](https://nodejs.org) installed.

> **Cost:** Cloud Functions (the secure server code) and the nightly privacy clean-up need Firebase's **Blaze (pay-as-you-go)** plan. A small business site normally stays inside the free monthly allowance, but Google asks for a card. Set a budget alert (step 2).

## 1. Create the Firebase project

1. Go to <https://console.firebase.google.com> and click **Create a project**.
2. Name it, for example `freedom-wave`. Note the **Project ID** shown under the name (e.g. `freedom-wave-1a2b3`). You need it later.
3. Google Analytics is optional. You can switch it on here or later.

## 2. Upgrade to Blaze and set a budget alert

1. In the Firebase console, click the **Spark** plan badge (bottom left), then **Upgrade** › **Blaze**.
2. In Google Cloud Billing, open **Budgets & alerts** and create a budget (for example R200 a month) with email alerts.

## 3. Turn on the services

| Service | Where | What to choose |
| --- | --- | --- |
| **Authentication** | Build › Authentication › Get started › Sign-in method | Enable **Email/Password** (leave "Email link" off) |
| **Firestore** | Build › Firestore Database › Create database | **Production mode**, location **africa-south1 (Johannesburg)** |
| **Hosting** | Build › Hosting › Get started | Just click through. The website is deployed later from the command line. |
| Storage (optional) | Build › Storage | Only needed if you later want to upload logos/images |

> The Firestore location can't be changed later. `africa-south1` keeps South African data close to your users. If it isn't offered, choose `europe-west1`. In that case also change the functions region (see [ENVIRONMENT.md](ENVIRONMENT.md#region)).

## 4. Register the web app and copy its keys

1. Project settings (gear icon) › **General** › **Your apps** › click the **</>** (Web) icon.
2. Give it a nickname (e.g. `freedom-wave-web`). Tick **Firebase Hosting** if asked. Click **Register app**.
3. Firebase shows a `firebaseConfig` block like this:

```js
const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "freedom-wave-1a2b3.firebaseapp.com",
  projectId: "freedom-wave-1a2b3",
  storageBucket: "freedom-wave-1a2b3.firebasestorage.app",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abc123",
  measurementId: "G-XXXXXXX"   // only if Analytics is on
};
```

4. In the project folder, copy `.env.example` to `.env.production.local` and paste each value into the matching line (see [ENVIRONMENT.md](ENVIRONMENT.md)).

These web keys are **public identifiers**. They are safe in the browser because the Firestore security rules and Cloud Functions decide what anyone can do. **Never** download or paste a *service account* / Admin SDK key into this project. It isn't needed.

## 5. Server settings for Cloud Functions

Copy `functions/.env.example` to `functions/.env.<your-project-id>` (for example `functions/.env.freedom-wave-1a2b3`) and fill in:

| Name | Example | Purpose |
| --- | --- | --- |
| `ADMIN_EMAILS` | `owner@freedomwave.co.za, manager@freedomwave.co.za` | Who may activate admin access |
| `SITE_URL` | `https://freedomwave.co.za` | Used in the sitemap |
| `IP_HASH_SALT` | a long random string | Lets rate limiting work without storing visitor IP addresses |

## 6. Point the project files at your Firebase project

Edit `.firebaserc` and replace `your-firebase-project-id` with your Project ID.

## 7. Authorised domains and emails

1. Authentication › **Settings** › **Authorized domains**: add your real domain (e.g. `freedomwave.co.za` and `www.freedomwave.co.za`) once you have connected it (see [DEPLOYMENT.md](DEPLOYMENT.md#custom-domain)).
2. Authentication › **Templates**: set the sender name to *Freedom Wave* and customise the verification and password-reset emails if you like.

Then continue with **[DEPLOYMENT.md](DEPLOYMENT.md)**.
