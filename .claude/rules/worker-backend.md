---
paths:
  - "**/worker/**"
last_verified: 2026-12-21
verify:
  - path: wecoded-marketplace/worker/src/lib/analytics.ts
    contains: "writeAppEvent"
  - path: wecoded-marketplace/worker/src/lib/admin-filter.ts
    contains: "countedClause"
  - test: wecoded-marketplace/worker/test/analytics-lib.test.ts
  - test: wecoded-marketplace/worker/test/admin-filter.test.ts
  - test: wecoded-marketplace/worker/test/admin-analytics.test.ts
  - path: wecoded-marketplace/.github/workflows/worker-ci.yml
    contains: "typecheck"
---

# Marketplace Worker (Cloudflare)

Install counts, ratings, thumbs and comments, accounts/social, sync hub, privacy analytics. Auto-deploys on push to master; never tell Destin to run `wrangler deploy`. Depth: `wecoded-marketplace/docs/worker-backend.md`; deploy: `docs/build-and-release.md`. SyncHub invariants: `sync-spaces.md`.

## Deploy and config
- Never define a key both in `[vars]` and as a secret: the var silently wins (OAuth breaks). Shared secrets are secrets only, with no placeholder.
- CI order is `migrations apply --remote`, `deploy`, then `secret put`.
- `[env.test]` omits wrapped bindings (`[ai]`, `APP_ANALYTICS`) and inherits nothing: mirror every new DO binding. Mutating `env` in a test never reaches `c.env`; set `[env.test.vars]`.
- `checkRateLimit()` limits NOTHING (no Cache API on `*.workers.dev`). A real limit uses the `EVENT_RATE_LIMITER` binding.
- `/dl` redirects only to this project's GitHub release files, in exact normal form (open-redirect guard: `download-link.test.ts`).
- Non-`HTTPException` errors return JSON `{ok:false, error}` at 500 (`app.onError`).

## Analytics (guards: `analytics-lib`, `admin-filter`, `admin-analytics` tests)
- `blob2` is `device_id_hash`, an HMAC computed on the client; the raw machine id never reaches the Worker. Never log the hash or read it outside `count(DISTINCT)`; `opt_out` carries none. The promise is `AboutPopup.tsx`'s.
- Only `writeAppEvent` (`lib/analytics.ts`) calls `writeDataPoint`. Blob order is the contract: `[kind, deviceIdHash, appVersion, platform, os, country, region, team, milestone]`. Active, new and retention queries read `blob1='heartbeat'` only. Keep the `?.` on the binding.
- An empty OS means a phone; some old phones sent `desktop`/`linux`, so never claim to separate them from Linux computers. Group platforms only through `PLATFORM_EXPR`/`OS_EXPR`/`platformClause`.
- Country and region are read server-side and NEVER cross-tabulated or filtered (fingerprint risk); `/countries` and `/regions` ignore all filters but `days`. The one exception is the owner's `/admin/analytics/day` (counts only).
- Every count uses `countedClause()`: test copies never send, `myDevicesClause()` is the only thing `include_admins=1` bypasses, `cleanupClause()` is always on. Extend a rule, never add a switch. `lib/admin-filter.ts` is the SQL safety boundary (no parameter binding).
- Analytics Engine SQL is a narrow subset (no JOIN, UNION, CTE); see the depth doc before writing a query.
- Admin routes call `requireAdminAuth` (session Bearer or `X-GitHub-PAT`) and `requireAdminAccount(c)` per route, so 401 and 403 stay distinct. `ADMIN_USER_IDS` are bare GitHub numbers, not `github:<id>`.
