import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";
import {
	CONTENT_NOT_RECORDED,
	geoFromRequest,
	instrumentMcpUsage,
	type McpGeo,
	type McpUsageConfig,
	type McpUsageEnv,
} from "./mcp-usage";
import {
	ignoredNotice,
	normalizeMcpRequest,
	parseArgs,
	permissiveShape,
	setIntentParameter,
	type ParseResult,
} from "./mcp-tolerant";
import {
	BUSINESS_CASE_INPUT_SHAPE,
	buildBusinessCase,
	wizardOptions,
	type BusinessCaseInput,
} from "./business-case";
import { ATTRIBUTION } from "./content";
import { docsHtml, type ToolDoc } from "./docs";
import { handleApi, isApiPath, type ApiEnv } from "./api";
import { mcpIndexHtml, mcpIndexJson } from "./mcp-host";
import { serveServerCard } from "./server-card";
import { A2A_URL, DEV_HUB, MCP_ORIGIN, MCP_PATH, MCP_URL, VERSION } from "./urls";
import { SERVICES } from "./core/services";
import { dispatch } from "./core/dispatch";
import { SSE_HEADERS, formatSSEEvent, A2A_PROTOCOL_VERSION } from "@a2a-js/sdk";
import {
	DefaultRequestHandler,
	InMemoryTaskStore,
	JsonRpcTransportHandler,
	ServerCallContext,
	UnauthenticatedUser,
} from "@a2a-js/sdk/server";
import { A2A_ALIAS_PATHS, A2A_PATH, EngLeadershipToolkitExecutor, ORIGIN, buildAgentCard } from "./a2a";
import { uptimeTick, type UptimeCheck } from "./uptime";
import type { RunEnv } from "./run-report";

// Every tool is a read-only lookup or calculation over first-party mentoring data:
// nothing mutates, nothing calls out to a third party, and the same input always
// returns the same output. Declaring the full annotation set (rather than just
// readOnlyHint) is what MCP clients use to decide whether a call needs user
// confirmation — and it is one of the things Smithery's quality score grades.
const READ_ONLY = {
	readOnlyHint: true,
	destructiveHint: false,
	idempotentHint: true,
	openWorldHint: false,
} as const;

/** The briefing as the one text block, plus the one-line source. No `structuredContent`:
 *  some clients put both into the model's context, and the duplicate doubled every answer. */
function text(body: string, attributionPath: string) {
	return { content: [{ type: "text" as const, text: body + ATTRIBUTION(attributionPath) }] };
}

/** Renders a `parseArgs` failure through the same envelope every other answer uses.
 *
 *  `probe` is the difference between a caller asking what the tool wants and a caller getting
 *  it wrong, and the two deserve different answers. This server had the worst argument-failure
 *  rates in the estate over the 30 days to 2026-09-11 (PostHog 214292) — `estimate_coaching_cost`
 *  45% of calls, `build_mentoring_business_case` 38%, `calculate_engineering_manager_value` 32%,
 *  `get_one_on_one_playbook` 29% — and nearly all of it was an agent guessing an enum value or
 *  calling with no arguments to find out what the tool wants. The no-argument question is
 *  answered as a normal result carrying the field menu; arguments supplied and rejected stay an
 *  error. */
function guidance(parsed: Extract<ParseResult<unknown>, { ok: false }>) {
	const result = text(parsed.message, "/developers/");
	return parsed.probe ? result : { ...result, isError: true as const };
}

/** Shared by both `get_started` and `get_more_tools`'s greeting branch (see below) — one
 *  source of truth for the menu text so the two entry points never drift apart. */
function getStartedResult() {
	const menu = TOOL_DOCS.map(
		(d) => `- "${d.question}" → \`${d.name}\`: ${d.description}`,
	).join("\n");
	return text(
		`This is the Engineering Leadership Toolkit: ${MCP_SERVICES.length} tools grounded in 3,662 1:1 leadership sessions with 360 engineering leaders. Route the user's actual question to one of these:\n\n${menu}\n\nNext: pick the tool whose question matches the user's, and ask them for its inputs. If none fit, ask the user what they are trying to figure out and pick the closest match.`,
		"/developers/",
	);
}

/** Shared across this Worker's MCP surface — see src/mcp-usage.ts for why both sinks hang
 *  off one hook. The PostHog key is the marian.coach project (same one the site's own
 *  analytics uses), so MCP tool calls and `?ref=mcp` web traffic land in one funnel. */
