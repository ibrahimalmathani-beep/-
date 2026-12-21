# Sahab Piece-Rate Tailoring System — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Sahab's Arabic, mobile-first web system where piece-rate tailors log daily output, supervisors approve it into an immutable ledger, and withdrawals, damages, fines, settlements, vouchers, decisions and monthly reports flow with WhatsApp + in-app notifications.

**Architecture:** One Next.js (App Router, TypeScript) app holds the UI and a domain layer of plain service functions (`src/server/services/*`) that take an `Actor`, check permissions, and write to PostgreSQL via Prisma inside transactions. Balances are never stored: they are sums over an append-only `LedgerEntry` table. A separate long-running Node worker (same repo) owns the WhatsApp (Baileys/QR) connection, drains a DB-backed outbox, renders PDFs on demand, and runs the monthly-report schedule. Server actions in the UI are thin wrappers over services.

**Tech Stack:** Next.js 15 + React 19 + TypeScript (strict), Tailwind CSS 4 (RTL), Prisma 6 + PostgreSQL 16, Vitest 3, Playwright (PDF rendering + e2e), `@whiskeysockets/baileys`, `qrcode`, `node-cron`, `exceljs`, `bcryptjs`, `zod`. Docker Compose for deployment. Pin exact versions in the lockfile at install time.

**Spec:** `docs/superpowers/specs/2026-12-21-sahab-tailoring-system-design.md` (Arabic). Read it before any task; section numbers below (§N) refer to it.

## Global Constraints

