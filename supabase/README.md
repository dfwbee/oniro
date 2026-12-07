# ONIRO Supabase Backend Setup

ONIRO uses **Supabase** (PostgreSQL, Realtime, Edge Functions) for Online Multiplayer, Cloud Leaderboards, and Admin Word Management, while keeping **Pass-the-Phone** mode 100% functional offline.

## 1. Apply the Database Schema
Run `supabase/migrations/20261207_init_oniro.sql` in your Supabase SQL Editor (or run `supabase db push`).

## 2. Set Edge Function Secrets
In Supabase Dashboard → **Edge Functions → Secrets** (or via CLI):
```bash
supabase secrets set ADMIN_PASSCODE="YOUR_ADMIN_PASSCODE"
```
(`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically by Supabase Edge Functions.)

## 3. Deploy Edge Functions

### Option A: Browser-only via GitHub Actions (Recommended)
A workflow is included at `.github/workflows/deploy-supabase.yml`.
1. In your GitHub repo, go to **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `SUPABASE_ACCESS_TOKEN` (create one at https://supabase.com/dashboard/account/tokens)
   - `SUPABASE_PROJECT_ID` (your project ref from the Supabase dashboard URL, e.g. `abcdefghijklmnopqrst`)
2. Push to GitHub (or open the **Actions** tab → **Deploy Supabase Edge Functions** → **Run workflow**).

### Option B: Via local terminal
```bash
supabase functions deploy game-action --no-verify-jwt
supabase functions deploy admin-api --no-verify-jwt
```
*(Players join online rooms with random room-scoped tokens instead of mandatory user accounts, so `--no-verify-jwt` lets guests connect while every sensitive mutation verifies the player's secret `playerToken` inside the function.)*

## 4. Configure Vercel / Local Environment Variables
Add these two public variables to `.env` locally and in **Vercel → Project Settings → Environment Variables**:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
