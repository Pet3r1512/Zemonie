# Zemonie Project Structure

A Gen Z-focused money management app — monorepo with client (React SPA) and server (Hono API), both deployed to Cloudflare Workers.

---

## Root

| Path                  | Purpose                                                                   |
| --------------------- | ------------------------------------------------------------------------- |
| `client/`             | React frontend (Vite + TanStack Router + Tailwind v4)                     |
| `server/`             | Hono + tRPC backend (Prisma + Neon PostgreSQL)                            |
| `public/`             | Shared brand assets (`zemonie_icon.svg`, `zemonie_logo.webp`)             |
| `.github/`            | GitHub Actions CI & deploy workflows                                      |
| `.opencode/`          | Installed skills for Opencode                                             |
| `docker-compose.yml`  | Local client + server containers                                          |
| `.dockerignore`       | Docker build context exclusions                                           |
| `DESIGN_SYSTEM.md`    | UI/UX conventions for contributors and reviews                            |
| `package.json`        | Root workspace scripts (`dev` runs both client & server via concurrently) |
| `pnpm-workspace.yaml` | Declares `client` and `server` as workspace packages                      |

---

## Client (`client/`)

### Config Files

| File                    | Purpose                                                                      |
| ----------------------- | ---------------------------------------------------------------------------- |
| `vite.config.ts`        | Vite config (TanStack Router plugin, React plugin, Cloudflare plugin, proxy) |
| `vitest.config.ts`      | Vitest test runner config and browser projects (Chromium, Firefox, WebKit)   |
| `wrangler.toml`         | Cloudflare Workers production deployment config                              |
| `wrangler.staging.toml` | Cloudflare Workers staging deployment config                                 |
| `tsconfig.app.json`     | TypeScript config for app source (`src/`)                                    |
| `tsconfig.node.json`    | TypeScript config for tooling (`vite.config.ts`)                             |
| `components.json`       | shadcn/ui config (aliases, base color)                                       |
| `eslint.config.js`      | Flat ESLint config (TypeScript, React hooks, Storybook)                      |
| `postcss.config.js`     | PostCSS with Tailwind v4                                                     |
| `index.html`            | HTML entry point                                                             |
| `setupTests.ts`         | Vitest test setup (global mocks, matchers)                                   |
| `Dockerfile`            | Multi-stage container build (Vite build served by Nginx)                     |
| `nginx.conf`            | Nginx SPA config for the client container                                    |
| `e2e/`                  | Playwright end-to-end specs (`signin.spec.ts`, `signup.spec.ts`)             |
| `.prettierrc`           | Prettier code formatting config                                              |
| `.prettierignore`       | Prettier ignore rules                                                        |
| `.storybook/`           | Storybook config (main, preview, vitest addon)                               |
| `.husky/`               | Git hooks (pre-commit runs lint-staged)                                      |

### `src/` — Application Source

```
src/
├── api/              # API client functions (tRPC + fetch wrappers)
├── assets/           # Static images (react.svg)
├── components/       # UI components
├── constant/         # Constants (auth URLs)
├── helpers/          # Utility functions (hex-to-alpha, date parsing, name shortening)
├── hooks/            # Custom React hooks (session, user, transactions, screen size, theme)
├── lib/              # Core modules (auth-client, navigation, types, cn() utility)
├── routes/           # TanStack Router file-based routes
├── stories/          # Storybook stories
├── types/            # TypeScript type definitions
├── main.tsx          # App entry point (Router + QueryClient setup)
├── index.css         # Global styles (Tailwind v4, theme variables, dark mode)
└── routeTree.gen.ts  # Auto-generated route tree
```

#### `api/` — API Client

| Path                                         | Purpose                                                   |
| -------------------------------------------- | --------------------------------------------------------- |
| `categories/getGlobalCategories.ts`          | Fetch default categories                                  |
| `dashboard/charts/SpendingByCategory.ts`     | Spending-by-category chart data                           |
| `dashboard/charts/IncomeBreakdown.ts`        | Income category breakdown chart data                      |
| `users/accountSetup.ts`                      | Initial account setup                                     |
| `users/checkUserSetup.ts`                    | Check if setup is complete                                |
| `users/createBalance.ts`                     | Create initial balance                                    |
| `users/analytics/income/`                    | Income analytics (highest income, growth, total by month) |
| `users/analytics/expenses/`                  | Expense analytics (highest category, total by month)      |
| `users/auth/`                                | Auth API (sign in, sign up, log out)                      |
| `users/transactions/createNewTransaction.ts` | Create a transaction                                      |
| `users/transactions/getTransactions.ts`      | Fetch paginated transactions                              |

