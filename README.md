# FIREpath

A responsive Next.js app for personal FIRE planning, with financial profiles, portfolio classification, FIRE scoring, monthly budgets and check-ins, book-inspired principles, badges, and Google OAuth through Supabase.

## Project structure

```text
app/                    Next.js routes, global styles, and auth callback
components/
  auth/                 Sign-in controls
  landing/              Homepage sections and FIRE calculator
  layout/               Shared site header and footer
  lib/supabase/           Supabase browser client and session refresh
  proxy.ts                Supabase cookie refresh for Next.js requests
  tests/                  Core FIRE calculation and voice parsing tests
```

Keep route-specific pages and handlers in `app/`, reusable UI grouped by purpose in `components/`, and service integrations in `lib/`.

## Apply database changes

Run the SQL files in `supabase/migrations/` in filename order from the Supabase SQL Editor. The FIRE readiness inputs migration adds emergency savings and monthly investment fields. The monthly check-ins migration enables private progress tracking and investment streak badges. The financial accounts migration adds a private asset and loan ledger. The insurance details migration adds self-reported coverage context. The FIRE plans migration stores personal projection assumptions. The badge awards migration preserves earned milestones. The portfolio classification migration separates accessible and later assets. The FIRE principles migration stores user-selected principles. The monthly budget migration creates private monthly targets and spending entries. The investment income migrations separately record payouts and the projection convention used for whether they are reinvested or taken as cash. The goals and lessons migration (`202611250013`) creates `financial_goals` and `lesson_completions` for the Goals page and the Journey's daily lessons. `202611260014` adds `property_use` (home you live in vs rented/investment property). `202611260015` adds `subscriptions` and the `start_pro_trial()` function (one 14-day trial per account; users can read but not write their subscription). `202611260016` adds the "why financial freedom" answers (`fire_reasons`, `fire_why_note`, `dream_age`). `202611260017` sets the trial to 14 days. `202611260018` lets a portfolio item be earmarked for a goal (`goal_id`) — such items count toward the goal and are excluded from the FIRE-accessible portfolio. `202611260019` adds UAE investment types (gratuity, workplace savings, pension). `202611260020` adds `progress_snapshots` (one row per user per month, saved when Home is opened; powers the progress chart) and the `cancel_subscription(reason)` / `resume_subscription()` functions used by the Subscription page's cancel flow. `202611260021` adds the annual step-up plan to `fire_plans`. `202611260022` adds `feedback` and `reward_points`: users can only send feedback and read their own points; triggers award +20 per feedback (first 3 a month), +200 when you set `feedback.status = 'accepted'` and +500 for `'shipped'` in the Supabase dashboard (you can also fill `team_reply`). Points are worth ₹10 / AED 1.5 per 100, redeemable up to half of a bill once payments are live (`lib/rewards.ts`). `202611260023` adds `delete_my_account()` (self-service deletion; every table cascades from `auth.users`) and `use_ai_credit()` (10 AI budget suggestions per user per day). `202611260024` adds `financial_profiles.cut_plan`, the "Save more" pledge used by `/save-more` (savings-rate levels, Leak Hunter, pledge scoreboard; logic in `lib/savingsCoach.ts`). `202611260025` adds `source`, `external_id`, `units` and `synced_at` to `financial_accounts` for portfolio import (CAS PDFs and app exports, read in the browser; `lib/importHoldings.ts`). `202611260026` adds EPF/VPF and NPS deducted from salary (`salary_pf`, `salary_pension` on check-ins; `monthly_salary_pf`, `monthly_salary_pension` on profiles). Income is take-home; these are added on top for the savings rate and investing score, but not to the FIRE-accessible monthly investment. `202611260027` adds `gold_loan` as a loan type. `202611270033` adds referrals (`referral_codes`, `referrals`, `claim_referral()`: friend gets a 30-day trial, referrer +100 points, +990 on first payment once Razorpay is wired) and founding members (`founding_members`, `reserve_founding_spot()`, first 1,000 at ₹599/year). `202612040040` adds the chosen book rule (`financial_profiles.money_rule`, `money_rule_since`; see `lib/moneyRule.ts`). Each logged month is checked against it and kept months level it up. Before this migration runs, the choice is kept on the device. `202612030039` adds optional children & dependents: `financial_profiles.plan_dependents` (off by default; switched on from the Goals page), `family_dependents` (child / parent / other, birth year) and `financial_goals.dependent_id`. Suggested side goals (college at 18, wedding at 27, a parents’ health fund) use today’s cost grown by education, price or medical inflation (`lib/dependents.ts`). They are side goals with their own money and never change the FIRE number, which covers day-to-day living, travel and health. Adding a child marks the profile as having dependents, so the score checks term cover. An illustrative life-cover guide (10 years of spending + loans + children’s goal gaps, without subtracting FIRE savings) is shown. `202612030038` adds Family FIRE (`households`, `household_members`, `household_shares`; functions `create_household`, `join_household`, `leave_household`, `update_household`). Up to 4 adults per family. Members never read each other’s raw data: each app publishes a small summary (`shareFromState()` in `lib/gameSummary.ts`) that only the family can read, and amounts are left out when a member shares progress only. `/family` shows the family freedom number and year (`familyPlan()` in `lib/household.ts`: family spending is either entered once, so the largest figure is used, or each person entered their own share, so they are added; the most careful withdrawal rate and return are used), the family streak, and +50 XP for each month everyone logs (max 12 a year). Invite links are `/family?join=CODE&ref=REFCODE`, so new members also get the referral trial. `202612030037` links subscriptions to Razorpay (`provider_plan`, `provider_status`, `payment_events`; see "Payments (Razorpay)" below) and stops the browser-callable cancel/resume/pause functions from changing Razorpay-billed rows. Free tier: everything after sign-in is free except `PRO_ONLY_PAGES` and a few Pro features (`lib/subscription.ts`, `components/pro/ProContext.tsx`). `202611270032` adds `monthly_checkins.auto_filled`: months the person did not log are filled with their usual numbers (last real month, else the profile; `lib/autoFill.ts`), shown as auto-filled, no XP until confirmed. `202611270031` adds income after FIRE to `fire_plans` (`after_fire_income`, `_years`, `_kind`; pre-filled from the FIRE style; used by the "After you're free" simulation in `lib/retirementDrawdown.ts`). `202611270030` adds `financial_profiles.valued_categories` (spending the monthly check-up never flags; `lib/spendingCheckup.ts`). `202611270029` adds `financial_profiles.track_budget` (does the person track spending by category; hides budget charts when false). `202611260028` adds optional `fire_plans.retirement_expenses` (monthly spending after you stop working, in today's money; Lean/Regular/Fat FIRE). When set, the FIRE target everywhere uses it (`targetExpenses()` in `lib/fireScore.ts`). `202611270034` adds pause instead of cancel (`status = 'paused'`, `paused_until`; `pause_subscription(months)` for 1–3 months moves `current_period_end` out by the same time, `unpause_subscription()` resumes early and gives back the unused pause). The tax planner (`/tax`, Pro) is browser-only: old vs new regime, unused deductions and LTCG harvesting for FY 2026-27 (`lib/tax.ts`); inputs stay in localStorage. `202611280035` adds investing from bonuses: `financial_profiles.yearly_extra_investment` (invested part of bonus/extra earnings per year) and `monthly_checkins.extra_invested` (one-off investment in a month, kept out of the usual monthly averages). Projections add the yearly amount spread over 12 months (profile value, else one-offs logged in the last 12 months; `lib/extraInvesting.ts`), and it counts as both income and investing so the savings rate stays honest. `202611280036` adds phone reminders: `push_subscriptions` (one row per device, owner-only RLS) and `notification_log` (what was sent; written by the daily job with the service-role key). The job is `/api/cron/reminders` (vercel.json cron, 09:00 IST; rules in `lib/reminders.ts`, at most one a day). The market-fall coach uses `/api/market`: Nifty 50 drawdown from a Nifty 50 index fund NAV (mfapi.in, cached 6h; `lib/marketCoach.ts`). Year recap: `/recap` (`lib/yearRecap.ts`), highlighted on Home in December and January.

### Legal pages and business details

`/privacy`, `/terms`, `/refund-policy`, `/contact` and `/delete-account` are drafts written for this app. Have them reviewed by a lawyer before public launch. They read the business details from `NEXT_PUBLIC_LEGAL_NAME`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_CONTACT_PHONE`, `NEXT_PUBLIC_CONTACT_ADDRESS`, `NEXT_PUBLIC_GRIEVANCE_OFFICER` and `NEXT_PUBLIC_JURISDICTION_CITY` (see `lib/site.ts`). Razorpay and Google Play both check that these details are visible.

### Installable app and Google Play

- `app/manifest.ts`, the icons in `public/icons/` and `public/sw.js` make the site installable. The service worker only shows `public/offline.html` when offline and never caches pages or financial data.
- `/.well-known/assetlinks.json` (served by `app/api/assetlinks`) links the Play app to this site. Set `ANDROID_PACKAGE_NAME` and `ANDROID_SHA256_FINGERPRINTS` (comma-separated, from Play Console → App signing) in production.
- `/delete-account` is the account-deletion web link Google Play asks for. Its sign-in returns to `/auth/callback?next=/delete-account`, so add `https://<your-domain>/auth/callback**` to Supabase → Authentication → Redirect URLs.

### Countries

India is open to new users; UAE support is built but switched off (`ENABLED_COUNTRIES` in `lib/country.ts`) until its licensing, VAT and payment questions are settled. `lib/country.ts` holds each country's currency, number words (lakh/crore vs thousand/million), default assumptions, calculator ranges and pricing. The country comes from the signed-in user's profile currency, otherwise from the visitor's saved choice, a `?country=ae` link, or their time zone/language.

### Free vs Pro

The FIRE calculator on `/` is free without sign-in. Every page under `app/(pro)/` is wrapped by `components/pro/ProGate.tsx` and needs an active trial or plan once signed in (₹99/month or ₹899/year in India, AED 15/119 in the UAE; set in `lib/country.ts`). Paid checkout is not connected yet: `app/api/subscribe/route.ts` lists the Razorpay steps (server-side keys, subscription creation, and a signed webhook that updates `subscriptions` with the service-role key).

## Requirements

- Node.js 20.9 or later (Node 22 LTS recommended)
- npm
- A Supabase project
- A Google Cloud project for OAuth

## 1. Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

The landing page and calculator work without Supabase credentials. Google sign-in becomes active after you configure Supabase.

## 2. Configure Supabase

1. Create a project at https://supabase.com/.
2. Open Project Settings → API.
3. Copy the Project URL and `anon` public key into `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
NEXT_PUBLIC_SITE_URL=http://localhost:3000
OPENAI_API_KEY=YOUR_SERVER_SIDE_OPENAI_API_KEY
OPENAI_MODEL=gpt-6.2-astra
```

4. In Supabase, open Authentication → Providers → Google and enable Google.
5. Create OAuth credentials in Google Cloud Console:
   - Configure the OAuth consent screen.
   - Create an OAuth Client ID of type Web application.
   - Add the Supabase callback URL shown in the Supabase Google provider settings as an Authorized redirect URI.
   - Copy the Google Client ID and Client Secret into Supabase's Google provider configuration.
6. In Supabase Authentication → URL Configuration:
   - Site URL: `http://localhost:3000`
   - Add redirect URL: `http://localhost:3000/auth/callback`
7. Restart the Next.js server after editing `.env.local`.

Google OAuth is handled by Supabase. Never put the Google client secret or Supabase service-role key in a `NEXT_PUBLIC_` variable or browser code.

AI budget suggestions call the OpenAI Responses API from a server route and require `OPENAI_API_KEY` in the server environment. The budget remains editable without that key. Voice form filling uses browser speech recognition where available; users can also type the same instructions, and filled values must be reviewed before saving.

## 3. Configure your production domain

Before launching on a public domain:

1. Check domain availability and purchase it through a registrar.
2. Deploy the Next.js app to Vercel (or another Next.js host).
3. Add your FIREpath domain (and its `www.` version) to the hosting project and configure the DNS records supplied by the host.
4. Set production environment variables:
   - `NEXT_PUBLIC_SITE_URL=https://<your-firepath-domain>`
   - Supabase project URL and publishable key.
5. Add `https://<your-firepath-domain>/auth/callback` to Supabase Authentication → URL Configuration.
6. Add the production callback URL to the Google OAuth authorized redirect URIs only if Google/Supabase requires it. The provider callback shown by Supabase remains the OAuth redirect URI used by Google; the app callback is the post-login redirect.
7. Test Google sign-in on the production domain.

## 4. Payments (Razorpay)

The code is complete and stays switched off until the keys below exist. Without them, "Continue with ₹…" says payments open soon and nobody is locked out.

1. Run `supabase/migrations/202612030037_razorpay.sql` in Supabase.
2. In the Razorpay Dashboard (start in **Test mode**), go to Subscriptions → Plans and create three plans:
   - Monthly: ₹99, period monthly, interval 1
   - Yearly: ₹899, period yearly, interval 1
   - Founding: ₹599, period yearly, interval 1. Founding members choosing yearly are put on this plan automatically and billed for 3 years. After that the subscription completes and they choose the normal yearly plan.
3. Webhooks → add `https://<your-domain>/api/razorpay/webhook`, choose a secret, and tick all `subscription.*` events.
4. Add these server-only environment variables in Vercel (never `NEXT_PUBLIC_`): `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_PLAN_MONTHLY`, `RAZORPAY_PLAN_YEARLY`, `RAZORPAY_PLAN_FOUNDING` (the `plan_…` ids). `SUPABASE_SERVICE_ROLE_KEY` must also be set (the reminders job already needs it).
5. Test with Razorpay's test cards/UPI: pay during a trial (the first charge should be scheduled for the trial's end), pay after a trial, cancel (access continues to the period end), and check that the `subscriptions` row and `payment_events` update.
6. Turn on the lock: set `NEXT_PUBLIC_PAYMENTS_LIVE=true` and redeploy. From then on, people whose trial or plan has ended see the paywall instead of the grace banner.
7. Switch the keys and plan ids to Live mode once Razorpay activates the account.