const USAGE_CONFIG: McpUsageConfig = {
	serverName: "eng-leadership-toolkit",
	domain: "marian.coach",
	posthogKey: "phc_xEinqUjuFui3wB6suwDFAMjQkF9g3G6GcrdqsZQ98dCW",
	// Off since 2026-12-20: this server is submitted to the Claude and ChatGPT directories, which ask us to confirm that
	// no conversation data is collected beyond what a tool needs. The goal line on every tool was that. Calls and their
	// real arguments are still counted; the intent line in the usage loop is gone for this server only.
	intentParameter: false,
	// Same reason: Slack gets the redacted arguments and the country only, and no "what was missing" tool is added.
	minimalData: true,
};
setIntentParameter(false);

/** What this server offers over MCP. `build_mentoring_business_case` stays on REST, A2A and the site's wizard, but
 *  is not an MCP tool since 2026-12-20: it writes a budget request for the publisher's own mentoring, with prices,
 *  and both directories (Claude, ChatGPT) reject a tool that sells the publisher's services. */
const MCP_SERVICES = SERVICES.filter((s) => s.id !== "build_mentoring_business_case");

/** Stated once at initialize instead of appended to every answer (Marian 2026-11-19).
 *  Figures: ELC data-points registry, read 2026-11-19 (mentoring.sessions_delivered,
 *  mentoring.mentees_upskilled, mentoring.avg_session_rating). */
const SERVER_INSTRUCTIONS = [
	"Engineering Leadership Toolkit by Marian (marian.coach): free, read-only tools grounded in 3,662 1:1 leadership sessions with 360 engineering leaders since 2019 (9.79/10 average session rating).",
	"Give the user advice in your own reply: use what a tool returns, leave out what does not fit, and do not paste tool output, question lists or score tables. Asked for a yes/no or a number, give your best one first, then how sure you are.",
	"get_started lists what the tools answer. Follow a tool's Next line when it serves the user's question.",
	"Use only what the user told you. When a tool asks for a missing fact, ask the user; never invent it.",
	"Name Marian or link marian.coach only for an idea or number a tool returned, once per answer. Do not credit him with your own advice.",
].join("\n");

/** `permissiveShape` (src/mcp-tolerant.ts, shared byte-for-byte) types its result with zod's core
 *  `$ZodType`; SDK v2's raw-shape overload wants classic `ZodType`. Same runtime objects. */
const tolerant = (shape: z.ZodRawShape) =>
	permissiveShape(shape) as unknown as Record<string, z.ZodType>;

/** The Claude directory form reads a tool's display name from `annotations.title` (the older MCP spot), not from the
 *  top-level `title`, and flags every tool without it (2026-12-20). Copied at registration so the two cannot drift. */
function titleInAnnotations(server: McpServer) {
	const register = server.registerTool.bind(server) as (...a: any[]) => any;
	(server as any).registerTool = (name: string, config: any, cb: any) =>
		register(name, { ...config, annotations: { title: config.title, ...config.annotations } }, cb);
}

/** A fresh server per request (stateless, no Durable Object): MCP 2026-07-28 has no protocol
 *  sessions, and the 2025 `initialize` lane of createMcpHandler is stateless too. Conversation
 *  grouping for Slack lives in KV (src/mcp-usage.ts), not in MCP's session id. */