#### `components/` — UI Components

| Path                                 | Purpose                                                                                                                     |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `SEO.tsx`                            | SEO meta tags component                                                                                                     |
| `ThemeToggle.tsx`                    | Dark/light mode toggle                                                                                                      |
| `AboutUs/`                           | About Us page (team, timeline, values)                                                                                      |
| `Auth/SignIn/`                       | Sign-in page + form                                                                                                         |
| `Auth/SignUp/`                       | Sign-up page + form + tests                                                                                                 |
| `Auth/ResetPassword/`                | Reset-password form for the email link flow (was `ForgetPassword/`)                                                         |
| `Auth/ForgotPassword/`               | Request-password-reset form                                                                                                 |
| `Auth/FormErrorMessage.tsx`          | Shared form error display                                                                                                   |
| `Auth/SignInViaGoogleBtn.tsx`        | Google OAuth button                                                                                                         |
| `Auth/Turnstile/`                    | Cloudflare Turnstile widget (sign-up, sign-in, forgot-password captcha)                                                     |
| `Banner/`                            | Release banner, version tag, cookie consent notice + hooks                                                                  |
| `Dashboard/DashboardLayout.tsx`      | Dashboard layout wrapper                                                                                                    |
| `Dashboard/Budgets/`                 | Budget form, details modal, and per-budget transaction breakdown drawer                                                     |
| `Dashboard/Settings/`                | Profile settings page with Security section                                                                                 |
| `Dashboard/Category/CategoryTag.tsx` | Category badge/tag display                                                                                                  |
| `Dashboard/Charts/`                  | Donut charts for income and spending breakdowns                                                                             |
| `Dashboard/Details/`                 | Expense/income detail views with tables                                                                                     |
| `Dashboard/InitAccountLayout.tsx`    | First-time setup flow layout                                                                                                |
| `Dashboard/Overall/`                 | Dashboard summary cards, income/expense forms, category selectors                                                           |
| `Dashboard/Profile/`                 | User profile page (email verification + session refresh)                                                                    |
| `Dashboard/Setup/`                   | Account setup form + avatar picker                                                                                          |
| `Dashboard/Sidebar/`                 | Sidebar (user info, footer)                                                                                                 |
| `Dashboard/Transactions/`            | Transaction list, grouped by date, summary                                                                                  |
| `Features/`                          | Landing features page (hero, showcase, grid, CTA)                                                                           |
| `Layout/Header/`                     | Site header — Logo + `PagesNav` (Home/Features/About/FAQ/Release Notes, orange active chip) + Navbar + mobile StaggeredMenu |
| `Layout/Footer/`                     | Footer sections                                                                                                             |
| `Layout/Home/`                       | Homepage sections — hero (`Hero.tsx`: copy + light/dark dashboard screenshots), `Showcase`, `FeatureGrid`, `CTASection`     |
| `Layout/LoadingScreen.tsx`           | Loading spinner                                                                                                             |
| `Layout/Logo.tsx`                    | Zemonie logo component                                                                                                      |
| `Layout/Page.tsx`                    | Generic page wrapper (`content` prop: theme-aware bg + starfield; default light wrapper)                                    |
| `Layout/Starfield.tsx`               | Shared starfield canvas (`CanvasLayer`, seeded stars) used by Hero and content pages                                        |
| `Reviews/`                           | Star ratings, curated public review cards, summary badge, and authenticated create/edit/delete review dialog                |
| `ui/`                                | shadcn/ui primitives (button, dialog, select, table, sidebar, etc.)                                                         |
| `svg/GoogleSVG.tsx`                  | Google logo SVG                                                                                                             |

#### `helpers/` — Utility Functions

| File                    | Purpose                                                   |
| ----------------------- | --------------------------------------------------------- |
| `convertHexToAlpha.ts`  | Convert hex color to rgba with alpha                      |
| `formatCurrency.ts`     | Format number as currency string                          |
| `localISOString.ts`     | Current local datetime as ISO string with timezone offset |
| `parseISOStringData.ts` | Parse ISO date string to locale-formatted date            |
| `shortenUserName.ts`    | Truncate long user names                                  |
| `userTimezone.ts`       | Convert an UTC timestamp to user's timezone               |

#### `lib/` — Core Modules