How it works: `/api/subscribe` creates the subscription (start date = end of any trial or paid days left). Checkout success (`/api/subscribe/verify`) and every webhook both re-fetch the subscription from Razorpay and copy its state with `syncSubscription()` in `lib/razorpay.ts`, so retries and out-of-order webhooks are harmless. Renewals get 3 days' grace. A halted plan (failed charges) loses access at its renewal date. Paid plans are cancelled at the end of the cycle through `/api/subscribe/cancel`. The browser-callable cancel/resume/pause functions only work on trials. A referred friend's first payment gives the referrer +990 points. Not built yet: pausing a paid Razorpay plan, and switching monthly → yearly mid-plan (for now, cancel and restart).

## Project checks

```bash
npm run typecheck
npm test
npm run build
```

The root `proxy.ts` refreshes Supabase sessions and sets the no-cache headers required when auth cookies change. Keep `OPENAI_API_KEY` server-side; never prefix it with `NEXT_PUBLIC_`. Configure separate environment variables and OAuth redirect URLs for preview and production.

Domain availability and trademark clearance have not been checked by this project.

## 4. Build and run production locally

```bash
npm run build
npm run start
```

## What's included

- **Journey hub (`/journey`)** — the game layer and landing page after sign-in:
  - 11-level Freedom Path (money map → cash flow → buffers → protection → debt → pay yourself first → Coast FIRE → halfway → FI → Fat FIRE at 1.5× the FIRE number; Coast and halfway swap order when the Coast number is above 50% of the target), each tied to a book idea and a "how to clear it" action (`lib/freedomPath.ts`)
  - XP from levels, badges, check-ins, streaks, lessons and goals; 10 ranks with a rank-up celebration
  - Months of freedom owned, estimated years/age to FIRE, and a "power move" showing how an extra monthly investment changes the date
  - Daily book lesson with an Indian example, quiz and micro-challenge (`lib/wisdom.ts`)
  - Goals snapshot, portfolio mix, and badges
