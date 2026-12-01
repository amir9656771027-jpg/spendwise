# SpendWise

SpendWise is a mindful personal-finance journal built with Next.js, React, TypeScript, Supabase, and Recharts.

## Main routes

- `/` — public marketing homepage
- `/signup` and `/login` — Supabase authentication
- `/dashboard` — finance dashboard
- `/pricing` and `/checkout` — Premium plan information and Razorpay checkout

## Getting started

See [INSTALLATION.md](./INSTALLATION.md) for the complete Windows setup, Supabase SQL, environment variables, Razorpay configuration and test checklist.

```powershell
npm.cmd ci
npm.cmd run dev
```

## Environment

Copy `.env.example` to `.env.local` and fill in your own credentials. Never commit `.env.local`. The Supabase service-role key and Razorpay secret values must remain server-only.
