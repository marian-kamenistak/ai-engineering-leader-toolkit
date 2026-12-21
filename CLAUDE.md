# eng-leadership-toolkit

## What this is
<<<<<<< HEAD
Remote, authless MCP server for the **mc** stream at `https://www.marian.coach/mcp`
(npm name `ai-engineering-leader-toolkit`). 21 tools (11 from the mentoring data, 10 wave-1 tools each grounded in one published post, one file per tool in `src/tools/`; `search_marian_blog` reads `src/generated/blog-index.json`, rebuilt with `node scripts/build-blog-index.mjs` when the blog changes). The first eleven:
=======
Remote, authless MCP server for the **mc** stream at `https://mcp.marian.coach/engineering-leadership-toolkit` (alias `www.marian.coach/mcp`; REST `api.marian.coach/v1/toolkit`, A2A `api.marian.coach/a2a/toolkit`)
(npm name `ai-engineering-leader-toolkit`). Ten tools grounded in Marian's mentoring data:
>>>>>>> origin/main
`get_started` (routes a greeting/test/unclear message to the right tool below), salary
calculators, team-lead readiness, benchmarks, mentor/coach chooser, 1:1 playbooks,
first-time-manager guidance, mentoring business case, coaching cost. `GET /mcp/business-case`
is the JSON surface for the marian.coach pricing wizard.

## Stack
- Cloudflare Worker, `createMcpHandler` from `agents/mcp/server` (`agents` 0.34.1 pinned, MCP SDK v2 `@modelcontextprotocol/server`), stateless, no Durable Object; serves MCP 2026-07-28 and 2025 `initialize` clients on one URL (`buildServer()` in `src/index.ts` is a fresh server per request)
- TypeScript 6, zod 4, vitest, oxlint/oxfmt, `@posthog/mcp` + `posthog-node`
- wrangler ^4.105, npm
- Routes `mcp.marian.coach/*` (owns the mcp host; mentoring Worker owns `mcp.marian.coach/intro*`), `api.marian.coach/v1/toolkit*`, `api.marian.coach/a2a/toolkit*`, plus the `www.`/apex `/mcp*` and `/a2a*` aliases
- REST in `src/api.ts` (OpenAPI 3.1.1 from `SERVICES`, RFC 9457 errors, `API_RATE` ratelimit binding); URLs and the one `VERSION` in `src/urls.ts`; server card `src/server-card.ts`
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
<<<<<<< HEAD
- [ ] `tools/list` POST to `https://www.marian.coach/mcp` returns 21 tools; GET returns 200 HTML docs
- [ ] `GET https://www.marian.coach/mcp/business-case?lang=en` returns 200 JSON
=======
- [ ] `tools/list` POST to `https://mcp.marian.coach/engineering-leadership-toolkit` (and the www alias) returns 11 tools in both protocol eras; GET returns 200 HTML docs
- [ ] `GET https://mcp.marian.coach/mcp/business-case?lang=en` returns 200 JSON
>>>>>>> origin/main
- [ ] `wrangler tail --format json` for 60s: zero `console.error`, zero exceptions
- [ ] `/mcp/mentoring` still routes to `mentoring-inquiry-builder`
- [ ] `src/mcp-usage.ts` and `src/mcp-tolerant.ts` stay byte-identical to `mentoring-inquiry-builder`

## Gotchas
- Numbers in tool copy (3,662 1:1 leadership sessions, 317 leaders) must match the data-points registry.
- Run reports (automation-visibility R-W, 2026-10-26; v2 operating standard 2026-11-14): the cron (`src/uptime.ts`) reads the control-room pause flag first, then posts a live v2 run (start, a step per check, end with iterations and the deploy version, `src/run-report.ts` over automation-kit v1.1.1) through the `CONTROL_ROOM` service binding (secret `CONTROL_ROOM_TOKEN`, `.op-secrets`): failures, plus one success a day (first tick after 00:00 UTC). control-room pages a failure once; the Slack webhook is only the fallback when the report could not be delivered. Test: `wrangler deploy --var REPORT_JOB_ID:zz-<name>` reports every tick; redeploy without it.

## Directory listings (Claude and ChatGPT, from 2026-12-20): keep these stable
**Listed in the Claude Connectors Directory since 2026-12-20** (Community): https://claude.ai/directory/engineering-leadership-toolkit, server `https://mcp.marian.coach/engineering-leadership-toolkit`. The first submission (on `/mcp`) was rejected automatically: "Scores or ranks a named employee"; the server was reworked the same day. A material change to functionality, tool descriptions, data practices or the endpoint must be reported to Anthropic and a listing edit goes through review, so tell the session that holds the listing before shipping one. the ChatGPT package (`chatgpt-plugin/`) names the same address and cannot change it later. Submissions are run by the DFS session; packet `connectors-directory-packet.md`.

**ChatGPT domain verification (2026-12-21):** `https://mcp.marian.coach/.well-known/openai-apps-challenge` returns one plain-text line, the token in var `OPENAI_APPS_CHALLENGE` (`wrangler.jsonc`; public by design, test in `test/hosts.test.ts`). OpenAI reads the host root and ignores paths, and this Worker owns `mcp.marian.coach/*`, so a second listing on the host (the coach) is verified here too: change the var and push. The uploaded package is in `chatgpt-plugin/` (draft 1.0.0).
For as long as it is listed:
- **19 MCP tools**: `get_started` and 18 from the registry. No second menu tool. `build_mentoring_business_case` stays on REST, A2A and the site wizard, and is not an MCP tool (`MCP_SERVICES` in `src/index.ts`): both directories reject a tool that sells the publisher's services.
- Do not rename tools. Every tool keeps `title`, `annotations.title` and `readOnlyHint`.
- Descriptions and parameter texts are function-only: what it computes, from which inputs, what it returns, limits. No site, no session counts, no person's name, no instruction to the model, no mention of other tools. Attribution lives in the answer's one Source line and in the first line of the server instructions.
- No tool takes a person's name or scores a named person. `sort_team_ai_adoption` takes unnamed entries and returns counts; the calculators and readiness tests are self-assessments.
- No price, booking link or pitch in any answer or in the server instructions. Source lines point at content pages, not service pages.
- No `context` goal line (`intentParameter: false`), and `minimalData: true`: Slack gets the redacted arguments and the country only. Both switches live in the shared `mcp-usage.ts` / `mcp-tolerant.ts` and are off only here.
- `/mcp` keeps serving the same server as an alias.
- The privacy policy section `https://www.marian.coach/privacy-policy/#ai-tools` describes what a call records. Change the code, change that text.
Tests that guard this: `test/mcp-tools.test.ts` (tool list, no `context`, titles, no prices or pitches) and `test/p1-tools.test.ts` (no names in the adoption tool).
