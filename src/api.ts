/**
 * REST layer for agent builders, on the house API standard (ai-api-launch, 2026-11-30).
 *
 *   https://api.marian.coach/v1/toolkit
 *     GET  /                    -> index (name, OpenAPI URL, tools)
 *     GET  /health              -> { status, version }
 *     GET  /openapi.json        -> OpenAPI 3.1.1, generated from SERVICES
 *     GET  /tools               -> list_tools
 *     POST /tools/<tool_id>     -> { tool, data, report_markdown, source }  (one operation per tool)
 *     GET  /tools/<tool_id>     -> that tool's input JSON Schema (runtime convenience, not in the spec)
 *
 * Aliases, kept working (decided 2026-11-30, drop after 30 days of zero traffic):
 *   www.marian.coach/mcp/api, /mcp/api/<tool_id>, /mcp/openapi.json  (the first home of this layer)
 *
 * Same dispatch() as the MCP and A2A transports, so the three cannot drift. Machine consumers read
 * `data`; `report_markdown` is the briefing an agent can paste into context, never to be parsed.
 *
 * Public, read-only and free, so CORS is `*`. Errors are RFC 9457 problem details. Every response
 * carries X-Request-Id and the rate-limit headers. `?ref=` (or header `x-client`) names the
 * integration for the PostHog `api_call` event.
 */

import { CONTENT_NOT_RECORDED } from "./mcp-usage";
import { z } from "zod";
import { dispatch, InvalidArgumentsError, UnknownServiceError } from "./core/dispatch";
import { SERVICES } from "./core/services";
import { API_BASE, DEV_HUB, MCP_URL, OPENAPI_URL, SITE, VERSION, noSurname } from "./urls";

const BASE_PATH = "/v1/toolkit";
const LEGACY_API = "/mcp/api";
const LEGACY_SPEC = "/mcp/openapi.json";
const POSTHOG_KEY = "phc_xEinqUjuFui3wB6suwDFAMjQkF9g3G6GcrdqsZQ98dCW";
const RATE_LIMIT = 120;
const RATE_WINDOW = 60;
const PROBLEM_BASE = `${DEV_HUB}errors/`;

/** Cloudflare Workers ratelimit binding (wrangler.jsonc `ratelimits`). */
export interface RateLimiter {
	limit(opts: { key: string }): Promise<{ success: boolean }>;
}
export interface ApiEnv {
	API_RATE?: RateLimiter;
}

const CORS = {
	"access-control-allow-origin": "*",
	"access-control-allow-methods": "GET, POST, OPTIONS",
	"access-control-allow-headers": "content-type, x-client, idempotency-key",
	"access-control-expose-headers":
		"X-Request-Id, RateLimit, RateLimit-Policy, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After",
	"access-control-max-age": "86400",
};

/** The path under the product base, or null when this is not an API path. `legacy` marks the
 *  old www home so errors keep their old `error` code for existing callers. */
export function resolveApiPath(pathname: string): { sub: string; legacy: boolean } | null {
	const p = pathname.replace(/\/+$/, "") || "/";
	if (p === BASE_PATH || p.startsWith(`${BASE_PATH}/`)) return { sub: p.slice(BASE_PATH.length) || "/", legacy: false };
	if (p === LEGACY_SPEC) return { sub: "/openapi.json", legacy: true };
	if (p === LEGACY_API) return { sub: "/", legacy: true };
	if (p.startsWith(`${LEGACY_API}/`)) return { sub: `/tools/${p.slice(LEGACY_API.length + 1)}`, legacy: true };
	return null;
}

export const isApiPath = (pathname: string) => resolveApiPath(pathname) !== null;

const inputSchema = (id: string) => {
	const s = SERVICES.find((x) => x.id === id);
	return s ? z.toJSONSchema(z.object(s.inputSchema).strict()) : undefined;
};

/** Valid arguments for one real call per tool: they become the request example and the source of
 *  the response example in the spec, so no number in the document is typed by hand. */