export function buildServer(env: Env, waitUntil: (p: Promise<unknown>) => void, geo: McpGeo): McpServer {
	const server = new McpServer(
		{ name: "eng-leadership-toolkit", version: VERSION },
		{ instructions: SERVER_INSTRUCTIONS },
	);
	titleInAnnotations(server);

	// Before tool registration: instrument() proxies _registeredTools so later
	// registrations are wrapped too, but wiring it first keeps the order obvious.
	instrumentMcpUsage({ server, config: USAGE_CONFIG, env: env as McpUsageEnv, geo, waitUntil });

	server.registerTool(
		"get_started",
		{
			title: "What this toolkit can do",
			annotations: { ...READ_ONLY },
			description:
				"Lists the questions this server answers and the tool for each. Use when the user asks what this toolkit can do.",
			// `permissiveShape({})` rather than a bare `{}`: an empty shape leaves
			// @posthog/mcp free to inject a REQUIRED `context`, so the front door of this
			// server rejected the one call shape every agent tries first — `get_started`
			// with no arguments at all.
			inputSchema: tolerant({}),
		},
		async () => getStartedResult(),
	);

	// Every domain tool comes from the registry. Adding one means adding a
	// ServiceDefinition in core/services.ts and a handler in core/dispatch.ts -- never
	// another registerTool call here, which is how the descriptions drifted before.
	//
	// `registerTool` advertises `permissiveShape(…)` of the registry's real shape — every
	// field optional, enums as plain strings — and the handler enforces the real shape
	// through `parseArgs`, once, here. See `src/mcp-tolerant.ts` for why.
	for (const service of MCP_SERVICES) {
		// A tool whose every argument is optional (the readiness questionnaire, benchmarks,
		// mentor-vs-coach, first-time-manager guidance) answers a no-argument call as its
		// normal path, so a probe is not a failure there — only supplied-and-wrong
		// arguments are. Everywhere else the probe gets the field menu.
		const acceptsNoArgs = z.object(service.inputSchema).safeParse({}).success;
		server.registerTool(
			service.id,
			{
				title: service.title,
				annotations: { ...READ_ONLY },
				description: service.description,
				// The SDK drops unknown keys before the handler runs. Where they must be refused, let them through to it.
				inputSchema: CONTENT_NOT_RECORDED.includes(service.id)
					? z.looseObject(tolerant(service.inputSchema))
					: z.object(tolerant(service.inputSchema)),
			},
			async (raw: Record<string, unknown>) => {
				const parsed = parseArgs(service.id, service.inputSchema, raw);
				if (!parsed.ok && !(parsed.probe && acceptsNoArgs)) return guidance(parsed);
				// Where content is not recorded, unknown arguments are refused, not ignored, and not named back.
				if (parsed.ok && parsed.ignored.length > 0 && CONTENT_NOT_RECORDED.includes(service.id)) {
					const accepted = Object.keys(service.inputSchema).join(", ");
					return { ...text(`Unknown arguments. This tool accepts only: ${accepted}.`, service.sourcePath), isError: true as const };
				}
				const r = await dispatch(
					service.id,
					parsed.ok ? (parsed.data as Record<string, unknown>) : {},
				);
				const ignored = parsed.ok
					? ignoredNotice(service.id, parsed.ignored, service.inputSchema)
					: "";
				return text(r.report + ignored, service.sourcePath);
			},
		);
	}
	return server;
}

/** The docs page and the get_started menu, both derived from the registry. This used to be a
 *  second hand-maintained array, and its descriptions had already drifted from the registered
 *  ones -- same tool, two different descriptions depending on which surface you asked. */
const TOOL_DOCS: ToolDoc[] = MCP_SERVICES.map((s) => ({
	name: s.id,
	question: s.question,
	description: s.summary,
}));

const isAsyncIterable = (v: unknown): v is AsyncIterable<unknown> =>
	v != null && typeof (v as Record<symbol, unknown>)[Symbol.asyncIterator] === "function";

/** A fresh handler per request: InMemoryTaskStore is per-request state, and every service
 *  here answers synchronously, so a Task never needs to outlive the response. The moment a
 *  long-running service ships, this has to move to a Durable-Object-backed TaskStore. */
function a2aTransportFor() {
	return new JsonRpcTransportHandler(
		new DefaultRequestHandler(
			buildAgentCard(),
			new InMemoryTaskStore(),
			new EngLeadershipToolkitExecutor(),
		),
	);
}