| File                         | Purpose                                         |
| ---------------------------- | ----------------------------------------------- |
| `auth-client.ts`             | Better-Auth client config                       |
| `requireDashboardSession.ts` | Dashboard route authentication guard            |
| `groupTransactions.ts`       | Group transactions by local date                |
| `navigations.ts`             | Navigation menu definitions                     |
| `ping.ts`                    | Keep-alive ping to prevent cold starts          |
| `sentry.ts`                  | Sentry client init (errors, tracing, replay)    |
| `trpc.ts`                    | tRPC Client context provider                    |
| `utils.ts`                   | `cn()` utility (Tailwind class merging)         |
| `types/`                     | Shared TypeScript types (sign-in/sign-up forms) |

#### `hooks/` — Custom Hooks

| Hook                               | Purpose                            |
| ---------------------------------- | ---------------------------------- |
| `useScreenSize.ts`                 | Responsive breakpoints (xs → 2xl)  |
| `useMobile.ts`                     | Mobile detection                   |
| `useTheme.ts`                      | Dark/light theme                   |
| `useFetchUser.ts`                  | Current authenticated user's ID    |
| `useFetchTransactions.ts`          | Paginated transaction fetching     |
| `useFetchCurrentMonthIncome.ts`    | Current month's income             |
| `useFetchCurrentMonthExpense.ts`   | Current month's expense            |
| `useLogOut.ts`                     | Logout handler                     |
| `useCurrentUrl.ts`                 | Current URL path                   |
| `users/useUserPreferences.ts`      | User preferences data              |
| `users/useVerificationCooldown.ts` | Email-verification resend cooldown |
| `data/`                            | Data-fetching hooks                |
| `aceternity/`                      | Aceternity UI hooks                |

#### `types/` — TypeScript Type Definitions

| File              | Purpose                                  |
| ----------------- | ---------------------------------------- |
| `CategoryDict.ts` | Category ID → name/color lookup          |
| `ComponentMap.ts` | Component registry for dynamic rendering |
| `Tailwind2Hex.ts` | Tailwind color names → hex values        |

#### `routes/` — File-Based Routes (TanStack Router)

| Route                        | Component                                                                                 |
| ---------------------------- | ----------------------------------------------------------------------------------------- |
| `__root.tsx`                 | Root layout (sidebar, header, auth guard)                                                 |
| `index.tsx`                  | Home — hero + dashboard showcase + feature bento + CTA (site Header shown, Footer hidden) |
| `about-us.tsx`               | About Us page                                                                             |
| `cookie-policy.tsx`          | Cookie Policy page                                                                        |
| `faq.tsx`                    | FAQ page                                                                                  |
| `features.tsx`               | Features page                                                                             |
| `privacy.tsx`                | Privacy Policy page                                                                       |
| `release-notes.tsx`          | Release notes / changelog                                                                 |
| `terms.tsx`                  | Terms of Service page                                                                     |
| `auth/signin.tsx`            | Sign-in page                                                                              |
| `auth/signup.tsx`            | Sign-up page                                                                              |
| `auth/forget-password.tsx`   | Request password reset                                                                    |
| `auth/forgot-password.tsx`   | Password reset (from email link)                                                          |
| `dashboard/index.tsx`        | Dashboard main page                                                                       |
| `dashboard/income.tsx`       | Income detail page                                                                        |
| `dashboard/expenses.tsx`     | Expense detail page                                                                       |
| `dashboard/profile.tsx`      | Profile / settings page                                                                   |
| `dashboard/transactions.tsx` | Transactions list                                                                         |

---

## Server (`server/`)

### Config Files

| File                     | Purpose                                                      |
| ------------------------ | ------------------------------------------------------------ |
| `wrangler.jsonc`         | Cloudflare Worker production config (cron, domain, env vars) |
| `wrangler.staging.jsonc` | Cloudflare Worker staging config (cron, domain, env vars)    |
| `tsconfig.json`          | TypeScript config                                            |
| `vitest.config.ts`       | Vitest config (node environment, `@` alias, setup file)      |
| `vitest.setup.ts`        | Test setup (injects an ephemeral `ENCRYPTION_KEY`)           |
| `prisma.config.ts`       | Prisma config (schema path, datasource)                      |
| `prisma/schema.prisma`   | Database schema                                              |
| `.dev.vars`              | Local dev secrets for wrangler                               |
| `.env`                   | Environment variables                                        |
| `Dockerfile`             | Node 22 + tsx image for container runs                       |