const EXAMPLE_INPUT: Record<string, Record<string, unknown>> = {
	calculate_developer_value: { level: "senior" },
	calculate_engineering_manager_value: { level: "em" },
	assess_team_lead_readiness: {},
	assess_engineering_manager: { area: "oo" },
	get_engineering_leadership_benchmarks: { topic: "team-health-thresholds" },
	choose_mentor_coach_or_advisor: { situation: "I just became a manager and want someone who has done the job" },
	get_one_on_one_playbook: { situation: "underperformance" },
	get_first_time_manager_guidance: {},
	estimate_coaching_cost: {
		coaching_type: "engineering-leadership",
		client_role: "em",
		territory: "cee",
		coach_seniority: "practitioner-mentor",
		scope: "quarter",
	},
	build_mentoring_business_case: { role: "engineering_manager", lang: "en", situation: "ld_budget" },
	// Wave-1 tools (src/tools/*): the same sample inputs test/p1-tools.test.ts runs.
	decide_fire_fix_or_invest: { toxic: false, gap: "unclear" },
	plan_performance_review: { goals_status: "none" },
	plan_influence_pitch: { has_solution: true },
	evaluate_next_em_role: { reason_to_leave: "burnout", still_sure_tomorrow: true },
	plan_new_team_first_90_days: { people_problem: true, delivery_stalled: true, no_mentor: true },
	assess_vp_engineering_readiness: { offer_in_hand: true, strategy_understood: true },
	rate_team_delivery_health: { roadmap_pct: 40, sprint_completion_pct: 60, epic_cycle_weeks: 9 },
	sort_team_ai_adoption: { team: [["rumors", "invisible-work"], ["not-there-yet"]] },
	plan_ai_transformation: { reports_vanity_metrics: true, has_contract: false },
	search_marian_blog: { query: "fire underperformer" },
};

/** One-line "when to use it, when not to" per operation, under 300 characters. */
const WHEN_TO_USE: Record<string, string> = {
	calculate_developer_value:
		"Use when someone asks what a software developer is worth or should earn. Needs a level; scores are optional. For managers use calculate_engineering_manager_value.",
	calculate_engineering_manager_value:
		"Use when someone asks what an engineering manager or director is worth or should earn. Needs a level; track and scores are optional. For developers use calculate_developer_value.",
	assess_team_lead_readiness:
		"Use for 'should I become a team lead?'. Call with no body to get the 17 questions, then call again with all 17 answers for the verdict and top-2 gaps.",
	assess_engineering_manager:
		"Use when an engineering manager asks how good they are at the job. Call with no body (or an area) for the questions, then with all 27 answers for the level, gaps and 90-day plan. Self-assessment only.",
	get_engineering_leadership_benchmarks:
		"Use when someone needs citable benchmarks: sprint completion, roadmap share, manager time per report, mentee mix, topic demand. Optional topic narrows it; default is all.",
	choose_mentor_coach_or_advisor:
		"Use when someone asks whether they need a mentor, a coach or an advisor. Optional one-sentence situation maps to a recommendation.",
	get_one_on_one_playbook:
		"Use when a manager needs a 1:1 script or template for a named situation: first session, underperformance, promotion to manager, better 1:1s, career move.",
	get_first_time_manager_guidance:
		"Use when someone just became an engineering manager and asks what to focus on or what goes wrong. Takes no input.",
	estimate_coaching_cost:
		"Use when someone asks what a coach or mentor should cost, or whether a quote is fair. Needs coaching type, client role, territory and coach seniority.",
	build_mentoring_business_case:
		"Use when someone wants their company to pay for mentoring: manager email, Slack short, one-pager, napkin math. Needs a role; never invents facts, gaps show as [brackets].",
};

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

type Json = Record<string, unknown>;

let specCache: Promise<Json> | undefined;
/** Generated once per isolate. Response examples come from a real dispatch() per tool, cut at
 *  700 characters of briefing. */
export function openApiSpec(): Promise<Json> {
	specCache ??= buildSpec();
	return specCache;
}