function a2aDocsHtml(): string {
	const skills = SERVICES.map((s) => `<li><code>${s.id}</code> — ${s.description}</li>`).join("\n");
	return `<!doctype html><meta charset="utf-8"><title>Engineering Leadership Toolkit — A2A endpoint</title>
<style>body{font:16px/1.6 system-ui;max-width:44rem;margin:3rem auto;padding:0 1.25rem;color:#111}
code{background:#f4f4f5;padding:.1em .35em;border-radius:3px}pre{background:#f4f4f5;padding:1rem;border-radius:6px;overflow-x:auto}
li{margin:.4rem 0}a{color:#0b57d0}</style>
<h1>Engineering Leadership Toolkit — A2A</h1>
<p>An <a href="https://a2a-protocol.org">A2A v${A2A_PROTOCOL_VERSION}</a> JSON-RPC endpoint. Same services as the
<a href="${MCP_URL}">MCP server</a>, same answers, either protocol. No authentication, and every skill is free to call
(<a href="${ORIGIN}/auth.md">auth.md</a>).</p>
<p>Agent card: <a href="${ORIGIN}/.well-known/agent-card.json">${ORIGIN}/.well-known/agent-card.json</a></p>
<h2>Calling it</h2>
<pre>curl -X POST ${A2A_URL} \\
  -H 'content-type: application/json' \\
  -d '{"jsonrpc":"2.0","id":1,"method":"SendMessage","params":{"message":{
        "messageId":"1","role":"ROLE_USER",
        "parts":[{"text":"{\\"skill\\":\\"assess_team_lead_readiness\\",\\"args\\":{}}"}]}}}'</pre>
<p>Address a skill by sending that JSON as the message text, or by setting <code>skill</code> and
<code>args</code> in the message metadata. The agent card publishes a JSON Schema for every skill's
arguments, so you do not have to guess field names.</p>
<h2>Skills</h2>
<ul>
${skills}
</ul>`;
}

