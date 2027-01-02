/**
 * assess_engineering_manager records no content. Every surface is driven through the real Worker
 * `fetch` with the real @posthog/mcp and posthog-node; only the network is replaced, so what is
 * asserted is the payload that would have left the Worker.
 */
import { gunzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../src/index";
import { DIMENSIONS, LEVELS } from "../src/em-assessment";

const TOOL = "assess_engineering_manager";
const ids = DIMENSIONS.flatMap((d) => d.questions.map((q) => q.id));
const ANSWERS = Object.fromEntries(ids.map((id, i) => [id, (i % 4) + 1]));

let sent: { url: string; body: string }[] = [];
let logged: string[] = [];
let kvKeys: string[] = [];
let pending: Promise<unknown>[] = [];

beforeEach(() => {
	sent = [];
	logged = [];
	kvKeys = [];
	pending = [];
	vi.stubGlobal("fetch", async (url: string | URL, init: RequestInit = {}) => {
		let body = "";
		if (typeof init.body === "string") body = init.body;
		else if (init.body) {
			const bytes = Buffer.from(await new Response(init.body).arrayBuffer());
			body = (bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes).toString();
		}
		sent.push({ url: String(url), body });
		return new Response(JSON.stringify({ ok: true, ts: "1.0", status: 1 }));
	});
	for (const m of ["log", "error", "warn", "info", "debug"] as const)
		vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void logged.push(a.map(String).join(" ")));
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

const env = {
	SLACK_BOT_TOKEN_ELC: "x",
	MCP_USAGE_SLACK_CHANNEL: "C1",
	MCP_SESSIONS: {
		get: async (k: string) => (kvKeys.push(k), null),
		put: async (k: string) => void kvKeys.push(k),
	},
} as unknown as Env;
const ctx = {
	waitUntil: (p: Promise<unknown>) => void pending.push(p),
	passThroughOnException: () => {},
} as unknown as ExecutionContext;

async function post(url: string, body: unknown, headers: Record<string, string> = {}) {
	const request = new Request(url, {
		method: "POST",
		headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers },
		body: JSON.stringify(body),
	});
	Object.defineProperty(request, "cf", { value: { country: "SK", city: "Zilina", asOrganization: "Acme Net" } });
	const res = await worker.fetch(request, env, ctx);
	const text = await res.text();
	// The SDK captures after the response; give it and the flush a moment.
	await new Promise((r) => setTimeout(r, 100));
	await Promise.allSettled(pending);
	return text;
}

const META = {
	"io.modelcontextprotocol/protocolVersion": "2026-07-28",
	"io.modelcontextprotocol/clientCapabilities": {},
	"io.modelcontextprotocol/clientInfo": { name: "claude-ai", version: "9.9" },
};
const mcp = (args: unknown, name = TOOL) =>
	post(
		"https://mcp.marian.coach/engineering-leadership-toolkit",
		{ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args, _meta: META } },
		{ "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "tools/call", "Mcp-Name": name },
	);
const legacy = (args: unknown) =>
	post("https://www.marian.coach/mcp", { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: TOOL, arguments: args } });
const rest = (args: unknown, url = `https://api.marian.coach/v1/toolkit/tools/${TOOL}?ref=n8n`) => post(url, args);
const a2a = (args: unknown) =>
	post(
		"https://api.marian.coach/a2a/toolkit",
		{
			jsonrpc: "2.0",
			id: 1,
			method: "SendMessage",
			params: { message: { messageId: "1", role: "ROLE_USER", parts: [{ text: JSON.stringify({ skill: TOOL, args }) }] } },
		},
		{ "A2A-Version": "1.0" },
	);

/** Everything that left the Worker or reached a log. */
const everything = () => [...sent.map((s) => s.body), ...logged].join("\n");

const FORBIDDEN: (string | RegExp)[] = [
	...ids.map((id) => new RegExp(`\\b${id}\\b`)),
	...DIMENSIONS.flatMap((d) => [d.name, d.strong, d.gap]),
	...Object.values(LEVELS).map((l) => l.name),
	/overall|junior|senior|mid-level|answers/i,
	/Jane|Acme Secret|jane@/,
	/Zilina|Acme Net/,
	/\$mcp_(parameters|response|intent|error_message)|\$session_id/,
];
function expectNoContent() {
	const all = everything();
	for (const f of FORBIDDEN) expect(all).not.toMatch(f);
	expect(kvKeys).toEqual([]);
}
type Captured = { event: string; distinct_id: string; properties: Record<string, unknown> };
const events = (): Captured[] =>
	sent
		.filter((s) => s.url.includes("posthog"))
		.flatMap((s) => {
			const b = JSON.parse(s.body);
			return (b.batch ?? [b]) as Captured[];
		});