### `src/` — Server Source

```
src/
├── index.ts          # Hono app entry (CORS, session, tRPC mount, auth mount, cron, Sentry)
├── docker.ts         # Node adapter for container runs (fetch + graceful shutdown)
├── env.ts            # Zod-validated environment variables
├── server/           # tRPC routers
├── lib/              # Auth config, Prisma client, analytics utilities
├── helpers/          # (empty)
└── utils/            # (empty)
```

#### `src/server/` — tRPC Routers

| File              | Procedures                                                              |
| ----------------- | ----------------------------------------------------------------------- |
| `tRPC.ts`         | tRPC initialization (router, publicProcedure)                           |
| `context.ts`      | tRPC context (request, response, auth)                                  |
| `server.ts`       | tRPC fetch handler with CORS                                            |
| `_index.ts`       | Root router (merges all sub-routers)                                    |
| `transactions.ts` | getTransactions, addTransaction, summaries                              |
| `balance.ts`      | createDefaultBalance, getCurrentBalance                                 |
| `categories.ts`   | seedDefaultCategories (auth), getGlobalCategories                       |
| `analytics.ts`    | highestIncomeOfMonth, incomeGrowth, expense analytics                   |
| `budget.ts`       | Recurring budget create/get/delete                                      |
| `user.ts`         | setup (avatar, currency, balance)                                       |
| `reviews.ts`      | Public rating/feedback reads; authenticated review create/update/delete |

#### `src/lib/` — Core Modules

| File                                  | Purpose                                                                                     |
| ------------------------------------- | ------------------------------------------------------------------------------------------- |
| `auth.ts`                             | Better-Auth config (adapter, email/password, email verification, sessions)                  |
| `brevo.ts`                            | Brevo transactional email client + rate-limiting wrapper                                    |
| `cors.ts`                             | Environment-specific CORS allowed-origin checks                                             |
| `login-lockout.ts`                    | Per-email sign-in lockout (3 fails: 3 min, 5: 10 min, 10: 24 h) stored in KV `LOGIN_LIMITS` |
| `crypto.ts`                           | AES-256-GCM encryption/decryption for monetary amounts and transaction descriptions         |
| `requireSignInAccount.ts`             | Return a specific account-not-found auth error                                              |
| `prisma.ts`                           | Prisma client with Neon adapter                                                             |
| `lockUserBalanceUpdates.ts`           | Serialize per-user balance read-modify-write transactions                                   |
| `processRecurringBudgets.ts`          | Cron-processed recurring budget creation                                                    |
| `processRecurringTransactions.ts`     | Cron-processed recurring transactions                                                       |
| `cleanupE2eAccounts.ts`               | Remove test-created accounts after E2E runs                                                 |
| `analytics/CalculateHighestIncome.ts` | Highest income calculation utility                                                          |

### Database Models (`prisma/schema.prisma`)

| Model                  | Key Fields                                                                                                                   |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **User**               | id, name, email, emailVerified, image, createdAt                                                                             |
| **User_Preferences**   | id, userId (unique), currency, avatar, theme, isSetupDone                                                                    |
| **AppReview**          | id, userId, rating, feedback, showFeedback, isAnonymous, createdAt, updatedAt                                                |
| **Session**            | id, expiresAt, token, userId, ipAddress, userAgent                                                                           |
| **Account**            | id, accountId, providerId, userId, accessToken, refreshToken, scope, password                                                |
| **Verification**       | id, identifier, value, expiresAt                                                                                             |
| **Category**           | id, userId (nullable = global), name, description, type (INCOME/EXPENSE)                                                     |
| **Transaction**        | id, userId, categoryId, amount (Decimal, encrypted), currency, description (encrypted), createdAt                            |
| **Balance**            | id, userId (unique), amount (Decimal, encrypted), currency                                                                   |
| **Budget**             | id, userId, categoryId, amount, currency, duration, isRecurring, isRollOver, startDate, endDate, parentBudgetId (recurrence) |
| **PendingBudget**      | id, userId, budgetId, status, scheduledAt, processingAt, leaseToken (leased recurring job queue)                             |
| **PendingTransaction** | id, userId, transactionId, status, scheduledAt, processingAt, leaseToken (leased recurring job queue)                        |

Enums: `CategoryType` (INCOME, EXPENSE), `SupportedCurrency` (USD, AUD, VND), `BudgetDuration` (WEEK_1…MONTH_12), `PendingJobStatus` (PENDING, PROCESSING, COMPLETED, FAILED)

