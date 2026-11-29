/**
 * REST layer for agent builders (ai-mcp-launch Phase 9, brief mc-mcp-agent-builders P0).
 *
 *   GET  /mcp/api                 -> tool index (id, question, summary, schema link)
 *   POST /mcp/api/<tool_id>       -> { tool, data, report_markdown, source }
 *   GET  /mcp/api/<tool_id>       -> that tool's input JSON Schema + an example call
 *   GET  /mcp/openapi.json        -> OpenAPI 3.1 spec, generated from SERVICES
 *
 * Same dispatch() as the MCP and A2A transports, so the three cannot drift. Machine consumers
 * (SDKs, the n8n node, LangChain wrappers) read `data`; `report_markdown` is the briefing an
 * agent can paste into context. Never parse `report_markdown` from code: its shape changes
 * per call (response-design.md, "Machine consumers").
 *
 * Public, read-only and free, so CORS is `*`. `?ref=` (or header `x-client`) names the
 * integration for the PostHog `api_call` event: sdk, n8n, langchain, gpt, plugin, curl.
 */

import { z } from "zod";
import { SITE } from "./content";
import { dispatch, InvalidArgumentsError, UnknownServiceError } from "./core/dispatch";
import { SERVICES } from "./core/services";

const API_PATH = "/mcp/api";
export const OPENAPI_PATH = "/mcp/openapi.json";
const VERSION = "1.9.0";
const POSTHOG_KEY = "phc_xEinqUjuFui3wB6suwDFAMjQkF9g3G6GcrdqsZQ98dCW";

const CORS = {
	"access-control-allow-origin": "*",
	"access-control-allow-methods": "GET, POST, OPTIONS",
	"access-control-allow-headers": "content-type, x-client",
};

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
	Response.json(body, { status, headers: { ...CORS, ...extra } });

const inputSchema = (id: string) => {
	const s = SERVICES.find((x) => x.id === id);
	return s ? z.toJSONSchema(z.object(s.inputSchema).strict()) : undefined;
};

export function isApiPath(pathname: string): boolean {
	const p = pathname.replace(/\/$/, "");
	return p === API_PATH || p.startsWith(`${API_PATH}/`) || p === OPENAPI_PATH;
}

export function openApiSpec(): Record<string, unknown> {
	const paths: Record<string, unknown> = {};
	for (const s of SERVICES) {
		paths[`${API_PATH}/${s.id}`] = {
			post: {
				operationId: s.id,
				summary: s.question,
				description: s.description,
				tags: s.tags,
				requestBody: {
					required: true,
					content: {
						"application/json": {
							schema: { $ref: `#/components/schemas/${s.id}_input` },
						},
					},
				},
				responses: {
					"200": {
						description: "Result: typed data plus the markdown briefing",
						content: {
							"application/json": {
								schema: { $ref: "#/components/schemas/ToolResult" },
							},
						},
					},
					"400": {
						description: "Invalid arguments; the message lists the accepted ones",
					},
				},
			},
		};
	}
	const schemas: Record<string, unknown> = {
		ToolResult: {
			type: "object",
			required: ["tool", "report_markdown", "source"],
			properties: {
				tool: { type: "string" },
				data: {
					type: ["object", "null"],
					description: "Typed fields, when the tool has them",
				},
				report_markdown: {
					type: "string",
					description: "The briefing for an agent's context. Do not parse it.",
				},
				source: { type: "string", format: "uri" },
			},
		},
	};
	for (const s of SERVICES) schemas[`${s.id}_input`] = inputSchema(s.id);
	return {
		openapi: "3.1.0",
		info: {
			title: "Engineering Leadership Toolkit API",
			version: VERSION,
			description:
				"Free, read-only engineering-leadership tools by Marian (marian.coach), grounded in 3,662 1:1 leadership sessions with 317 engineering leaders. Same logic as the MCP server at https://www.marian.coach/mcp. No key, no signup. Attribute as: Source: marian.coach.",
			contact: { name: "Marian", url: `${SITE}/`, email: "marian@marian.coach" },
			license: { name: "MIT", url: "https://opensource.org/licenses/MIT" },
		},
		externalDocs: { url: `${SITE}/mcp`, description: "MCP server docs and connect guides" },
		servers: [{ url: SITE }],
		paths,
		components: { schemas },
	};
}