- **Money trends (`/trends`)** — where each month's money went (invested, EPF/NPS, spent, EMIs, left over), savings rate over time with saver-level reference lines, spending by budget category vs the previous period; months/all/yearly views, hover/tap details and a table view (`lib/trends.ts`)
- **This month (`/month`)** — one page for the month: money in (take-home, EPF/NPS), spending as a single total or by category (a category = its entries + an optional typed "Monthly total" entry, so nothing double-counts; `lib/monthLog.ts`), optional category limits, investing and EMIs, plus AI one-line logging and CSV import. `/check-in` and `/budget` redirect here.
- **Goals (`/goals`)** — inflation-adjusted life goals with required monthly SIP, on-track status, quick top-ups and achievement celebrations (`lib/goals.ts`)
- Responsive marketing homepage
- Light design system and mobile navigation
- India-first experience with INR display
- Interactive illustrative FIRE calculator
- Profile, classified assets and loans, FIRE score and plan
- Monthly check-ins, budget targets and spending records
- Book-inspired principles and FIRE milestone badges
- Voice-assisted form entry with manual review
- Supabase Google OAuth button and callback route

## Important product limitations

- The calculator is a simple illustrative model. It assumes a constant annual return, monthly contributions, a selected inflation rate and a selected withdrawal rate. It does not model tax, fees, asset allocation, volatility, sequence-of-returns risk, or other retirement income.
- Monthly transaction import, account aggregation, tax modeling and regional-language voice entry are not implemented yet.
- The Privacy, Terms and Refund pages are drafts. Have them reviewed by a lawyer and fill in the business details before inviting public users.
- Do not add personalised securities recommendations unless and until the relevant regulatory requirements have been reviewed and satisfied.
