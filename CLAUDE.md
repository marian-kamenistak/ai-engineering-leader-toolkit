# eng-leadership-toolkit

## What this is
Remote, authless MCP server for the **mc** stream at `https://www.marian.coach/mcp`
(npm name `ai-engineering-leader-toolkit`). 21 tools (11 from the mentoring data, 10 wave-1 tools each grounded in one published post, one file per tool in `src/tools/`; `search_marian_blog` reads `src/generated/blog-index.json`, rebuilt with `node scripts/build-blog-index.mjs` when the blog changes). The first eleven:
`get_started` (routes a greeting/test/unclear message to the right tool below), salary
calculators, team-lead readiness, benchmarks, mentor/coach chooser, 1:1 playbooks,
first-time-manager guidance, mentoring business case, coaching cost. `GET /mcp/business-case`
is the JSON surface for the marian.coach pricing wizard.

## Stack
- Cloudflare Worker + Durable Object `EngLeadershipToolkit` (`MCP_OBJECT`), `McpAgent` (`agents` ^0.17), streamable HTTP
- TypeScript 6, zod 4, vitest, oxlint/oxfmt, `@posthog/mcp` + `posthog-node`
- wrangler ^4.105, npm
- Routes `marian.coach/mcp*` + `www.` — **owns `/mcp*`**; `mentoring-inquiry-builder` nests under `/mcp/mentoring*`
- Cron `*/15 * * * *` uptime probe

## Run / build / deploy / test
```bash
# dev:    npm run dev
# build:  npm run type-check && npm run lint:fix && npm run format
# test:   npm test                    # vitest (test/business-case.test.ts)
# deploy: set -a && source ~/.env && set +a && npm run deploy
```
CI deploys on every push to `main` (`.github/workflows/deploy.yml`, ops-automation-kit `deploy-worker` + `report-and-register`, which also registers `job.yaml`); local `npm run deploy` still works. Errors go to `error-tail` (`tail_consumers`).

## Sources of truth
| Data | Lives in | Id / path |
|---|---|---|
| Calculators / readiness test | mirror the live marian.coach pages | `/developer-salary-calculator/`, `/engineering-manager-salary-calculator/`, `/team-lead-readiness-test/` |
| Benchmarks (CC BY 4.0) | marian.coach | `/engineering-leadership-statistics/` |
| Registry metadata | `server.json`, `mcp.json`, `LAUNCH-STATUS.md`, `REGISTRATION-MANUAL-2026-08-09.md` | |
| Secrets | Worker-only, no `.op-secrets`: `MCP_USAGE_SLACK_CHANNEL`, `SLACK_BOT_TOKEN_ELC`, `SLACK_WEBHOOK_URL` (`wrangler secret list`, 2026-08-30) | PostHog key is not a secret — public `posthogKey: "phc_…"` literal in `src/index.ts` |

## Definition of done
- [ ] `npm test` and `npm run type-check` exit 0
- [ ] `wrangler deploy` exits 0
- [ ] `tools/list` POST to `https://www.marian.coach/mcp` returns 21 tools; GET returns 200 HTML docs
- [ ] `GET https://www.marian.coach/mcp/business-case?lang=en` returns 200 JSON
- [ ] `wrangler tail --format json` for 60s: zero `console.error`, zero exceptions
- [ ] `/mcp/mentoring` still routes to `mentoring-inquiry-builder`

## Gotchas
- Numbers in tool copy (3,662 1:1 leadership sessions, 317 leaders) must match the data-points registry.
- Run reports (automation-visibility R-W, 2026-10-26; v2 operating standard 2026-11-14): the cron (`src/uptime.ts`) reads the control-room pause flag first, then posts a live v2 run (start, a step per check, end with iterations and the deploy version, `src/run-report.ts` over automation-kit v1.1.1) through the `CONTROL_ROOM` service binding (secret `CONTROL_ROOM_TOKEN`, `.op-secrets`): failures, plus one success a day (first tick after 00:00 UTC). control-room pages a failure once; the Slack webhook is only the fallback when the report could not be delivered. Test: `wrangler deploy --var REPORT_JOB_ID:zz-<name>` reports every tick; redeploy without it.