- UI is Arabic only, `dir="rtl"`, `lang="ar"`, font **Gamila Arabic** from `assets/fonts/GamilaArabic-{Light,Regular,Medium,Bold}.ttf` (weights 300/400/500/700). Mobile-first; primary tap targets ≥ 48px tall.
- Money is stored as integer **halalas** (`Int`, 1 SAR = 100). Never use floats for money.
- Display digits are Western `0-9` with thousands separators (`4,155.00 ر.س`); inputs accept both Western and Arabic-Indic digits (`٠-٩`) and normalize. (Planner's call on spec §11 "الأرقام المعتادة في السوق".)
- All "day" and "month" boundaries are **Asia/Riyadh** (UTC+3, no DST).
- Nothing financial is ever deleted or updated in place: `LedgerEntry` and `Voucher` amounts are immutable; corrections are `REVERSAL` entries (§5).
- Every mutating service writes one `AuditLog` row in the same transaction (actor, action, entity, entityId, JSON data).
- Permissions are per user, granted by whoever holds `users.manage` (§2). Permission strings, exactly: `production.submit`, `production.review`, `items.manage`, `damage.record`, `fine.record`, `decision.issue`, `withdrawal.request`, `withdrawal.approve`, `withdrawal.approve_overdraft`, `settlement.perform`, `vouchers.view_all`, `reports.view`, `users.manage`, `settings.manage`.
- Role templates (applied on create, then freely editable): tailor = `production.submit, withdrawal.request`; supervisor = `production.review, items.manage, damage.record, fine.record, decision.issue, withdrawal.approve`; manager = all.
- Voucher numbers: `ص-000001` (payment/withdrawal), `خ-000001` (deduction: fine or damage), `ت-000001` (settlement); 6-digit zero-padded, per-type sequence, gapless under concurrency, never reused.
- Phones are stored normalized as `9665XXXXXXXX` (12 digits). Accept `05XXXXXXXX`, `5XXXXXXXX`, `+9665…`, `009665…`, with spaces/dashes and Arabic-Indic digits.
- The app must work fully when WhatsApp is disconnected: notifications always land in-app; WhatsApp messages wait in the outbox.
- WhatsApp outbox pacing (planner's values): ≥ 4 s between sends; retry delays 1 min, 5 min, 15 min, 1 h, 6 h; after the 5th failure status `FAILED`.
- Errors from services are `DomainError` with a stable `code`; the UI maps codes to Arabic messages.

## Review Focus

1. **Two supervisors review the same entry at the same moment** → exactly one review wins, the other gets `ALREADY_REVIEWED`, the ledger has one entry. (Test in Task 7.)
2. **Balance changes between a withdrawal request and its approval** (a fine lands in between) → the overdraft rule is re-evaluated at approval time against the *current* balance, not the request-time one. (Test in Task 10.)
3. **WhatsApp disconnected or the number banned** → submitting/approving still succeeds, in-app notifications exist, outbox rows stay `PENDING`, and holders of `settings.manage` get one in-app alert per disconnect. (Tests in Tasks 6 and 14.)
4. **Arabic-Indic digits and messy phone formats** (`٠٥٥ ١٢٣ ٤٥٦٧`, quantity `١٢`) → normalized, not rejected. (Tests in Task 2, used by Tasks 4 and 7.)
5. **Entries near midnight / month end in Riyadh** (e.g. `2026-11-30T21:30Z` is Dec 1 in Riyadh) → counted in the Riyadh day/month. (Tests in Tasks 2 and 13.)

---

## File Structure

```
prisma/schema.prisma                 # all models
prisma/migrations/                   # incl. raw-SQL partial unique index
prisma/seed.ts                       # first manager from env
src/lib/digits.ts                    # digit + phone normalization
src/lib/money.ts                     # halalas parse/format
src/lib/time.ts                      # Riyadh day/month helpers
src/lib/tafqeet.ts                   # amount → Arabic words
src/server/db.ts                     # Prisma client singleton
src/server/errors.ts                 # DomainError
src/server/permissions.ts            # Permission type, templates, assertCan
src/server/audit.ts                  # writeAudit(tx, …)
src/server/auth/                     # password, session, getActor
src/server/services/users.ts
src/server/services/items.ts
src/server/services/ledger.ts
src/server/services/production.ts
src/server/services/vouchers.ts
src/server/services/deductions.ts    # damage + fines
src/server/services/withdrawals.ts
src/server/services/settlement.ts
src/server/services/decisions.ts
src/server/services/reports.ts       # monthly report data, dashboard, Excel
src/server/notifications/notify.ts   # in-app + outbox fan-out
src/server/notifications/templates.ts
src/server/pdf/render.ts             # HTML → PDF via Chromium
src/server/pdf/templates/            # voucher.ts, monthly-report.ts
src/worker/index.ts                  # worker entry
src/worker/channel.ts                # MessageChannel interface + Baileys impl
src/worker/outbox.ts                 # processOutbox()
src/worker/schedule.ts               # monthly cron
src/app/(auth)/login/…               # pages
src/app/(app)/…                      # tailor / supervisor / manager pages
tests/helpers/db.ts                  # reset DB, factories
tests/unit/*.test.ts                 # pure functions
tests/services/*.test.ts             # DB-backed service tests
e2e/*.spec.ts                        # Playwright flows
docker-compose.yml, Dockerfile, .env.example, README.md
```

---

### Task 1: Project scaffold

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `vitest.config.ts`, `docker-compose.dev.yml`, `.env.example`, `.gitignore`, `tests/unit/smoke.test.ts`

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `start`, `test` (vitest run), `test:e2e` (playwright), `db:migrate`, `db:seed`, `worker` (tsx src/worker/index.ts). Env vars: `DATABASE_URL`, `TEST_DATABASE_URL`, `SESSION_SECRET`, `STORAGE_DIR`, `APP_URL`, `SEED_ADMIN_PHONE`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME`.

- [ ] **Step 1:** Create the Next.js app (TypeScript strict, App Router, `src/`, Tailwind 4, ESLint). Load Gamila via `next/font/local` from `assets/fonts/` with weights 300/400/500/700 as CSS variable `--font-gamila`; `<html lang="ar" dir="rtl">`; body uses the variable.
- [ ] **Step 2:** Add `docker-compose.dev.yml` with `postgres:16` on 5432 and DBs `sahab` and `sahab_test`. Vitest config: `fileParallelism: false`, env `DATABASE_URL=TEST_DATABASE_URL`.
- [ ] **Step 3:** Write `tests/unit/smoke.test.ts` asserting `1 + 1 === 2`; run `npm test` → PASS. Run `npm run build` → succeeds.
- [ ] **Step 4:** Commit `chore: scaffold Next.js app with RTL Arabic font and test setup`.

---

### Task 2: Pure utilities (digits, phone, money, Riyadh time, tafqeet)

**Files:**
- Create: `src/lib/digits.ts`, `src/lib/money.ts`, `src/lib/time.ts`, `src/lib/tafqeet.ts`
- Test: `tests/unit/digits.test.ts`, `tests/unit/money.test.ts`, `tests/unit/time.test.ts`, `tests/unit/tafqeet.test.ts`

**Interfaces:**
- Produces:
  - `normalizeDigits(s: string): string` — maps `٠-٩` and `۰-۹` to `0-9`.
  - `normalizePhone(input: string): string | null` — returns `9665XXXXXXXX` or `null`.
  - `parseQuantity(input: string | number): number | null` — positive integer or null.
  - `parseSar(input: string): number | null` — SAR string → halalas (max 2 decimals).
  - `formatSar(halalas: number): string` — `"4,155.00 ر.س"`; negatives as `"-800.00 ر.س"`.
  - `riyadhDayKey(d: Date): string` (`YYYY-MM-DD`), `riyadhMonthKey(d: Date): string` (`YYYY-MM`), `riyadhMonthRange(month: string): { start: Date; end: Date }` (UTC instants, end exclusive), `riyadhToday(): string`, `isWithinLastDays(dayKey: string, n: number, now?: Date): boolean` (today counts as day 0; n=3 allows today and the 3 previous days).
  - `amountToArabicWords(halalas: number): string`.

- [ ] **Step 1: Write failing tests**

```ts
expect(normalizePhone('٠٥٥ ١٢٣ ٤٥٦٧')).toBe('966551234567')
expect(normalizePhone('+966 55-123-4567')).toBe('966551234567')
expect(normalizePhone('00966551234567')).toBe('966551234567')
expect(normalizePhone('551234567')).toBe('966551234567')
expect(normalizePhone('0451234567')).toBeNull()   // not a mobile
expect(parseQuantity('١٢')).toBe(12)
expect(parseQuantity('0')).toBeNull()
expect(parseQuantity('2.5')).toBeNull()
expect(parseSar('15')).toBe(1500)
expect(parseSar('١٥٫٥')).toBe(1550)             // Arabic decimal separator
expect(parseSar('1.234')).toBeNull()
expect(formatSar(415500)).toBe('4,155.00 ر.س')
expect(formatSar(-80000)).toBe('-800.00 ر.س')
expect(riyadhDayKey(new Date('2026-11-30T21:30:00Z'))).toBe('2026-12-01')
expect(riyadhMonthKey(new Date('2026-11-30T21:30:00Z'))).toBe('2026-12')
expect(riyadhMonthRange('2026-12')).toEqual({ start: new Date('2026-11-30T21:00:00Z'), end: new Date('2026-12-31T21:00:00Z') })
expect(isWithinLastDays('2026-12-18', 3, new Date('2026-12-21T10:00:00Z'))).toBe(true)
expect(isWithinLastDays('2026-12-17', 3, new Date('2026-12-21T10:00:00Z'))).toBe(false)
expect(isWithinLastDays('2026-12-22', 3, new Date('2026-12-21T10:00:00Z'))).toBe(false)
expect(amountToArabicWords(100)).toBe('ريال واحد')
expect(amountToArabicWords(200)).toBe('ريالان')
expect(amountToArabicWords(500)).toBe('خمسة ريالات')
expect(amountToArabicWords(1100)).toBe('أحد عشر ريالًا')
expect(amountToArabicWords(1500)).toBe('خمسة عشر ريالًا')
expect(amountToArabicWords(10000)).toBe('مئة ريال')
expect(amountToArabicWords(200000)).toBe('ألفا ريال')
expect(amountToArabicWords(300000)).toBe('ثلاثة آلاف ريال')
expect(amountToArabicWords(415500)).toBe('أربعة آلاف ومئة وخمسة وخمسون ريالًا')
expect(amountToArabicWords(200050)).toBe('ألفا ريال وخمسون هللة')
expect(amountToArabicWords(100000000)).toBe('مليون ريال')
```

- [ ] **Step 2:** Run `npx vitest run tests/unit` → FAIL (modules missing).
- [ ] **Step 3:** Implement. Tafqeet rules: groups of three (units, thousands, millions); counted-noun form by the riyal integer part's last two digits — 1 → `ريال واحد`, 2 → `ريالان`, 3–10 → `ريالات`, 11–99 → `ريالًا`, 0 or ≥100 with last two digits 0 → `ريال`, otherwise by last two digits; thousands: 1 `ألف`, 2 `ألفا`, 3–10 `آلاف`, else `ألفًا`; hundreds `مئة/مئتان/ثلاثمئة…تسعمئة`; ones before tens joined with `و`; halalas appended as `و<words> هللة` using the same number words (no counted-noun inflection beyond `هللة`).
- [ ] **Step 4:** Run → PASS. Commit `feat: digit, phone, money, Riyadh time and tafqeet utilities`.

---

### Task 3: Database schema and test harness

**Files:**
- Create: `prisma/schema.prisma`, `prisma/migrations/*`, `src/server/db.ts`, `src/server/errors.ts`, `src/server/audit.ts`, `tests/helpers/db.ts`, `tests/setup/global.ts`
- Test: `tests/services/schema.test.ts`

**Interfaces:**
- Produces Prisma models (field names are binding for later tasks):
  - `User { id, name, phone @unique, passwordHash, roleLabel: RoleLabel(TAILOR|SUPERVISOR|MANAGER), permissions String[], active Boolean @default(true), mustChangePassword Boolean, whatsappEnabled Boolean @default(true), createdAt }`
  - `Session { id, tokenHash @unique, userId, expiresAt, createdAt }`
  - `Item { id, name @unique, priceHalalas Int, active Boolean @default(true), createdAt }`
  - `ProductionEntry { id, tailorId, dayKey String, status: ProductionStatus(PENDING|APPROVED|ADJUSTED|REJECTED|CANCELLED), note String?, reviewerId String?, reviewNote String?, reviewedAt DateTime?, createdAt, lines ProductionLine[] }`
  - `ProductionLine { id, entryId, itemId String?, itemName String, qtySubmitted Int, qtyApproved Int?, unitPriceHalalas Int? }`
  - `LedgerEntry { id, tailorId, type: LedgerType(PRODUCTION|DAMAGE|FINE|WITHDRAWAL|SETTLEMENT|REVERSAL), pieces Int, amountHalalas Int, itemId String?, itemName String?, note String?, productionEntryId String?, withdrawalId String?, reversalOfId String? @unique, createdById, createdAt }`
  - `Voucher { id, type: VoucherType(PAYMENT|DEDUCTION|SETTLEMENT), number String @unique, tailorId, amountHalalas Int, description String, approvedById, ledgerEntryId @unique, balanceAfterHalalas Int, cancelled Boolean @default(false), pdfPath String?, createdAt }`
  - `Counter { key String @id, value Int }`
  - `WithdrawalRequest { id, tailorId, amountHalalas Int, reason String?, status: WithdrawalStatus(PENDING|APPROVED|REJECTED), availableAtRequestHalalas Int, overdraftAtRequest Boolean, onBehalfById String?, decidedById String?, decisionNote String?, decidedAt DateTime?, createdAt }` + raw-SQL partial unique index `one_pending_withdrawal_per_tailor ON "WithdrawalRequest"("tailorId") WHERE status = 'PENDING'`.
  - `Decision { id, title, body, scope: DecisionScope(ALL|SPECIFIC), issuedById, archived Boolean @default(false), createdAt, recipients DecisionRecipient[] }`, `DecisionRecipient { decisionId, userId, readAt DateTime?, @@id([decisionId, userId]) }`
  - `Notification { id, userId, event String, title String, body String, link String?, readAt DateTime?, createdAt }`
  - `OutboxMessage { id, userId, phone, text, voucherId String?, monthlyReportId String?, status: OutboxStatus(PENDING|SENT|FAILED), attempts Int @default(0), nextAttemptAt DateTime, lastError String?, sentAt DateTime?, createdAt }`
  - `MonthlyReport { id, tailorId, month String, pdfPath String?, sentAt DateTime?, createdAt, @@unique([tailorId, month]) }`
  - `Setting { key String @id, value Json }`
  - `WhatsAppState { id Int @id @default(1), status String, qr String?, updatedAt }` and `WhatsAppAuth { key String @id, value Json }` (Baileys auth store)
  - `AuditLog { id, actorId String?, action String, entity String, entityId String, data Json, createdAt }`
- `class DomainError extends Error { code: ErrorCode }`; `type ErrorCode = 'FORBIDDEN' | 'VALIDATION' | 'NOT_FOUND' | 'ALREADY_REVIEWED' | 'DATE_OUT_OF_RANGE' | 'PENDING_WITHDRAWAL_EXISTS' | 'OVERDRAFT_REQUIRES_PERMISSION' | 'NOTHING_TO_SETTLE' | 'ALREADY_REVERSED' | 'LAST_ADMIN' | 'INVALID_CREDENTIALS'`.
- `writeAudit(tx: Prisma.TransactionClient, a: { actorId: string | null; action: string; entity: string; entityId: string; data?: unknown }): Promise<void>`
- Test helpers: `resetDb(): Promise<void>` (TRUNCATE all tables CASCADE), `makeUser(opts?: { role?: RoleLabel; permissions?: Permission[]; name?: string }): Promise<User>`, `makeItem(name?: string, priceHalalas?: number): Promise<Item>`, `actorOf(user: User): Actor`.

- [ ] **Step 1: Write failing test** `tests/services/schema.test.ts`: creating two `PENDING` withdrawals for one tailor throws a unique-violation (`P2002`); a `PENDING` + an `APPROVED` for the same tailor succeeds; creating two `LedgerEntry` rows with the same `reversalOfId` throws.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Write the schema, run `prisma migrate dev --name init`, add a second migration with the partial index SQL. Global setup runs `prisma migrate reset --force --skip-seed` against `TEST_DATABASE_URL`; each service test file calls `resetDb()` in `beforeEach`.
- [ ] **Step 4:** Run → PASS. Commit `feat: database schema, domain errors, audit helper and test harness`.

---

### Task 4: Permissions, users and authentication

**Files:**
- Create: `src/server/permissions.ts`, `src/server/services/users.ts`, `src/server/auth/password.ts`, `src/server/auth/session.ts`, `src/server/auth/actor.ts`, `prisma/seed.ts`
- Test: `tests/unit/permissions.test.ts`, `tests/services/users.test.ts`

**Interfaces:**
- Consumes: Task 2 `normalizePhone`; Task 3 models, `DomainError`, `writeAudit`.
- Produces:
  - `type Permission` (union of the 14 strings); `ALL_PERMISSIONS: Permission[]`; `ROLE_TEMPLATES: Record<RoleLabel, Permission[]>`
  - `type Actor = { id: string; name: string; permissions: Permission[] }`
  - `can(actor: Actor, p: Permission): boolean`; `assertCan(actor: Actor, p: Permission): void` (throws `FORBIDDEN`)
  - `createUser(actor, input: { name: string; phone: string; roleLabel: RoleLabel; tempPassword: string; permissions?: Permission[] }): Promise<User>` — permissions default to the role template; `mustChangePassword = true`.
  - `updateUser(actor, userId, patch: { name?; phone?; roleLabel?; permissions?; active?; whatsappEnabled? }): Promise<User>`
  - `resetPassword(actor, userId, tempPassword): Promise<void>`
  - `changeOwnPassword(userId, current, next): Promise<void>` (clears `mustChangePassword`)
  - `listUsers(actor, filter?: { role?: RoleLabel; active?: boolean }): Promise<User[]>`
  - `usersWithPermission(p: Permission, tx?): Promise<User[]>` (active only)
  - `login(phone: string, password: string): Promise<{ token: string; user: User }>`; `logout(token)`; `getActorFromToken(token): Promise<Actor | null>` (null for expired/inactive). Session cookie `sahab_session`, httpOnly, 30-day expiry; only the SHA-256 of the token is stored.
  - `getActor(): Promise<Actor>` (reads cookie in server components/actions; redirects to `/login` if none).

- [ ] **Step 1: Write failing tests:**
  - `assertCan` throws `FORBIDDEN` for a missing permission.
  - `createUser` by a non-`users.manage` actor → `FORBIDDEN`; by a manager with phone `٠٥٥١٢٣٤٥٦٧` stores `966551234567` and the tailor template permissions; duplicate phone → `VALIDATION`; invalid phone → `VALIDATION`.
  - `updateUser` removing `users.manage` from (or deactivating) the last active user who has it → `LAST_ADMIN`; succeeds when another active manager exists.
  - `login` with right phone in any accepted format → token; wrong password or inactive user → `INVALID_CREDENTIALS`; `getActorFromToken` after `logout` → null.
  - Each mutation writes an `AuditLog` row.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement (bcryptjs cost 10). Seed creates the first manager from `SEED_ADMIN_*` with all permissions if no user has `users.manage`.
- [ ] **Step 4:** Run → PASS. Commit `feat: per-user permissions, user management and phone/password auth`.

---

### Task 5: Items catalog

**Files:**
- Create: `src/server/services/items.ts`
- Test: `tests/services/items.test.ts`

**Interfaces:**
- Produces: `listItems(opts?: { includeInactive?: boolean }): Promise<Item[]>`; `createItem(actor, { name, priceHalalas }): Promise<Item>`; `updateItem(actor, id, { name?, priceHalalas?, active? }): Promise<Item>` — all writes require `items.manage`.

- [ ] **Step 1: Write failing tests:** create requires `items.manage`; trimmed name; duplicate name → `VALIDATION`; price ≤ 0 → `VALIDATION`; `listItems()` hides inactive; changing price does not change any existing `ProductionLine.unitPriceHalalas` (create a line referencing the item first).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement with audit. **Step 4:** Run → PASS. Commit `feat: items catalog with supervisor-set piece prices`.

---

### Task 6: Notifications core (in-app + WhatsApp outbox)

**Files:**
- Create: `src/server/notifications/notify.ts`, `src/server/notifications/templates.ts`
- Test: `tests/services/notify.test.ts`

**Interfaces:**
- Consumes: `usersWithPermission`.
- Produces:
  - `type NotificationEvent = 'production.submitted' | 'production.approved' | 'production.adjusted' | 'production.rejected' | 'withdrawal.requested' | 'withdrawal.overdraft_requested' | 'withdrawal.approved' | 'withdrawal.rejected' | 'damage.recorded' | 'fine.recorded' | 'decision.issued' | 'ledger.reversed' | 'settlement.done' | 'monthly_report.ready' | 'monthly_summary.ready' | 'whatsapp.disconnected'`
  - `render(event, data): { title: string; body: string; link?: string }` in `templates.ts`. Arabic, short, and must include every number in `data` that the event carries (item names, qty before/after, amounts via `formatSar`, balance after, actor name).
  - `notify(tx, event, data, recipients: { userIds?: string[]; permission?: Permission; excludeUserIds?: string[] }, attach?: { voucherId?: string; monthlyReportId?: string }): Promise<void>` — de-duplicates recipients; for each creates a `Notification`; if `user.whatsappEnabled` and event ≠ `whatsapp.disconnected`, creates an `OutboxMessage` (`PENDING`, `nextAttemptAt = now`) with `text = title + '\n' + body (+ '\n' + APP_URL + link)`.
  - `listNotifications(actor, { unreadOnly? }): Promise<Notification[]>`; `markNotificationsRead(actor, ids: string[] | 'all'): Promise<void>`

- [ ] **Step 1: Write failing tests:** permission-based fan-out reaches every active holder and no one else; a user with `whatsappEnabled=false` gets a `Notification` but no `OutboxMessage`; recipients given by both id and permission get one row each; `render('production.adjusted', { itemName:'ثوب', before:10, after:8, … })` body contains `10` and `8`; `markNotificationsRead` cannot mark another user's rows.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: in-app notifications and WhatsApp outbox fan-out`.

---

### Task 7: Ledger and production review

**Files:**
- Create: `src/server/services/ledger.ts`, `src/server/services/production.ts`
- Test: `tests/services/ledger.test.ts`, `tests/services/production.test.ts`

**Interfaces:**
- Consumes: Tasks 2–6.
- Produces (ledger):
  - `postEntry(tx, e: { tailorId; type: LedgerType; pieces: number; amountHalalas: number; createdById; itemId?; itemName?; note?; productionEntryId?; withdrawalId?; reversalOfId? }): Promise<LedgerEntry>`
  - `getBalance(tailorId, tx?): Promise<{ pieces: number; amountHalalas: number; piecesSinceSettlement: number }>` — `pieces` = all-time sum (stays visible after settlement, §6), `amountHalalas` = net due.
  - `getStatement(actor, tailorId, opts?: { from?: Date; to?: Date; sinceLastSettlement?: boolean }): Promise<{ entries: (LedgerEntry & { runningHalalas: number; reversed: boolean })[]; opening: number; closing: number }>` — tailors may read only their own; others need `reports.view`. Default `sinceLastSettlement: true`.
  - `reverseEntry(actor, entryId, reason: string): Promise<LedgerEntry>` — reason required; permission by original type: PRODUCTION→`production.review`, DAMAGE→`damage.record`, FINE→`fine.record`, WITHDRAWAL→`withdrawal.approve`, SETTLEMENT→`settlement.perform`; REVERSAL entries cannot be reversed (`VALIDATION`); second reversal → `ALREADY_REVERSED`; if a `Voucher` is linked set `cancelled = true`; notifies tailor `ledger.reversed`.
- Produces (production):
  - `submitProduction(actor, { dayKey?: string; note?: string; lines: { itemId?: string; itemName?: string; qty: string | number }[] }): Promise<ProductionEntry>` — requires `production.submit`; `dayKey` defaults to `riyadhToday()`, must satisfy `isWithinLastDays(dayKey, 3)` else `DATE_OUT_OF_RANGE`; ≥ 1 line; each line has an active `itemId` or a non-empty `itemName`; qty via `parseQuantity`. Notifies `production.review` holders with `production.submitted`.
  - `cancelProduction(actor, entryId)` — own `PENDING` only.
  - `reviewProduction(actor, entryId, decision: { action: 'approve'; lines: { lineId: string; qtyApproved: number; unitPriceHalalas: number; addToCatalog?: boolean }[]; reason?: string } | { action: 'reject'; reason: string }): Promise<ProductionEntry>` — requires `production.review`. Atomic claim: `updateMany({ where: { id, status: 'PENDING' } })`; count 0 → `ALREADY_REVIEWED`. Every line needs `unitPriceHalalas > 0` and `qtyApproved ≥ 0`. Status `ADJUSTED` if any `qtyApproved ≠ qtySubmitted` (then `reason` required → else `VALIDATION`), otherwise `APPROVED`. One `PRODUCTION` ledger entry per line with `qtyApproved > 0`: pieces = qty, amount = qty × price. `addToCatalog` on a free-text line creates the `Item`. Reject: `reason` required, no ledger rows. Notifies the tailor (`approved` / `adjusted` with before/after per line / `rejected` with reason) including balance after.
  - `listPendingProduction(actor): Promise<…>` oldest first; `listMyProduction(actor, opts)`.

- [ ] **Step 1: Write failing tests (key cases):**
  - Approve 10 × 15.00 → ledger pieces 10, amount 15000; `getBalance` = `{ pieces: 10, amountHalalas: 15000 }`; tailor got one `production.approved` notification.
  - Adjust 10 → 8 without reason → `VALIDATION`; with reason → status `ADJUSTED`, ledger pieces 8.
  - **Concurrent review:** `Promise.allSettled([review(sup1), review(sup2)])` → one fulfilled, one rejected with `ALREADY_REVIEWED`; exactly one ledger entry.
  - `dayKey` 4 days back → `DATE_OUT_OF_RANGE`; qty `'١٢'` accepted as 12.
  - Tailor cancels own pending; cannot cancel another's (`FORBIDDEN`) or a reviewed one (`VALIDATION`).
  - Reverse a production entry → balance back to 0; reverse again → `ALREADY_REVERSED`.
  - Tailor calling `getStatement` for another tailor → `FORBIDDEN`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: append-only ledger and production submit/review flow`.

---

### Task 8: Vouchers and PDF rendering

**Files:**
- Create: `src/server/services/vouchers.ts`, `src/server/pdf/render.ts`, `src/server/pdf/templates/voucher.ts`, `src/server/pdf/templates/base.ts`, `public/brand/logo.svg` (placeholder: the word «سحاب» in Gamila Bold; replaced by the logo project)
- Test: `tests/services/vouchers.test.ts`, `tests/unit/voucher-template.test.ts`

**Interfaces:**
- Produces:
  - `issueVoucher(tx, { type: VoucherType; tailorId; amountHalalas; description; approvedById; ledgerEntryId }): Promise<Voucher>` — number from `Counter` key `voucher:<TYPE>` incremented inside `tx`; prefix map `PAYMENT→ص`, `DEDUCTION→خ`, `SETTLEMENT→ت`; stores `balanceAfterHalalas` from `getBalance(tailorId, tx)`.
  - `renderPdf(html: string): Promise<Buffer>` — Playwright Chromium, A5 portrait, fonts embedded as base64 `@font-face`.
  - `voucherHtml(v: Voucher & { tailorName; approverName }): string` — shows number, Riyadh date, tailor, amount (`formatSar`) and `amountToArabicWords` + ` فقط لا غير`, description, approver, balance after; a red «ملغى» stamp when `cancelled`.
  - `ensureVoucherPdf(voucherId): Promise<string>` — renders once to `STORAGE_DIR/vouchers/<number>.pdf`, re-renders if `cancelled` changed after render (store a `-cancelled` suffix file), returns path.
  - `getVoucher(actor, id)` / `listVouchers(actor, { tailorId? })` — tailors see own; others need `vouchers.view_all`.

- [ ] **Step 1: Write failing tests:** 20 concurrent `issueVoucher(PAYMENT)` calls in separate transactions yield numbers `ص-000001`…`ص-000020` with no gaps or duplicates; DEDUCTION sequence starts independently at `خ-000001`; `voucherHtml` contains `'أربعة آلاف ومئة وخمسة وخمسون ريالًا فقط لا غير'` for 415500 and contains `ملغى` only when cancelled; `ensureVoucherPdf` writes a file starting with `%PDF`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: gapless voucher numbering and Arabic PDF vouchers`.

---

### Task 9: Damages and fines

**Files:**
- Create: `src/server/services/deductions.ts`
- Test: `tests/services/deductions.test.ts`

**Interfaces:**
- Produces:
  - `recordDamage(actor, { tailorId; itemId: string; qty: string | number; unitPriceHalalas?: number; note?: string }): Promise<{ entry: LedgerEntry; voucher: Voucher }>` — requires `damage.record`; price defaults to the item's current price; ledger `DAMAGE` with pieces `-qty`, amount `-(qty × price)`; `DEDUCTION` voucher; notifies tailor `damage.recorded` with voucher attached.
  - `recordFine(actor, { tailorId; amountHalalas: number; reason: string }): Promise<{ entry; voucher }>` — requires `fine.record`; reason required; ledger `FINE` pieces 0, amount `-amount`; `DEDUCTION` voucher; notifies `fine.recorded` with voucher.

- [ ] **Step 1: Write failing tests:** balance 6300.00 (420 × 15) → damage 3 → pieces 417, amount 6255.00; fine 100.00 → 6155.00; fine without reason → `VALIDATION`; target user without `production.submit` (not a tailor) → `VALIDATION`; voucher `balanceAfterHalalas` equals new balance; tailor has an outbox row with `voucherId` set.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: damage and fine deductions with deduction vouchers`.

---

### Task 10: Withdrawals with overdraft rule

**Files:**
- Create: `src/server/services/withdrawals.ts`
- Test: `tests/services/withdrawals.test.ts`

**Interfaces:**
- Produces:
  - `requestWithdrawal(actor, { amount: string; reason?: string; tailorId?: string }): Promise<WithdrawalRequest>` — self-request needs `withdrawal.request`; `tailorId` of another user (on-behalf, §15) needs `withdrawal.approve` and sets `onBehalfById`. Amount via `parseSar` > 0. Existing `PENDING` → `PENDING_WITHDRAWAL_EXISTS` (catch `P2002`). Stores `availableAtRequestHalalas` and `overdraftAtRequest = amount > available`. Notifies: normal → `withdrawal.approve` holders (`withdrawal.requested`); overdraft → `withdrawal.approve` **and** `withdrawal.approve_overdraft` holders (`withdrawal.overdraft_requested` with available / requested / difference).
  - `decideWithdrawal(actor, id, { action: 'approve' | 'reject'; note?: string }): Promise<WithdrawalRequest & { voucher?: Voucher }>` — needs `withdrawal.approve`; atomic claim on `PENDING` (`ALREADY_REVIEWED` otherwise); on approve **recompute** current balance: if `amount > balance` the actor must also have `withdrawal.approve_overdraft` else `OVERDRAFT_REQUIRES_PERMISSION` (request stays `PENDING`). Approve → ledger `WITHDRAWAL` amount `-amount` + `PAYMENT` voucher; notify tailor `withdrawal.approved` with voucher. Reject → `withdrawal.rejected`.
  - `getWithdrawalPreview(actor, id): Promise<{ request; currentBalanceHalalas; overdraftNow: boolean; differenceHalalas: number; actorCanApprove: boolean }>` — feeds the supervisor warning UI.
  - `listWithdrawals(actor, { status? })`.

- [ ] **Step 1: Write failing tests:**
  - Balance 2200.00, request 3000.00 → `overdraftAtRequest = true`; supervisor (no overdraft permission) approve → `OVERDRAFT_REQUIRES_PERMISSION` and status still `PENDING`; manager approve → balance `-800.00`, voucher `ص-000001`.
  - **Balance changes before approval:** request 2000.00 with balance 2200.00 (not overdraft), then a 500.00 fine → supervisor approve → `OVERDRAFT_REQUIRES_PERMISSION`.
  - Second pending request → `PENDING_WITHDRAWAL_EXISTS`; after rejection a new request is allowed.
  - On-behalf by supervisor sets `onBehalfById`; by a tailor for another tailor → `FORBIDDEN`.
  - Negative balance then a 10 × 15.00 production approval → balance `-650.00` (auto-repay, no special code).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: withdrawal requests with overdraft approval and payment vouchers`.

---

### Task 11: Optional settlement

**Files:**
- Create: `src/server/services/settlement.ts`
- Test: `tests/services/settlement.test.ts`

**Interfaces:**
- Produces:
  - `getSettlementPreview(actor, tailorId): Promise<{ netHalalas: number; since: Date | null; totals: Record<LedgerType, { pieces: number; amountHalalas: number }> }>` — requires `settlement.perform`; `since` = last non-reversed `SETTLEMENT` entry time.
  - `settle(actor, tailorId, note?: string): Promise<{ entry; voucher }>` — requires `settlement.perform`; `netHalalas ≤ 0` → `NOTHING_TO_SETTLE`; ledger `SETTLEMENT` amount `-net`; `SETTLEMENT` voucher `ت-…`; notify tailor `settlement.done` with voucher.

- [ ] **Step 1: Write failing tests:** net 4155.00 → settle → amount 0, all-time `pieces` unchanged, voucher `ت-000001`; settle at 0 or negative → `NOTHING_TO_SETTLE`; `getStatement` default (since last settlement) starts after the settlement; reversing the settlement restores 4155.00 and the next preview's `since` goes back to the earlier settlement (or null).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: optional tailor settlement with settlement vouchers`.

---

### Task 12: Administrative decisions

**Files:**
- Create: `src/server/services/decisions.ts`
- Test: `tests/services/decisions.test.ts`

**Interfaces:**
- Produces: `issueDecision(actor, { title; body; scope: DecisionScope; userIds?: string[] }): Promise<Decision>` (requires `decision.issue`; ALL → every active user with `production.submit` at issue time; SPECIFIC needs ≥ 1 id); `listMyDecisions(actor)`; `markDecisionRead(actor, decisionId)` (sets `readAt` once, first open only); `listDecisions(actor, { includeArchived? })` with per-recipient read status (requires `decision.issue`); `archiveDecision(actor, id)`.

- [ ] **Step 1: Write failing tests:** ALL reaches all 3 tailors and not supervisors; SPECIFIC reaches only listed; a tailor added after issue doesn't see an ALL decision; `markDecisionRead` twice keeps the first `readAt`; archived disappears from `listMyDecisions` but remains in the DB; each recipient gets `decision.issued`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: general and targeted administrative decisions with read tracking`.

---

### Task 13: Reports — monthly data, dashboard, Excel

**Files:**
- Create: `src/server/services/reports.ts`, `src/server/pdf/templates/monthly-report.ts`
- Test: `tests/services/reports.test.ts`

**Interfaces:**
- Produces:
  - `getMonthlyReportData(tailorId, month: string): Promise<{ month; tailorName; openingHalalas; closingHalalas; byItem: { itemName; pieces; amountHalalas }[]; damages: { pieces; amountHalalas }; finesHalalas; withdrawalsHalalas; settlementsHalalas; reversalsHalalas }>` — uses `riyadhMonthRange`.
  - `generateMonthlyReport(tailorId, month, { send: boolean }): Promise<MonthlyReport>` — idempotent by `(tailorId, month)`; renders PDF to `STORAGE_DIR/reports/<month>/<tailorId>.pdf`; if `send` and not yet `sentAt`, notifies tailor `monthly_report.ready` with `monthlyReportId`.
  - `runMonthlyReports(month: string, { manual?: boolean; actor? }): Promise<number>` — all active tailors; when not manual, skipped if `Setting monthlyReportAutoSend` is `false` (default true); notifies `reports.view` holders `monthly_summary.ready`.
  - `exportMonthlySummaryXlsx(actor, month): Promise<Buffer>` and `exportStatementXlsx(actor, tailorId, opts): Promise<Buffer>` — require `reports.view` (statement: own for tailors). Sheet direction RTL.
  - `getDashboard(actor): Promise<{ todayApprovedPieces; monthApprovedPieces; totalPositiveDueHalalas; negativeBalances: { tailorId; name; amountHalalas }[]; pendingProduction: number; pendingWithdrawals: number }>` — requires `reports.view`.

- [ ] **Step 1: Write failing tests:** a production entry with ledger `createdAt = 2026-11-30T21:30Z` counts in month `2026-12`, not `2026-11`; opening(Dec) = closing(Nov); `generateMonthlyReport` twice creates one row and one outbox message; auto-send off → `runMonthlyReports(m)` returns 0 but `{ manual: true }` still sends; xlsx buffer reopens with exceljs and has one row per tailor; dashboard lists a tailor at `-800.00` under `negativeBalances`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: monthly reports, manager dashboard and Excel exports`.

---

### Task 14: WhatsApp worker (QR link, outbox, schedule)

**Files:**
- Create: `src/worker/index.ts`, `src/worker/channel.ts`, `src/worker/baileys-channel.ts`, `src/worker/outbox.ts`, `src/worker/schedule.ts`, `src/server/services/whatsapp.ts`
- Test: `tests/services/outbox.test.ts`, `tests/services/whatsapp-state.test.ts`

**Interfaces:**
- Produces:
  - `interface MessageChannel { isReady(): boolean; sendText(phone: string, text: string): Promise<void>; sendDocument(phone: string, file: Buffer, fileName: string, caption: string): Promise<void> }` — the seam for a future official WhatsApp Business API implementation.
  - `processOutbox(channel: MessageChannel, opts?: { now?: Date; gapMs?: number; limit?: number }): Promise<{ sent: number; failed: number }>` — when `!isReady()` does nothing; picks `PENDING` rows with `nextAttemptAt ≤ now` oldest first; attachments via `ensureVoucherPdf` / monthly report path; on error increments `attempts`, sets `nextAttemptAt` per the retry schedule, `FAILED` after the 5th failure; waits `gapMs` (default 4000) between sends.
  - `BaileysChannel` — persists auth in `WhatsAppAuth`, writes `WhatsAppState { status: 'connecting' | 'qr' | 'open' | 'closed' | 'logged_out', qr }`; reconnects on transient close; on transition into `closed`/`logged_out` from `open` calls `notify(…, 'whatsapp.disconnected', …, { permission: 'settings.manage' })` once.
  - `requestRelink(actor)` (requires `settings.manage`; clears auth, sets status `connecting`; worker polls state every 5 s and restarts the socket) and `getWhatsAppState(actor)`.
  - Worker loop: outbox every 10 s; `node-cron` `'0 8 1 * *'` with `timezone: 'Asia/Riyadh'` → `runMonthlyReports(previousMonthKey)`.

- [ ] **Step 1: Write failing tests (with a fake channel):** not ready → 0 sent, rows still `PENDING`; ready → rows `SENT` in creation order, `sendDocument` used when `voucherId` set; channel throwing → `attempts=1`, `nextAttemptAt = now + 1 min`; 5th failure → `FAILED`; the state-transition helper `onConnectionUpdate(prev, next)` creates exactly one in-app `whatsapp.disconnected` notification for an `open → closed` transition and none for `connecting → closed`; it creates no outbox rows.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. Manual check: run `npm run worker`, open the settings page (Task 17), scan the QR, see status `open`.
- [ ] **Step 4:** Run → PASS. Commit `feat: WhatsApp worker with QR linking, paced outbox and monthly schedule`.

---

### Task 15: Tailor UI (PWA)

**Files:**
- Create: `src/app/(auth)/login/page.tsx`, `src/app/(auth)/change-password/page.tsx`, `src/app/(app)/layout.tsx` (header with bell + nav by permission), `src/app/(app)/page.tsx` (home), `src/app/(app)/production/new/page.tsx`, `src/app/(app)/production/page.tsx`, `src/app/(app)/withdrawals/new/page.tsx`, `src/app/(app)/statement/page.tsx`, `src/app/(app)/vouchers/[id]/route.ts` (PDF download), `src/app/(app)/decisions/page.tsx`, `src/app/(app)/notifications/page.tsx`, `src/app/(app)/profile/page.tsx` (WhatsApp opt-out, password), `src/app/actions/*.ts`, `src/app/manifest.ts`, `public/icons/*`, `src/lib/error-messages.ts` (ErrorCode → Arabic)
- Test: `e2e/tailor.spec.ts`

**Interfaces:**
- Consumes: services from Tasks 4–13 only through server actions.
- Home shows: all-time pieces, net due (`formatSar`, red when negative), big «سجّل إنتاج اليوم» button, last 5 notifications. `mustChangePassword` users are redirected to `/change-password` before anything else. Production form: repeatable rows (item select with «صنف جديد» option revealing a name field, qty with numeric keypad `inputMode="numeric"`), date picker limited to today and 3 days back.

- [ ] **Step 1: Write failing e2e:** seed a tailor + item; log in with `٠٥٥١٢٣٤٥٦٧`; forced password change; submit 2 lines (one catalog, one new item); see it «بانتظار المراجعة»; request a withdrawal; see the pending-request state block a second request; page `<html>` has `dir="rtl"`.
- [ ] **Step 2:** Run `npm run test:e2e -- --trace off e2e/tailor.spec.ts` → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: tailor mobile UI and PWA manifest`.

---

### Task 16: Supervisor UI

**Files:**
- Create: `src/app/(app)/review/page.tsx`, `src/app/(app)/review/[id]/page.tsx`, `src/app/(app)/items/page.tsx`, `src/app/(app)/deductions/new/page.tsx`, `src/app/(app)/withdrawals/page.tsx`, `src/app/(app)/withdrawals/[id]/page.tsx`, `src/app/(app)/decisions/manage/page.tsx`, `src/app/(app)/tailors/page.tsx`, `src/app/(app)/tailors/[id]/page.tsx` (balance, statement, reverse action), `src/app/(app)/settle/[tailorId]/page.tsx`
- Test: `e2e/supervisor.spec.ts`

**Interfaces:**
- Review screen: per line qty submitted, editable qty approved, price prefilled from catalog (required for new items, with «أضف للأصناف» toggle); reason field appears when any qty differs; one-tap «قبول الكل» when nothing changed. Withdrawal detail uses `getWithdrawalPreview`: when `overdraftNow`, show the banner «⚠️ الطلب أعلى من الرصيد — المتاح X، المطلوب Y، الفرق Z» and, if `!actorCanApprove`, the text «الاعتماد بيد المدير» with the approve button disabled. Reversal and settlement require a confirmation dialog stating the amount.

- [ ] **Step 1: Write failing e2e:** supervisor adjusts 10 → 8 with reason → tailor's balance page shows 8 pieces; supervisor opens an overdraft withdrawal → sees banner and disabled approve; records a fine → voucher `خ-000001` downloadable as PDF; nav hides «المستخدمون» (no `users.manage`).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: supervisor review, items, deductions, withdrawals and decisions UI`.

---

### Task 17: Manager UI

**Files:**
- Create: `src/app/(app)/dashboard/page.tsx`, `src/app/(app)/users/page.tsx`, `src/app/(app)/users/[id]/page.tsx` (permission checkboxes grouped, template buttons, reset password, active toggle), `src/app/(app)/settings/page.tsx` (WhatsApp status + QR image via `qrcode` + relink, monthly auto-send toggle), `src/app/(app)/reports/page.tsx` (month picker, run/send manually, Excel downloads), `src/app/(app)/audit/page.tsx` (filter by actor/entity/date)
- Test: `e2e/manager.spec.ts`

- [ ] **Step 1: Write failing e2e:** manager creates a supervisor, removes `fine.record`, the supervisor no longer sees «تسجيل غرامة»; approving an overdraft withdrawal shows the tailor negative in red on the dashboard; settings page shows a QR when `WhatsAppState.status='qr'` (seed the row); Excel monthly summary downloads; audit page lists the permission change.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: manager dashboard, users/permissions, settings and reports UI`.

---

### Task 18: Deployment and handover

**Files:**
- Create: `Dockerfile` (multi-stage; runtime based on the official Playwright image so Chromium exists for PDFs), `docker-compose.yml` (services `db` postgres:16 with volume, `web` (migrate deploy then `next start`), `worker`, `backup` running nightly `pg_dump` at 03:00 Riyadh to `./backups` keeping 14 days; shared `storage` volume), `README.md` (Arabic: server requirements, `.env` setup, first run, seed manager, linking WhatsApp via QR, backups/restore, updating)
- Test: `scripts/smoke.sh`

- [ ] **Step 1:** Write `scripts/smoke.sh`: `docker compose up -d --build`, wait for `GET /login` 200, `docker compose exec web npx prisma migrate status` reports up to date, `docker compose ps` shows `worker` running.
- [ ] **Step 2:** Run → FAIL (no Dockerfile). **Step 3:** Implement. **Step 4:** Run → PASS; run `docker compose run --rm backup /backup.sh` and see a `.sql.gz` file. Commit `chore: production Docker Compose with worker and nightly backups`.

---

## Spec coverage check

| Spec § | Task |
|---|---|
| §2 users & per-user permissions, manager creates accounts, phone+password, temp password | 4, 17 |
| §3 items, supervisor-set price, free-text item, price snapshot | 5, 7, 16 |
| §4 daily production, multiple per day, cancel pending, first reviewer wins, before/after | 7, 15, 16 |
| §5 append-only ledger, reversals, statement, pieces + SAR | 7 |
| §6 withdrawals, overdraft banner, manager-only overdraft, one pending, auto-repay | 10, 16 |
| §6 vouchers ص/خ/ت, PDF, Gamila, tafqeet, cancelled stamp | 2, 8 |
| §6 optional settlement | 11, 16 |
| §6 monthly report (auto, toggle, manual, manager summary + Excel) | 13, 14, 17 |
| §7 damages and fines | 9, 16 |
| §8 decisions, read tracking, archive | 12, 15, 16 |
| §9 notification matrix, in-app + WhatsApp, opt-out, queue, disconnect alert, swappable channel | 6, 14 |
| §10 screens for each role, PWA, RTL | 15–17 |
| §11 stack, halalas, Riyadh time, Docker, backups | 1–3, 18 |
| §13 anti-goals (no silent changes, no self-approval, works without WhatsApp, self-service balance) | 3, 7, 6/14, 15 |
| §15 designer defaults (3-day backdate, on-behalf withdrawal, price visible after approval) | 7, 10, 15 |