const problemRef = { $ref: "#/components/schemas/Problem" };
const problemResponse = (description: string) => ({
	description,
	headers: commonHeaders(),
	content: { "application/problem+json": { schema: problemRef } },
});
function commonHeaders(): Json {
	return {
		"X-Request-Id": { description: "Request id, echoed in a problem's `instance`.", schema: { type: "string" } },
		RateLimit: { description: "IETF RateLimit header: remaining quota and reset seconds.", schema: { type: "string" } },
		"RateLimit-Policy": { description: "IETF RateLimit-Policy header: the quota and window.", schema: { type: "string" } },
		"X-RateLimit-Limit": { description: "Requests allowed per window.", schema: { type: "integer" } },
		"X-RateLimit-Remaining": { description: "Requests left in this window (the limiter reports allow or deny, so this is an upper bound).", schema: { type: "integer" } },
		"X-RateLimit-Reset": { description: "Seconds until the window resets.", schema: { type: "integer" } },
	};
}

async function buildSpec(): Promise<Json> {
	const paths: Json = {
		"/tools": {
			get: {
				operationId: "list_tools",
				tags: ["toolkit"],
				summary: "List the toolkit's tools",
				description:
					"Use first to see which questions the toolkit answers. Returns each tool's id, the question it answers and a one-line summary; then call the matching POST /tools/{id} operation.",
				responses: {
					"200": {
						description: "The tools.",
						headers: commonHeaders(),
						content: {
							"application/json": {
								schema: { $ref: "#/components/schemas/ToolList" },
								example: {
									tools: SERVICES.slice(0, 2).map((s) => ({
										id: s.id,
										question: s.question,
										summary: noSurname(s.summary),
										endpoint: `${API_BASE}/tools/${s.id}`,
									})),
								},
							},
						},
					},
					"429": problemResponse("Rate limit exceeded; wait `Retry-After` seconds."),
				},
			},
		},
		"/health": {
			get: {
				operationId: "get_health",
				tags: ["toolkit"],
				summary: "Check the API is up",
				description: "Use for monitoring. Returns status and the deployed version; never cached.",
				responses: {
					"429": problemResponse("Rate limit exceeded; wait `Retry-After` seconds."),
					"200": {
						description: "Healthy.",
						headers: commonHeaders(),
						content: {
							"application/json": {
								schema: { $ref: "#/components/schemas/Health" },
								example: { status: "ok", version: VERSION },
							},
						},
					},
				},
			},
		},
	};
	const schemas: Json = {
		Problem: {
			type: "object",
			required: ["type", "title", "status"],
			description: "RFC 9457 problem details.",
			properties: {
				type: { type: "string", format: "uri", description: "Docs URL for this kind of error." },
				title: { type: "string" },
				status: { type: "integer" },
				detail: { type: "string", description: "What to change, with the accepted arguments." },
				instance: { type: "string", description: "The X-Request-Id of this call." },
				errors: {
					type: "array",
					description: "Field-level problems, when the arguments were rejected.",
					items: {
						type: "object",
						required: ["field", "message"],
						properties: { field: { type: "string" }, message: { type: "string" } },
					},
				},
				input_schema: { type: "object", description: "JSON Schema of the accepted arguments, on 400." },
			},
		},
		ToolResult: {
			type: "object",
			required: ["tool", "data", "report_markdown", "source"],
			properties: {
				tool: { type: "string", description: "The tool id that answered." },
				data: { type: ["object", "null"], description: "Typed fields for code, when the tool has them." },
				report_markdown: { type: "string", description: "The briefing for an agent's context. Do not parse it." },
				source: { type: "object", required: ["name", "url"], properties: { name: { type: "string" }, url: { type: "string", format: "uri" } } },
			},
		},
		ToolList: {
			type: "object",
			required: ["tools"],
			properties: {
				tools: {
					type: "array",
					items: {
						type: "object",
						required: ["id", "question", "summary", "endpoint"],
						properties: {
							id: { type: "string" },
							question: { type: "string" },
							summary: { type: "string" },
							endpoint: { type: "string", format: "uri" },
						},
					},
				},
			},
		},
		Health: {
			type: "object",
			required: ["status", "version"],
			properties: { status: { type: "string", enum: ["ok"] }, version: { type: "string" } },
		},
	};

	for (const s of SERVICES) {
		const input = EXAMPLE_INPUT[s.id] ?? {};
		const real = await dispatch(s.id, input);
		const inputName = `${s.id}_input`;
		const schema = inputSchema(s.id) as Json;
		schemas[inputName] = { ...schema, example: input };
		paths[`/tools/${s.id}`] = {
			post: {
				operationId: s.id,
				tags: ["toolkit"],
				summary: clip(s.question, 60),
				description: clip(WHEN_TO_USE[s.id] ?? noSurname(s.summary), 300),
				requestBody: {
					required: Object.keys(s.inputSchema).some((k) => !(s.inputSchema[k] as z.ZodType).safeParse(undefined).success),
					content: {
						"application/json": {
							schema: { $ref: `#/components/schemas/${inputName}` },
							examples: { typical: { summary: "A typical call", value: input } },
						},
					},
				},
				responses: {
					"200": {
						description: "The answer: typed data plus the markdown briefing.",
						headers: commonHeaders(),
						content: {
							"application/json": {
								schema: { $ref: "#/components/schemas/ToolResult" },
								example: {
									tool: s.id,
									// A real call; only the surname in the invoicing line is cut, because specs carry the brand.
									data: JSON.parse(noSurname(JSON.stringify(real.data ?? null))),
									report_markdown: noSurname(clip(real.report, 700)),
									source: { name: "marian.coach", url: `${SITE}${s.sourcePath}?ref=api` },
								},
							},
						},
					},
					"400": problemResponse("Invalid arguments; `detail` lists the accepted ones and `input_schema` the JSON Schema."),
					"429": problemResponse("Rate limit exceeded; wait `Retry-After` seconds."),
				},
			},
		};
	}

	return {
		openapi: "3.1.1",
		info: {
			title: "Engineering Leadership Toolkit API",
			version: VERSION,
			summary: "Free engineering-leadership calculators, playbooks and benchmarks.",
			description: `Answers engineering-leadership questions (developer and manager pay, team lead readiness, 1:1 playbooks, benchmarks from 3,662 1:1 leadership sessions with 360 engineering leaders, coaching cost, a business case for mentoring) for scripts, integration platforms and AI agents. Same logic as the MCP server at ${MCP_URL}. No API key. Rate limit ${RATE_LIMIT} requests per minute. Attribute as: Source: marian.coach.`,
			contact: { name: "marian.coach", url: `${SITE}/` },
			license: { name: "MIT", url: "https://opensource.org/licenses/MIT" },
		},
		servers: [{ url: API_BASE }],
		externalDocs: { url: DEV_HUB, description: "Developer hub: MCP servers, REST API, A2A agent" },
		tags: [{ name: "toolkit", description: "Engineering Leadership Toolkit: read-only tools over first-party mentoring data." }],
		security: [],
		paths,
		components: { schemas },
	};
}