### Migrations (`prisma/migrations/`)

| Migration                                          | Purpose                                            |
| -------------------------------------------------- | -------------------------------------------------- |
| `0001_init`                                        | Initial schema                                     |
| `20260527000000_add_indexes`                       | Composite indexes for query performance            |
| `20260527054805_create_user_preferences`           | Extract preferences from User into own table       |
| `20260527054900_remove_is_setup_done_from_user`    | Cleanup migrated field                             |
| `20260621001019_add_budgets`                       | Recurring budget model                             |
| `20260624085803_add_pending_budgets`               | Pending budget job queue                           |
| `20260628000000_encrypt_amount_fields`             | AES-GCM encryption of amount fields                |
| `20260630085807_add_pending_transactions`          | Pending transaction job queue                      |
| `20260630093733_add_transaction_recurrence_fields` | Transaction recurrence fields                      |
| `20261130000000_add_recurring_job_leases`          | Processing leases for recurring jobs               |
| `20261130150000_add_recurring_job_lease_tokens`    | Attempt-specific lease tokens                      |
| `20261220000000_add_app_reviews`                   | Five-star app reviews and optional public feedback |

---

## Client `public/` Assets

| Directory      | Content                                |
| -------------- | -------------------------------------- |
| `favicon.ico`  | Browser tab favicon                    |
| `robots.txt`   | Crawler rules                          |
| `sitemap.xml`  | SEO sitemap                            |
| `logo/`        | Zemonie icon and logo (SVG + WebP)     |
| `screenshots/` | App screenshots (light/dark dashboard) |

---

## CI/CD — `.github/workflows/`

| File           | Trigger                                                                       | Purpose                                                                                                                                                                 |
| -------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yaml`      | PR + push to master                                                           | React Doctor, server tests + coverage, client typecheck/jsdom tests, Storybook browser tests, dependency audit, build + bundle-size budget; deploys staging on `master` |
| `e2e.yaml`     | PRs touching `client/**`/`server/**`, `e2e` label, schedule (3AM UTC), manual | Playwright E2E tests (Chromium)                                                                                                                                         |
| `release.yaml` | Tag push `v*`                                                                 | Deploy client + server to production workers                                                                                                                            |

---

## Tests

Tests are co-located with source as `*.test.ts` / `*.test.tsx`.

| Suite                 | Location                  | Runner                                          |
| --------------------- | ------------------------- | ----------------------------------------------- |
| Client component/unit | `client/src/**`           | Vitest + React Testing Library (jsdom)          |
| Client E2E            | `client/e2e/`             | Playwright (`signin.spec.ts`, `signup.spec.ts`) |
| Storybook browser     | `client/vitest.config.ts` | Playwright projects: Chromium, Firefox, WebKit  |
| Server unit           | `server/src/**`           | Vitest (`environment: "node"`)                  |

Commands: `pnpm --dir client test`, `pnpm --dir client coverage`,
`pnpm --dir client exec playwright test`, `pnpm --dir server test`.
CI runs the server suite (with coverage) first, then client typecheck/jsdom tests across Chromium/Firefox/WebKit, plus E2E on relevant PRs, a schedule, or the `e2e` label.

---

## Storybook Stories (`client/src/stories/`)

| Story         | Path                                 |
| ------------- | ------------------------------------ |
| `ThemeToggle` | `ThemeToggle.stories.tsx`            |
| `SignUpForm`  | `auth/SignUp/SignUpForm.stories.tsx` |
| `Header`      | `Layout/Header/Header.stories.tsx`   |
| `Navbar`      | `Layout/Header/Navbar.stories.tsx`   |
| `Sidebar`     | `Layout/Header/Sidebar.stories.tsx`  |
| `Page`        | `Layout/Page.stories.tsx`            |

---

## Key Data Flow

```
Browser → Cloudflare Worker (client) → API calls → Cloudflare Worker (server) → Prisma → Neon PostgreSQL
                               ↑                            ↑
                         TanStack Router              Hono + tRPC
                         React Query                  Better-Auth
                         Tailwind v4                  Zod validation
```

- Dev: Vite proxy forwards `/api/*` to `localhost:8787`
- Prod: `www.zemonie.site` → client worker, `api.zemonie.site` → server worker
- Auth session cookies shared cross-subdomain
- Cron job pings server every 15 min (production) to keep DB warm; daily cron processes recurring budgets and transactions