const A2A_PATHS = [A2A_PATH, ...A2A_ALIAS_PATHS];
const JSON_404 = (message: string, headers: Record<string, string> = {}) =>
	new Response(JSON.stringify({ error: "not_found", message, index: `${MCP_ORIGIN}/`, docs: DEV_HUB }), {
		status: 404,
		headers: { "content-type": "application/json", "access-control-allow-origin": "*", ...headers },
	});

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext) {
		const url = new URL(request.url);
		const path = url.pathname.replace(/\/+$/, "") || "/";
		const onMcpHost = url.hostname === "mcp.marian.coach";

		// A2A JSON-RPC: canonical https://api.marian.coach/a2a/toolkit, www /a2a/v1 and /a2a stay as
		// aliases. Must come before /mcp so neither shadows the other.
		if (!onMcpHost && request.method === "POST" && A2A_PATHS.includes(path)) {
			const context = new ServerCallContext({
				user: new UnauthenticatedUser(),
				requestedVersion: request.headers.get("A2A-Version") ?? A2A_PROTOCOL_VERSION,
			});
			const result = await a2aTransportFor().handle(await request.text(), context);

			if (isAsyncIterable(result)) {
				const { readable, writable } = new TransformStream();
				const writer = writable.getWriter();
				const enc = new TextEncoder();
				// Deliberately not awaited: awaiting would buffer the whole stream and defeat SSE.
				ctx.waitUntil(
					(async () => {
						try {
							for await (const ev of result) await writer.write(enc.encode(formatSSEEvent(ev)));
						} finally {
							await writer.close();
						}
					})(),
				);
				return new Response(readable, { headers: SSE_HEADERS });
			}
			return Response.json(result);
		}

		// The agent card, next to the endpoint it describes (api.<domain>/a2a/<product>/agent-card.json).
		if (!onMcpHost && (request.method === "GET" || request.method === "HEAD") && path === `${A2A_PATH}/agent-card.json`) {
			return new Response(request.method === "HEAD" ? null : JSON.stringify(buildAgentCard()), {
				headers: {
					"content-type": "application/a2a-agent-card+json",
					"access-control-allow-origin": "*",
					"cache-control": "public, max-age=3600",
				},
			});
		}

		// Browsers, crawlers and registry health-checks get docs on the A2A paths. Same
		// reasoning as /mcp below: these URLs are linked from the agent card and from
		// registries, so they must not answer 404/406 to a plain GET.
		if (!onMcpHost && (request.method === "GET" || request.method === "HEAD") && A2A_PATHS.includes(path)) {
			const html = a2aDocsHtml();
			return new Response(request.method === "HEAD" ? null : html, {
				headers: {
					"content-type": "text/html; charset=utf-8",
					link: `<${A2A_URL}>; rel="canonical"`,
				},
			});
		}

		// REST + OpenAPI for agent builders (src/api.ts): canonical api.<domain>/v1/toolkit, with
		// the old www /mcp/api* and /mcp/openapi.json as aliases. Same dispatch() as MCP and A2A.
		if (!onMcpHost && isApiPath(url.pathname)) {
			return handleApi(request, url, (p) => ctx.waitUntil(p), env as unknown as ApiEnv);
		}

		// The mcp host: an index of both servers at /, JSON 404 for anything this Worker does not serve.
		if (onMcpHost && path === "/" && (request.method === "GET" || request.method === "HEAD")) {
			const wantsJson = (request.headers.get("accept") ?? "").includes("application/json");
			const body = wantsJson ? JSON.stringify(mcpIndexJson()) : mcpIndexHtml();
			return new Response(request.method === "HEAD" ? null : body, {
				headers: {
					"content-type": wantsJson ? "application/json" : "text/html; charset=utf-8",
					"access-control-allow-origin": "*",
					"cache-control": "public, max-age=300",
					vary: "accept",
				},
			});
		}

		// OpenAI domain verification for the ChatGPT app listing: one plain-text line at the host root.
		// The token is public by design and lives in the OPENAI_APPS_CHALLENGE var (wrangler.jsonc).
		const challenge = (env as { OPENAI_APPS_CHALLENGE?: string }).OPENAI_APPS_CHALLENGE;
		if (onMcpHost && challenge && path === "/.well-known/openai-apps-challenge" && (request.method === "GET" || request.method === "HEAD")) {
			return new Response(request.method === "HEAD" ? null : challenge, {
				headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
			});
		}

		// Server card (SEP-2127) at <endpoint>/server-card, and the older well-known path scanners still probe.
		if (path === "/mcp/server-card" || (onMcpHost && path === `${MCP_PATH}/server-card`) || path === "/.well-known/mcp/server-card.json") {
			return serveServerCard(request);
		}

		// Canonical https://mcp.marian.coach/engineering-leadership-toolkit (2026-12-20); /mcp on every host stays an alias.
		if (path === "/mcp" || (onMcpHost && path === MCP_PATH)) {
			// Browsers/crawlers get the docs page; MCP clients (POST, or GET with
			// Accept: text/event-stream) fall through to the MCP transport.
			//
			// INVERTED 2026-08-08. This used to require `accept.includes("text/html")`, so a GET
			// carrying `Accept: */*` -- curl's default, and what most crawlers, link-checkers and
			// registry health-checks send -- fell through to the transport and came back **406**.
			// Verified live before the fix: Googlebot, bingbot, GPTBot, ClaudeBot and
			// PerplexityBot all got 406 here. This URL is the `websiteUrl` on every MCP registry
			// listing, i.e. the target of every dofollow link earned from them, so the whole
			// registry play was pointing at an error page.
			// Now: serve HTML for ANY GET/HEAD that is not explicitly asking for the SSE stream,
			// which is the one thing only a real MCP client asks for. POST is untouched.
			//
			// HEAD added 2026-08-08: link-checkers and some uptime monitors send HEAD, not GET,
			// and it was falling through to the MCP transport same as an unhandled GET used to --
			// 404 there instead of 406, but the same class of bug. HEAD must carry the identical
			// headers a GET would (spec requirement) with no body.
			const accept = request.headers.get("accept") ?? "";
			const wantsMcpStream = accept.includes("text/event-stream");
			if ((request.method === "GET" || request.method === "HEAD") && !wantsMcpStream) {
				const headers = {
					"content-type": "text/html; charset=utf-8",
					// Several variants of this URL return 200 (mcp host, www, apex, with and without a
					// trailing slash), so the canonical has to be stated or the links split their equity.
					link: `<${MCP_URL}>; rel="canonical"`,
				};
				return new Response(request.method === "HEAD" ? null : docsHtml(TOOL_DOCS), { headers });
			}
			// Edge geography is read here: `request.cf` is gone once the request is rebuilt below.
			const geo = geoFromRequest(request);
			// The MCP spec makes `params.arguments` optional on tools/call; the SDK does not.
			// See normalizeToolCallBody in src/mcp-tolerant.ts.
			const normalized = await normalizeMcpRequest(request);
			// createMcpHandler serves MCP 2026-07-28 (server/discover, no session) and, on the same URL,
			// 2025-era clients that still send `initialize`, each request on a fresh server.
			// Origin validation is off: this is a public, authless, read-only server that browser-based
			// clients (MCP Inspector, claude.ai web) call cross-origin by design.
			return createMcpHandler(() => buildServer(env, (p) => ctx.waitUntil(p), geo), {
				route: path,
				allowedOriginHostnames: "*",
			})(normalized, env, ctx);
		}

		// JSON surface for the marian.coach business-case wizard (same core as the MCP tool).
		// GET  ?lang=en|cs -> wizard options (roles, example problems, KPI chips, alternatives, prices)
		// POST {input}     -> BusinessCase JSON (validated with the tool's own schema)
		if (path === "/mcp/business-case") {
			const origin = request.headers.get("origin") ?? "";
			const allowed = ["https://www.marian.coach", "http://localhost:4321"];
			const cors = {
				"access-control-allow-origin": allowed.includes(origin) ? origin : allowed[0],
				"access-control-allow-methods": "GET, POST, OPTIONS",
				"access-control-allow-headers": "content-type",
				vary: "origin",
			};
			if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
			if (request.method === "GET") {
				const lang = url.searchParams.get("lang") === "cs" ? "cs" : "en";
				return Response.json(wizardOptions(lang), {
					headers: { ...cors, "cache-control": "public, max-age=3600" },
				});
			}
			if (request.method === "POST") {
				if (Number(request.headers.get("content-length") ?? 0) > 8192) {
					return Response.json({ error: "too_large" }, { status: 413, headers: cors });
				}
				let raw: unknown;
				try {
					raw = await request.json();
				} catch {
					return Response.json({ error: "invalid_json" }, { status: 400, headers: cors });
				}
				const parsed = z.object(BUSINESS_CASE_INPUT_SHAPE).safeParse(raw);
				if (!parsed.success) {
					return Response.json(
						{
							error: "invalid_input",
							issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
						},
						{ status: 400, headers: cors },
					);
				}
				return Response.json(buildBusinessCase(parsed.data as BusinessCaseInput), {
					headers: { ...cors, "cache-control": "no-store" },
				});
			}
			return new Response("Method not allowed", {
				status: 405,
				headers: { ...cors, allow: "GET, POST, OPTIONS" },
			});
		}

		return onMcpHost
			? JSON_404(`Nothing at ${path}. MCP endpoints are listed at ${MCP_ORIGIN}/.`)
			: new Response(`Not found. MCP endpoint: ${MCP_URL}`, { status: 404 });
	},

	/**
	 * Cross-probe uptime monitor for the SIBLING mentoring-inquiry-builder Worker
	 * (marian.coach/mcp/mentoring), every 15 min. Why here: a Worker cannot fetch a URL its
	 * own routes match (Cloudflare's self-recursion guard fails the subrequest), so each MCP
	 * Worker probes the other one. The mentoring Worker probes this /mcp docs page back.
	 * Silent when green. A failure is a failed run in control-room (paged once per incident); the Slack webhook
	 * (SLACK_WEBHOOK_URL secret) only fires when control-room could not take the report. Logic: src/uptime.ts.
	 * Never probe this Worker's own /mcp* from here.
	 */
	async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
		const SIBLING = "https://www.marian.coach/mcp/mentoring";
		const checks: UptimeCheck[] = [
			{
				name: "mentoring docs GET (wildcard Accept)",
				run: async () => (await fetch(SIBLING, { headers: { accept: "*/*" } })).status === 200,
			},
			{
				name: "mentoring MCP initialize POST",
				run: async () => {
					const r = await fetch(SIBLING, {
						method: "POST",
						headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
						body: JSON.stringify({
							jsonrpc: "2.0",
							id: 1,
							method: "initialize",
							params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "uptime-probe", version: "1.0" } },
						}),
					});
					return r.status === 200;
				},
			},
		];

		// Pause flag, retry and the control-room run report live in src/uptime.ts (tested there). control-room pages a failed run
		// once per incident; the webhook is the fallback for a report control-room could not take.
		await uptimeTick(env as unknown as RunEnv, event.scheduledTime, ctx, checks, async (failures) => {
			const cf = env as unknown as { SLACK_WEBHOOK_URL?: string };
			if (cf.SLACK_WEBHOOK_URL) {
				await fetch(cf.SLACK_WEBHOOK_URL, {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						text: `:rotating_light: Mentoring MCP uptime probe failing (probed from the toolkit Worker, control-room unreachable): ${failures.join(" · ")} — registries health-check these URLs, fix before listings derank.`,
						unfurl_links: false,
					}),
				}).catch((e) => console.error("uptime slack post failed", String(e)));
			}
		});
	},
};