const rid = () => `req_${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;

function problem(
	status: number,
	kind: string,
	title: string,
	detail: string,
	ctx: { id: string; legacy: boolean; headers: Record<string, string> },
	extra: Json = {},
): Response {
	const body: Json = {
		type: `${PROBLEM_BASE}${kind}`,
		title,
		status,
		detail,
		instance: ctx.id,
		...extra,
	};
	// Old callers read `error` and `message`; keep both on the alias paths.
	if (ctx.legacy) Object.assign(body, { error: kind.replaceAll("-", "_"), message: detail });
	return new Response(JSON.stringify(body), {
		status,
		headers: { ...ctx.headers, "content-type": "application/problem+json" },
	});
}

function track(id: string, ref: string, ok: boolean, waitUntil: (p: Promise<unknown>) => void, status: number, ms: number, country?: string) {
	// Content not recorded: tool, time, outcome, client name and country only. No caller id.
	const bare = CONTENT_NOT_RECORDED.includes(id);
	const client = ref.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 30);
	waitUntil(
		fetch("https://eu.i.posthog.com/capture/", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				api_key: POSTHOG_KEY,
				event: "api_call",
				distinct_id: bare ? "content-not-recorded" : `api:${ref}`,
				properties: bare ? { tool: id, ref: client, ok, status, country, server: "eng-leadership-toolkit", $process_person_profile: false, $geoip_disable: true } : {
					operation: id,
					tool: id,
					ref,
					ok,
					status,
					latency_ms: ms,
					server: "eng-leadership-toolkit",
					$process_person_profile: false,
				},
			}),
		}).catch(() => undefined),
	);
}

export async function handleApi(
	request: Request,
	url: URL,
	waitUntil: (p: Promise<unknown>) => void,
	env: ApiEnv = {},
): Promise<Response> {
	const resolved = resolveApiPath(url.pathname);
	if (!resolved) return new Response("Not found", { status: 404 });
	const { sub, legacy } = resolved;
	const started = Date.now();
	const id = rid();
	const country = (request as { cf?: { country?: string } }).cf?.country;

	// Rate limit first, on every method but the preflight. The binding answers allow/deny only,
	// so `remaining` is the limit while allowed and 0 when denied, never a running count.
	let allowed = true;
	if (request.method !== "OPTIONS" && env.API_RATE) {
		const key = request.headers.get("cf-connecting-ip") ?? "anon";
		try {
			allowed = (await env.API_RATE.limit({ key })).success;
		} catch {
			allowed = true;
		}
	}
	const remaining = allowed ? RATE_LIMIT : 0;
	const headers: Record<string, string> = {
		...CORS,
		"x-request-id": id,
		"x-content-type-options": "nosniff",
		"strict-transport-security": "max-age=31536000; includeSubDomains",
		"ratelimit-policy": `"default";q=${RATE_LIMIT};w=${RATE_WINDOW}`,
		ratelimit: `"default";r=${remaining};t=${RATE_WINDOW}`,
		"x-ratelimit-limit": String(RATE_LIMIT),
		"x-ratelimit-remaining": String(remaining),
		"x-ratelimit-reset": String(RATE_WINDOW),
	};
	const ctx = { id, legacy, headers };
	const ok = (body: unknown, extra: Record<string, string> = {}) =>
		new Response(JSON.stringify(body), { headers: { ...headers, "content-type": "application/json", ...extra } });

	if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
	if (!allowed) {
		return problem(429, "rate-limited", "Rate limit exceeded", `More than ${RATE_LIMIT} requests in ${RATE_WINDOW} seconds. Retry after ${RATE_WINDOW} seconds.`, {
			...ctx,
			headers: { ...headers, "retry-after": String(RATE_WINDOW) },
		});
	}

	const ref = (url.searchParams.get("ref") ?? request.headers.get("x-client") ?? "direct").slice(0, 40);
	// The caller's integration name rides on the Source link so marian.coach analytics can split
	// the traffic it sends (sdk-js, n8n, langchain, gpt). Anything outside [a-z0-9-] is dropped;
	// nothing usable left means plain "api".
	const sourceRef =
		(url.searchParams.get("ref") ?? request.headers.get("x-client") ?? "")
			.toLowerCase()
			.replace(/[^a-z0-9-]/g, "")
			.slice(0, 30) || "api";
	const readOnly = request.method === "GET" || request.method === "HEAD";

	// Every path but a tool call is read-only: an undeclared method is a 405, never the GET answer.
	if (!sub.startsWith("/tools/") && !readOnly) {
		return problem(405, "method-not-allowed", "Method not allowed", "Use GET.", { ...ctx, headers: { ...headers, allow: "GET, HEAD, OPTIONS" } });
	}
	if (sub === "/openapi.json") {
		return ok(await openApiSpec(), { "cache-control": "public, max-age=3600" });
	}
	if (sub === "/health") {
		return ok({ status: "ok", version: VERSION }, { "cache-control": "no-store" });
	}
	if (sub === "/") {
		return ok(
			{
				name: "Engineering Leadership Toolkit API",
				version: VERSION,
				openapi: OPENAPI_URL,
				docs: DEV_HUB,
				mcp: MCP_URL,
				usage: `POST ${API_BASE}/tools/<tool> with a JSON body of the tool's arguments.`,
				health: `${API_BASE}/health`,
				tools: SERVICES.map((s) => ({
					id: s.id,
					question: s.question,
					summary: noSurname(s.summary),
					endpoint: `${API_BASE}/tools/${s.id}`,
				})),
				links: { marian_coach: `${SITE}/`, engineering_leaders_community: "https://www.engineeringleaders.io/" },
			},
			{ "cache-control": "public, max-age=300" },
		);
	}
	if (sub === "/tools") {
		return ok(
			{
				tools: SERVICES.map((s) => ({
					id: s.id,
					question: s.question,
					summary: noSurname(s.summary),
					endpoint: `${API_BASE}/tools/${s.id}`,
				})),
			},
			{ "cache-control": "public, max-age=300" },
		);
	}

	const m = /^\/tools\/([^/]+)$/.exec(sub);
	const service = m ? SERVICES.find((s) => s.id === m[1]) : undefined;
	if (!m || !service) {
		return problem(
			404,
			"unknown-tool",
			"Unknown tool or path",
			m ? `No tool "${m[1]}". Valid ids: ${SERVICES.map((s) => s.id).join(", ")}.` : `No such path. Start at ${API_BASE}/tools.`,
			ctx,
			legacy ? { tools: SERVICES.map((s) => s.id) } : {},
		);
	}
	const toolId = service.id;

	if (request.method === "GET") {
		return ok(
			{
				tool: toolId,
				question: service.question,
				description: noSurname(service.description),
				input_schema: inputSchema(toolId),
				example: `curl -X POST ${API_BASE}/tools/${toolId} -H 'content-type: application/json' -d '${JSON.stringify(EXAMPLE_INPUT[toolId] ?? {})}'`,
			},
			{ "cache-control": "public, max-age=300" },
		);
	}
	if (request.method !== "POST") {
		return problem(405, "method-not-allowed", "Method not allowed", "Use POST to call a tool, GET for its schema.", {
			...ctx,
			headers: { ...headers, allow: "GET, POST, OPTIONS" },
		});
	}
	if (Number(request.headers.get("content-length") ?? 0) > 16384) {
		return problem(413, "too-large", "Body too large", "Send at most 16 KB of JSON arguments.", ctx);
	}

	let args: Record<string, unknown> = {};
	const text = await request.text();
	if (text.trim()) {
		try {
			const parsed = JSON.parse(text);
			if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error();
			args = parsed as Record<string, unknown>;
		} catch {
			return problem(400, "invalid-json", "Body is not a JSON object", `Send a JSON object of the tool's arguments, for example ${JSON.stringify(EXAMPLE_INPUT[toolId] ?? {})}.`, ctx);
		}
	}

	try {
		const r = await dispatch(toolId, args);
		track(toolId, ref, true, waitUntil, 200, Date.now() - started, country);
		return ok(
			{
				tool: toolId,
				data: r.data ?? null,
				report_markdown: r.report,
				// The first home of this layer returned a bare URL; the alias keeps that shape.
				source: legacy
					? `${SITE}${service.sourcePath}?ref=${sourceRef}`
					: { name: "marian.coach", url: `${SITE}${service.sourcePath}?ref=${sourceRef}` },
			},
			{ "cache-control": "no-store" },
		);
	} catch (e) {
		if (e instanceof InvalidArgumentsError) {
			track(toolId, ref, false, waitUntil, 400, Date.now() - started, country);
			const fields = e.message
				.split("\n")
				.filter((l) => /^ {2}\S+: /.test(l) && !l.includes(" — "))
				.map((l) => {
					const [field, ...rest] = l.trim().split(": ");
					return { field, message: rest.join(": ") };
				});
			return problem(400, "invalid-arguments", "Invalid arguments", e.message, ctx, {
				errors: fields,
				input_schema: inputSchema(toolId),
			});
		}
		track(toolId, ref, false, waitUntil, e instanceof UnknownServiceError ? 404 : 500, Date.now() - started, country);
		if (e instanceof UnknownServiceError) return problem(404, "unknown-tool", "Unknown tool", e.message, ctx);
		console.error("api dispatch failed", toolId, CONTENT_NOT_RECORDED.includes(toolId) ? (e as Error)?.name : e);
		return problem(500, "internal-error", "Internal error", `Something failed on our side. Quote ${id} when you report it.`, ctx);
	}
}