function track(id: string, ref: string, ok: boolean, waitUntil: (p: Promise<unknown>) => void) {
	waitUntil(
		fetch("https://eu.i.posthog.com/capture/", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				api_key: POSTHOG_KEY,
				event: "api_call",
				distinct_id: `api:${ref}`,
				properties: {
					tool: id,
					ref,
					ok,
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
): Promise<Response> {
	if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
	const path = url.pathname.replace(/\/$/, "");
	const ref = (url.searchParams.get("ref") ?? request.headers.get("x-client") ?? "direct").slice(
		0,
		40,
	);

	// The caller's integration name rides on the Source link so marian.coach analytics can split
	// the traffic it sends (sdk-js, n8n, langchain, gpt). Anything outside [a-z0-9-] is dropped;
	// nothing usable left means plain "api".
	const sourceRef =
		(url.searchParams.get("ref") ?? request.headers.get("x-client") ?? "")
			.toLowerCase()
			.replace(/[^a-z0-9-]/g, "")
			.slice(0, 30) || "api";

	if (path === OPENAPI_PATH) {
		return json(openApiSpec(), 200, { "cache-control": "public, max-age=3600" });
	}

	if (path === API_PATH) {
		return json({
			name: "Engineering Leadership Toolkit API",
			version: VERSION,
			openapi: `${SITE}${OPENAPI_PATH}`,
			mcp: `${SITE}/mcp`,
			usage: `POST ${SITE}${API_PATH}/<tool> with a JSON body of the tool's arguments.`,
			tools: SERVICES.map((s) => ({
				id: s.id,
				question: s.question,
				summary: s.summary,
				endpoint: `${SITE}${API_PATH}/${s.id}`,
			})),
			links: {
				marian_coach: `${SITE}/`,
				engineering_leaders_community: "https://www.engineeringleaders.io/",
			},
		});
	}

	const id = path.slice(API_PATH.length + 1);
	const service = SERVICES.find((s) => s.id === id);
	if (!service) {
		return json(
			{
				error: "unknown_tool",
				message: `No tool "${id}".`,
				tools: SERVICES.map((s) => s.id),
			},
			404,
		);
	}

	if (request.method === "GET") {
		return json({
			tool: id,
			question: service.question,
			description: service.description,
			input_schema: inputSchema(id),
			example: `curl -X POST ${SITE}${API_PATH}/${id} -H 'content-type: application/json' -d '{}'`,
		});
	}
	if (request.method !== "POST") {
		return json({ error: "method_not_allowed" }, 405, { allow: "GET, POST, OPTIONS" });
	}
	if (Number(request.headers.get("content-length") ?? 0) > 16384) {
		return json({ error: "too_large" }, 413);
	}

	let args: Record<string, unknown> = {};
	const text = await request.text();
	if (text.trim()) {
		try {
			const parsed = JSON.parse(text);
			if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))
				throw new Error();
			args = parsed as Record<string, unknown>;
		} catch {
			return json(
				{ error: "invalid_json", message: "Body must be a JSON object of tool arguments." },
				400,
			);
		}
	}

	try {
		const r = await dispatch(id, args);
		track(id, ref, true, waitUntil);
		return json(
			{
				tool: id,
				data: r.data ?? null,
				report_markdown: r.report,
				source: `${SITE}${service.sourcePath}?ref=${sourceRef}`,
			},
			200,
			{ "cache-control": "no-store" },
		);
	} catch (e) {
		track(id, ref, false, waitUntil);
		if (e instanceof InvalidArgumentsError) {
			return json(
				{ error: "invalid_arguments", message: e.message, input_schema: inputSchema(id) },
				400,
			);
		}
		if (e instanceof UnknownServiceError) return json({ error: "unknown_tool" }, 404);
		console.error("api dispatch failed", id, e);
		return json({ error: "internal_error" }, 500);
	}
}
