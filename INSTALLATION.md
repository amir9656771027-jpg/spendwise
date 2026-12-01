# SpendWise — Windows installation and setup

## 1. Requirements

- Windows 10 or 11
- Node.js 22 LTS (Node.js 20.9 or newer is required by this Next.js version)
- VS Code
- A Supabase project for authentication and cloud backup
- A Razorpay account only if you intend to test Premium checkout

## 2. Extract and open the project

1. Extract the project ZIP into a folder such as `C:\Users\YOUR_WINDOWS_USER\spendwise`.
2. Open that folder in VS Code using **File → Open Folder**.
3. Open **Terminal → New Terminal**.
4. Confirm the terminal is at the project root. It should show a path ending in `\spendwise`.

## 3. Install packages

In PowerShell, run:

```powershell
npm.cmd ci
```

Use `npm.cmd` rather than `npm` if PowerShell blocks the `npm.ps1` script due to execution policy.

## 4. Configure environment variables

1. In the project root, copy `.env.example` and name the copy `.env.local`.
2. Open `.env.local` in VS Code.
3. Replace the placeholders with your own credentials.
4. Do not share `.env.local`, put it in a public repository, or paste its secret values into chat.

Required Supabase values:

- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Supabase publishable key.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role key. Server-only; never expose it in browser code or a `NEXT_PUBLIC_` variable.

Razorpay variables are only needed for checkout:

- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`

Use Razorpay test credentials during development.

## 5. Configure Supabase

1. Open your Supabase project.
2. Open **SQL Editor** and create a new query.
3. Copy the entire contents of `supabase/schema.sql` into the query editor.
4. Run the script and confirm it completes successfully.
5. Open **Authentication → URL Configuration**.
6. Set the local Site URL to `http://localhost:3000`.
7. Add `http://localhost:3000/auth/callback` to the Redirect URLs list.
8. Enable Email authentication.

The SQL script creates the finance backup table, profile table, subscription table, row-level security policies, new-user profile trigger, and optimistic-lock cloud sync function.

## 6. Configure Razorpay (optional)

1. Start with Razorpay test mode and put the test Key ID and Key Secret in `.env.local`.
2. In the Razorpay dashboard, create a webhook pointing to:
   `https://YOUR_PUBLIC_DOMAIN/api/payments/webhook`
3. Subscribe to the `payment.captured` event.
4. Copy the webhook secret into `RAZORPAY_WEBHOOK_SECRET`.
5. Do not configure a production webhook against `localhost`; use a secure public test deployment or a trusted tunnel for testing.
6. Verify the amount, currency, tax treatment, renewal and cancellation terms before enabling live payments.

The current code uses the project prices: ₹99 for 30 days and ₹799 for 12 months. These are one-time orders, not automatic recurring subscriptions. The amounts are draft values and must be approved before collecting real payments. Premium-only feature gates, automatic renewals, refunds and cancellation workflows still need completion before a public launch.

## 7. Run SpendWise

After `.env.local` is saved, run:

```powershell
npm.cmd run dev
```

Open `http://localhost:3000`.

- `/` — public marketing homepage
- `/signup` — create an account
- `/login` — sign in
- `/dashboard` — personal finance dashboard
- `/pricing` — plan information
- `/checkout?plan=monthly` — monthly checkout
- `/checkout?plan=yearly` — yearly checkout

After changing `.env.local`, stop the dev server with `Ctrl + C` and start it again.

## 8. Verify before deployment

Run:

```powershell
npm.cmd run lint
npm.cmd run build
```

Then test manually:

- Sign up, confirm email, sign in and sign out.
- Check that a user can read only their own finance data and subscription.
- Add a transaction while signed in and confirm the Account panel reports a successful cloud sync.
- Sign in on a second browser/device and check that the cloud backup restores.
- Create a conflict by changing data on two devices; confirm SpendWise pauses automatic upload and offers the local-device overwrite choice.
- Test checkout only with Razorpay test mode and verify the payment status in the Razorpay dashboard.
- Confirm the webhook is receiving `payment.captured` events.
- Test mobile layout, backup download, restore, PIN lock, CSV exports and all finance tools.

## Important production notes

- The local PIN lock is a convenience screen, not encryption of browser storage.
- The service-role key bypasses Supabase RLS and must remain server-only.
- Use HTTPS in production, configure production Supabase redirect URLs, and set production secrets in the hosting provider's environment settings.
- Test payment failure, duplicate webhook delivery, refunds, chargebacks, subscription expiry, cancellation and customer support flows before launch.
- Do not claim that all Premium features are gated until each Premium-only feature has an explicit server-checked entitlement check.