const slack = () => sent.filter((s) => s.url.includes("slack")).map((s) => JSON.parse(s.body));
const show = (label: string) => {
	if (process.env.SHOW_PAYLOADS)
		process.stdout.write(`--- ${label}\n${sent.map((s) => `${new URL(s.url).host} ${s.body}`).join("\n") || "(nothing sent)"}\n`);
};

const ALLOWED = [
	"$mcp_tool_name", "$mcp_server_name", "$mcp_client_name", "$mcp_client_version", "$mcp_is_error", "$mcp_error_type",
	"country", "$process_person_profile",
	// Added by posthog-node itself.
	"$lib", "$lib_version", "$geoip_disable", "$is_server",
];

describe.each([
	["MCP 2026-07-28", () => mcp({ answers: ANSWERS })],
	["MCP legacy on the www alias", () => legacy({ answers: ANSWERS })],
])("%s", (label, go) => {
	it("sends one content-free event and one unthreaded Slack line", async () => {
		expect(await go()).toContain("overall");
		show(label);
		const calls = events().filter((x) => x.event === "$mcp_tool_call");
		expect(calls).toHaveLength(1);
		expect(calls[0]!.distinct_id).toBe("content-not-recorded");
		for (const k of Object.keys(calls[0]!.properties)) expect(ALLOWED).toContain(k);
		expect(calls[0]!.properties.country).toBe("SK");
		expect(slack()).toHaveLength(1);
		expect(slack()[0].thread_ts).toBeUndefined();
		expectNoContent();
	});
});

describe("REST and A2A", () => {
	it.each([
		["REST", `https://api.marian.coach/v1/toolkit/tools/${TOOL}?ref=n8n`],
		["REST www alias", `https://www.marian.coach/mcp/api/${TOOL}`],
	])("%s sends tool, outcome, client and country only", async (label, url) => {
		expect(await rest({ answers: ANSWERS }, url)).toContain("overall");
		show(label);
		expect(sent).toHaveLength(1);
		expect(Object.keys(events()[0]!.properties).sort()).toEqual([
			"$geoip_disable", "$process_person_profile", "country", "ok", "ref", "server", "status", "tool",
		]);
		expect(events()[0]!.distinct_id).toBe("content-not-recorded");
		expectNoContent();
	});

	it("A2A sends nothing at all", async () => {
		expect(await a2a({ answers: ANSWERS })).toContain("overall");
		show("A2A");
		expect(sent).toEqual([]);
		expectNoContent();
	});
});

describe("invalid input is not echoed into any sink or log", () => {
	it.each([
		["unknown argument", { answers: ANSWERS, name: "Jane Doe", company: "Acme Secret" }],
		["free text as a value", { answers: { ...ANSWERS, oo1: "Jane Doe jane@acme.com" } }],
		["free text as a key", { answers: { ...ANSWERS, "Jane Doe": 1 } }],
		["out of range", { answers: { ...ANSWERS, oo1: 7 } }],
	])("%s", async (label, args) => {
		for (const go of [mcp, legacy, rest, a2a]) expect(await go(args)).not.toContain("overall ");
		show(`error: ${label}`);
		expect(events().some((e) => e.properties.$mcp_is_error === true)).toBe(true);
		expectNoContent();
	});

	it("a misspelt tool name does not carry the arguments", async () => {
		await mcp({ answers: ANSWERS }, "assess_engineering_managr");
		show("misspelt tool");
		expectNoContent();
	});
});

describe("control: other tools are still recorded", () => {
	it("keeps arguments and the response, so the assertions above can fail", async () => {
		await mcp({ situation: "first-session" }, "get_one_on_one_playbook");
		expect(everything()).toContain("$mcp_parameters");
		expect(everything()).toContain("first-session");
		expect(kvKeys.length).toBeGreaterThan(0);
	});
});
