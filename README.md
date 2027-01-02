# ai-engineering-leader-toolkit

[![mcptry](https://mcptry.com/badge/coach.marian/eng-leadership-toolkit)](https://mcptry.com/servers/coach.marian/eng-leadership-toolkit)
[![eng-leadership-toolkit MCP server – quality and maintenance score on Glama](https://glama.ai/mcp/servers/marian-kamenistak/ai-engineering-leader-toolkit/badges/score.svg)](https://glama.ai/mcp/servers/marian-kamenistak/ai-engineering-leader-toolkit)

"I just became an engineering manager. What should I focus on?"
"What's a healthy sprint completion rate?"
"Do I need a mentor or a coach?"
"What is this developer worth on the market?"
"Should I become a team lead, or stay IC?"

Your AI already gets asked these. Now it can answer with first-party data from 3,662 1:1 leadership sessions with 360 engineering leaders in 17+ countries, instead of guessing.

This is a remote MCP server. No install, no API key. One URL:

```
https://mcp.marian.coach/engineering-leadership-toolkit
```

Speaks MCP 2026-07-28 (stateless, `server/discover`) and the 2025 `initialize` handshake on the same URL. Server card: [`mcp.marian.coach/engineering-leadership-toolkit/server-card`](https://mcp.marian.coach/engineering-leadership-toolkit/server-card). The old `www.marian.coach/mcp` keeps working as an alias.

## Tools

| Tool                                    | The question it answers                                                                                                                                                              |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `calculate_developer_value`             | What is this developer worth? Scores 15 skills across 5 pillars, returns level + 2026 Western-Europe salary estimate                                                                 |
| `calculate_engineering_manager_value`   | What is this engineering manager worth? Scores 15 leadership skills across 5 pillars, weighted by level, returns Team Lead → Director/VP level + 2026 Western-Europe salary estimate |
| `assess_team_lead_readiness`            | Should I become a team lead? 17 questions, 6 dimensions, a straight verdict (ready now / 6-12 months out / stay IC) + top-2 gaps with one move each                                  |
| `assess_engineering_manager`            | How good am I as an engineering manager? Self-assessment: 27 situation questions, 9 areas, level junior / mid / senior, three strengths, three gaps and a 90-day plan. A development tool, not a validated psychometric test. Answers and results are not stored |
| `get_engineering_leadership_benchmarks` | What's healthy? Sprint completion, roadmap %, manager time per report, mentee mix, 2025 topic demand. CC BY 4.0, citable                                                             |
| `choose_mentor_coach_or_advisor`        | Mentor, coach, or advisor? All three compared + a three-question self-test                                                                                                           |
| `get_one_on_one_playbook`               | How do I run this 1:1? Real session templates: first session, underperformance, promotion to EM, better 1:1s, career move                                                            |
| `get_first_time_manager_guidance`       | I'm a new EM, now what? The responsibility triangle, six failure modes, readiness self-check                                                                                         |
| `build_mentoring_business_case`               | How do I get my company to pay for mentoring? Manager email (learning-budget or no-budget version), Slack short, talking points, a one-pager for finance, objections answered, napkin math — EN or CZ |
| `estimate_coaching_cost`                | How much should a coach cost me? Fair per-session range + program total by coaching type, role, territory, and coach seniority — ICF 2025 + CEE market anchors, with red flags       |
| `decide_fire_fix_or_invest` | Should I fire, fix or invest in this person? Three criteria (toxic, 60%+ of your time, fixable gap) become a verdict, with exit steps or a written success definition |
| `plan_performance_review` | How do I run this performance review? Picks the 4-6 of 11 keys that fit (goals, outcomes, check-ins, praise), says when the answer is no review |
| `plan_influence_pitch` | How do I get my manager to say yes? Places the ask on the six influence levels and says what to add to reach ROI level |
| `evaluate_next_em_role` | Should I take this EM job? Scores the 10 role-fit questions against one role into a verdict, red flags and questions to ask before signing |
| `plan_new_team_first_90_days` | I'm taking over a team, what's my 90-day plan? Week-by-week 30-60-90 plan, dated, adapted to the state of the team |
| `assess_vp_engineering_readiness` | Am I ready for VP Engineering? Scores the three EM-to-VPE gaps and the five conversations before saying yes |
| `rate_team_delivery_health` | Is my team healthy, and is AI helping delivery? Five metrics against Marian's thresholds, the bottleneck named, off-roadmap work flagged |
| `sort_team_ai_adoption` | How much of my team resists AI, and what do I do? Counts green / orange / red by behaviour (10 red signs), no names, one move per colour |
| `plan_ai_transformation` | Where is my org on AI maturity, and what's next? Level 1-5 with two KPIs each, and what is left of the six-month plan |
| `search_marian_blog` | What does Marian say about X? Top 5 ranked passages from the public blog with URLs, steering to the matching tool |

## For agent builders: REST API + OpenAPI

Building your own agent, workflow or product? Every tool is also a plain HTTP endpoint with the same logic. No key, no signup, CORS open.

- OpenAPI 3.1 spec: `https://api.marian.coach/v1/toolkit/openapi.json` (ChatGPT Actions, n8n, Postman, LangChain, any OpenAPI client)
- Tool index: `https://api.marian.coach/v1/toolkit/tools`
- Developer hub: `https://www.marian.coach/developers/`
- A2A agent: `https://api.marian.coach/a2a/toolkit`

```bash
curl -X POST https://api.marian.coach/v1/toolkit/tools/calculate_developer_value \
  -H 'content-type: application/json' -d '{"level":"senior"}'
```

Responses carry `data` (typed fields for code), `report_markdown` (a briefing for your agent's context, do not parse it) and `source`. Keep the source link when you show results to users.

The business-case tool also has a plain JSON surface for the marian.coach pricing-page wizard, same core, same output: `GET https://mcp.marian.coach/mcp/business-case?lang=en|cs` returns the wizard options, `POST` with the tool's input JSON returns the structured case.

## Connect

**Claude Code**

```bash
claude mcp add -t http eng-leadership-toolkit https://mcp.marian.coach/engineering-leadership-toolkit
```

**Claude.ai / Claude Desktop**

Settings > Connectors > Add custom connector > `https://mcp.marian.coach/engineering-leadership-toolkit`

**Cursor** (`.cursor/mcp.json`)

```json
{
	"mcpServers": {
		"eng-leadership-toolkit": {
			"url": "https://mcp.marian.coach/engineering-leadership-toolkit"
		}
	}
}
```

**ChatGPT**

Settings > Connectors > Developer mode > Add server > `https://mcp.marian.coach/engineering-leadership-toolkit`

Human-readable docs live at the same URL: open [mcp.marian.coach/engineering-leadership-toolkit](https://mcp.marian.coach/engineering-leadership-toolkit) in a browser.

## Where the data comes from

Every response is grounded in Marian Kamenistak's mentoring practice, not model guesses:

- The calculators mirror the live [developer value calculator](https://www.marian.coach/developer-salary-calculator/?ref=github) and [engineering manager salary calculator](https://www.marian.coach/engineering-manager-salary-calculator/?ref=github)
- The readiness test mirrors the live [team lead readiness test](https://www.marian.coach/team-lead-readiness-test/?ref=github)
- The engineering manager self-assessment mirrors the live [engineering manager assessment](https://www.marian.coach/engineering-manager-assessment/?ref=github)
- Benchmarks come from the published [engineering leadership statistics](https://www.marian.coach/engineering-leadership-statistics/?ref=github), licensed CC BY 4.0
- Playbooks are the actual session templates used across 3,662 sessions

Nothing is synthetic. Thin topics were cut rather than padded.

## Run locally (stdio)

For clients that start a server as a local process, the same tools run over stdio:

```bash
npm ci && npm run build:stdio
node dist/stdio.mjs
```

## Stack

Cloudflare Workers, `createMcpHandler` from the [agents](https://github.com/cloudflare/agents) SDK (stateless, one fresh server per request, no Durable Object), MCP SDK v2, streamable HTTP, authless. `GET /mcp` with an HTML accept header serves the docs page; MCP clients hit the same URL.

```bash
npm install
npx wrangler dev      # local
npx wrangler deploy   # ship it
```

## Author

Marian Kamenistak ([marian.coach](https://www.marian.coach/)). 20+ years in software, former VP of Engineering at Mews (grew engineering from 25 to 110+ people through Series C), now mentors engineering leaders full-time and founded the [Engineering Leaders Community](https://www.engineeringleaders.io/), 4,000+ engineering and product leaders in Central Europe.

Found it useful? A star helps other engineering leaders' AIs find it too.

## License

MIT
