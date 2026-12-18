# Shared Living · Roommate Hub

Roommate Hub helps roommates answer three questions. Whose turn is it to clean? Who still owes money? Which house rules have we agreed on?

The app uses React, Vite and Tailwind CSS. You can try the entire demo without creating an account. Supabase adds email sign-in and a shared household roster.

![Roommate Hub demo showing a pending chore and three bills to collect](docs/dashboard.png)

## Try it locally

Use Node.js 22.12+ or 24 and npm. The demo needs no environment variables.

```sh
git clone https://github.com/lanfangHai/shared-living-app.git
cd shared-living-app
npm ci
npm run dev
```

Open the local URL that Vite prints and select **Enter as demo**. The demo starts with three roommates.

1. Open **Bills**. The demo user paid the $50 internet bill. Alex owes $16.67 and Jordan owes $16.66.
2. Select **Mark paid** beside Alex. The internet bill now has $16.66 outstanding. The app records the repayment without transferring money.
3. Return to **Dashboard** to see the updated total. Complete the kitchen chore in **Chores** and check the pending count.

[View the bills and settlement screen](docs/bills.png)

## How it works

| Area | Implementation |
| --- | --- |
| [Expense splitting](src/lib/billsSplit.js) | Even splits distribute extra cents in roster order. Custom splits allocate whole cents first, then distribute the remainder to the largest fractional shares. |
| [Settlement](src/lib/billSettlement.js) | Each bill tracks the payer and which roommates have repaid their shares. The dashboard derives outstanding payments and collections from those records. |
| [Chores](src/pages/ChoresPage.jsx) | Roommates can assign, edit, complete and reopen tasks. The dashboard filters pending chores by assignee. |
| [House rules](src/lib/rulesModel.js) | Each proposal tracks its status, comments and agreements. Duplicate agreements count once. |
| [Membership](src/lib/supabaseHousehold.js) | Owners and admins can add members. Owners manage admin roles and can transfer ownership to another member. PostgreSQL functions and row-level security enforce membership permissions. |

## What persists

- **Demo and local accounts** use browser storage. Local test accounts use salted PBKDF2 digests. Anyone with access to the browser can inspect or change local data. Use disposable credentials and sample receipts.
- **Supabase mode** stores profiles, households and membership roles in PostgreSQL. Supabase Auth manages sign-in. Household members can reload the roster on another device.
- **In both modes**, chores, bills, receipts, repayment records and house rules stay in the current browser. Clearing site data removes them. Each signed-in username has separate local records. A roommate on another device cannot see these changes.

## Optional Supabase setup

1. Create a fresh development project with email authentication. Apply **all** SQL files in [supabase/migrations](supabase/migrations) in filename order. The final migration restricts membership writes and enforces one owner at most per household.
2. Copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using your project URL and public client key. Vite exposes these values to the browser. Keep service-role keys and database credentials out of this file.
3. Restart the development server. Sign up with a unique username and confirm the email if your project requires it. The first sign-in creates a household for the user.

## Checks

```sh
npm test
npm run lint
npm run build
```

The [Node tests](tests/household.test.mjs) cover split rounding, partial repayments, due dates, role checks, local account storage and rule agreements. They run offline. A live Supabase integration requires a separately configured development project.

## Project history

Lanfang Hai independently revised this Spring 2026 team project. The original team repository was `yIRaNli-lyr/shared-living-app`. This repository starts from a clean snapshot of the revised app and keeps local configuration and private account data out of version control.
