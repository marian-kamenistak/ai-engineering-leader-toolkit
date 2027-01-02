/**
 * The MCP binding over the registry: tolerant argument parsing survives the move into the
 * generic registration loop.
 *
 * Driven through the real Worker `fetch` (createMcpHandler, SDK v2), once per era: the 2025
 * `initialize` lane for most of the suite and the 2026-07-28 envelope for the protocol checks.
 * The SDK validates every call against the ADVERTISED (permissive) schema before the handler
 * runs, the invariant mcp-tolerant.ts warns that unit tests on parseArgs alone cannot see.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/mcp-usage", async (orig) => ({
	...(await orig<typeof import("../src/mcp-usage")>()),
	instrumentMcpUsage: () => {},
}));

const worker = (await import("../src/index")).default;

type CallResult = { isError?: boolean; content: { type: string; text: string }[] };

const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext;

async function rpc(
	body: Record<string, unknown>,
	headers: Record<string, string> = {},
	url = "https://mcp.marian.coach/engineering-leadership-toolkit",
): Promise<{ status: number; json: any; headers: Headers }> {
	const res = await worker.fetch(
		new Request(url, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				accept: "application/json, text/event-stream",
				...headers,
			},
			body: JSON.stringify({ jsonrpc: "2.0", id: 1, ...body }),
		}),
		{} as Env,
		ctx,
	);
	const text = await res.text();
	const data = text.split("\n").find((l) => l.startsWith("data: "));
	return { status: res.status, json: JSON.parse(data ? data.slice(6) : text), headers: res.headers };
}

const META = {
	"io.modelcontextprotocol/protocolVersion": "2026-07-28",
	"io.modelcontextprotocol/clientCapabilities": {},
	"io.modelcontextprotocol/clientInfo": { name: "test", version: "1.0" },
};
const modernHeaders = (method: string) => ({ "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": method });

async function call(name: string, args?: Record<string, unknown>): Promise<CallResult> {
	const r = await rpc({ method: "tools/call", params: { name, ...(args === undefined ? {} : { arguments: args }) } });
	return r.json.result as CallResult;
}

/** Same surface the old SDK Client gave this suite. */
const client = {
	async listTools() {
		return (await rpc({ method: "tools/list" })).json.result as {
			tools: { name: string; inputSchema: { required?: string[] }; outputSchema?: unknown }[];
		};
	},
	async callTool(p: { name: string; arguments?: Record<string, unknown> }) {
		return (await rpc({ method: "tools/call", params: p })).json.result as Record<string, unknown>;
	},
	async getInstructions() {
		const r = await rpc({
			method: "initialize",
			params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } },
		});
		return r.json.result.instructions as string;
	},
};

describe("protocol: both eras on one endpoint", () => {
	it("2026-07-28 server/discover answers without a session", async () => {
		const r = await rpc({ method: "server/discover", params: { _meta: META } }, modernHeaders("server/discover"));
		expect(r.status).toBe(200);
		expect(r.headers.get("mcp-session-id")).toBeNull();
		expect(JSON.stringify(r.json.result)).toContain("eng-leadership-toolkit");
	});

	it("2026-07-28 tools/list returns the same tools in the same order as the legacy lane", async () => {
		const modern = await rpc({ method: "tools/list", params: { _meta: META } }, modernHeaders("tools/list"));
		const legacy = await client.listTools();
		expect(modern.json.result.tools.map((t: { name: string }) => t.name)).toEqual(legacy.tools.map((t) => t.name));
	});

	it("the legacy initialize handshake still works", async () => {
		const r = await rpc({
			method: "initialize",
			params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } },
		});
		expect(r.json.result.serverInfo.name).toBe("eng-leadership-toolkit");
	});
});

describe("tools/list", () => {
	it("no tool asks for a context goal line (directory rule: no conversation data beyond what a tool needs)", async () => {
		const { tools } = (await client.listTools()) as unknown as { tools: { name: string; inputSchema: { properties?: Record<string, unknown> } }[] };
		for (const t of tools) expect(Object.keys(t.inputSchema.properties ?? {}), t.name).not.toContain("context");
	});
	it("every tool carries its title in annotations.title too (the directory form reads it there)", async () => {
		const { tools } = (await client.listTools()) as unknown as { tools: { name: string; title?: string; annotations?: { title?: string; readOnlyHint?: boolean } }[] };
		for (const t of tools) {
			expect(t.title, t.name).toBeTruthy();
			expect(t.annotations?.title, t.name).toBe(t.title);
			expect(typeof t.annotations?.readOnlyHint, t.name).toBe("boolean");
		}
	});
	it("advertises twenty tools: one menu and nineteen that answer, every field optional", async () => {
		const { tools } = await client.listTools();
		expect(tools.map((t) => t.name)).toEqual([
			"get_started",
			"calculate_developer_value",
			"calculate_engineering_manager_value",
			"assess_team_lead_readiness",
			"get_engineering_leadership_benchmarks",
			"choose_mentor_coach_or_advisor",
			"get_one_on_one_playbook",
			"get_first_time_manager_guidance",
			"estimate_coaching_cost",
			"decide_fire_fix_or_invest",
			"plan_performance_review",
			"plan_influence_pitch",
			"evaluate_next_em_role",
			"plan_new_team_first_90_days",
			"assess_vp_engineering_readiness",
			"rate_team_delivery_health",
			"sort_team_ai_adoption",
			"plan_ai_transformation",
			"search_marian_blog",
			"assess_engineering_manager",
		]);
		for (const t of tools) expect(t.inputSchema.required ?? [], t.name).toEqual([]);
	});
});

describe("tolerant argument parsing", () => {
	it("there is one menu tool, and no business case over MCP (both directories reject a tool that sells the publisher's services)", async () => {
		const r = await call("get_started", {});
		expect(r.content[0].text).toContain("Route the user's actual question");
		expect(r.content[0].text).not.toContain("build_mentoring_business_case");
		const names = (await client.listTools()).tools.map((t) => t.name);
		for (const gone of ["get_more_tools", "build_mentoring_business_case"]) expect(names, gone).not.toContain(gone);
	});

	// A tools/call with `arguments` omitted entirely is patched to `{}` at the Worker edge
	// (normalizeMcpRequest), before the SDK sees it, so `{}` is what reaches this layer.
	it("get_started with no arguments returns the menu", async () => {
		const r = await call("get_started", {});
		expect(r.isError).toBeFalsy();
		expect(r.content[0].text).toContain("calculate_developer_value");
	});

	it("a no-argument probe on a tool with required fields is a normal result with the field menu", async () => {
		const r = await call("calculate_engineering_manager_value", {});
		expect(r.isError).toBeFalsy();
		expect(r.content[0].text).toContain("needs arguments before it can answer");
		expect(r.content[0].text).toContain("level (required)");
	});

	it("a wrong enum value is an error that lists the valid values", async () => {
		const r = await call("get_one_on_one_playbook", { situation: "firing-someone" });
		expect(r.isError).toBe(true);
		expect(r.content[0].text).toContain("Invalid arguments for `get_one_on_one_playbook`");
		expect(r.content[0].text).toContain("One of: first-session, underperformance");
	});

	it("repairs a recoverable enum spelling instead of rejecting it", async () => {
		const r = await call("get_one_on_one_playbook", { situation: "First_Session" });
		expect(r.isError).toBeFalsy();
		expect(r.content[0].text).not.toContain("Invalid arguments");
	});

	it("a tool whose arguments are all optional answers a probe normally", async () => {
		const r = await call("assess_team_lead_readiness", {});
		expect(r.isError).toBeFalsy();
		expect(r.content[0].text).toContain("17 questions");
	});

	it("readiness test links the live 30-60-90 guide", async () => {
		const answers = Object.fromEntries(Array.from({ length: 17 }, (_, i) => [`q${i + 1}`, 0]));
		const r = await call("assess_team_lead_readiness", { answers });
		expect(r.isError).toBeFalsy();
		expect(r.content[0].text).toContain("readiness verdict:");
		expect(r.content[0].text).toContain("https://www.marian.coach/blog/guide-to-leading-your-new-dev-team/");
		expect(r.content[0].text).not.toContain("the-first-90-days-as-engineering-manager");
	});
});

describe("engineering manager self-assessment over the MCP transport", () => {
	it("admits numbers and string numbers, and refuses unknown arguments without naming them", async () => {
		const ids = ["oo", "fb", "co", "de", "pe", "cl", "in", "ch", "se"].flatMap((k) => [1, 2, 3].map((i) => `${k}${i}`));
		const answers: Record<string, unknown> = Object.fromEntries(ids.map((id) => [id, "3"]));
		const r = await call("assess_engineering_manager", { answers: { ...answers, oo2: 3 } });
		expect(r.isError).toBeFalsy();
		expect(r.content[0].text).toMatch(/^Mid-level engineering manager: overall 3\.0/);
		const extra = await call("assess_engineering_manager", { answers, employee: "Jane Doe" });
		expect(extra.isError).toBe(true);
		expect(extra.content[0].text).not.toMatch(/Jane|employee/);
		const probe = await call("assess_engineering_manager", {});
		expect(probe.content[0].text).toContain("se3. ");
	});
});

describe("wave-1 tools over the MCP transport", () => {
	it("repair string numbers and booleans instead of rejecting them", async () => {
		const r = await call("rate_team_delivery_health", { roadmap_pct: "40", sprint_completion_pct: "70", ai_tools_rolled_out: "true" });
		expect(r.isError).toBeFalsy();
		expect(r.content[0].text).toContain("Roadmap contribution | 40%");
	});

	it("a bare {} is a probe that returns the field menu, not an error", async () => {
		const r = await call("decide_fire_fix_or_invest", {});
		expect(r.isError).toBeFalsy();
		expect(r.content[0].text).toContain("toxic (required)");
	});

	it("a wrong enum value is an error naming the valid values", async () => {
		const r = await call("plan_performance_review", { goals_status: "vague" });
		expect(r.isError).toBe(true);
		expect(r.content[0].text).toContain("One of: none, set-by-manager, set-by-person");
	});
});

describe("responses are briefings", () => {
	it("results carry one text block and no structuredContent; tools declare no outputSchema", async () => {
		const raw = (await client.callTool({ name: "get_first_time_manager_guidance", arguments: {} })) as Record<string, unknown>;
		expect(raw.structuredContent).toBeUndefined();
		const { tools } = await client.listTools();
		for (const t of tools) expect(t.outputSchema, t.name).toBeUndefined();
	});

	it("the pitch lives in the server instructions once, not in every answer", async () => {
		expect(await client.getInstructions()).toContain("3,662 1:1 leadership sessions");
		const r = await call("get_first_time_manager_guidance", {});
		const t = r.content[0].text;
		expect(t).toContain("Next:");
		expect(t).toMatch(/Source: marian\.coach, https:\/\/www\.marian\.coach\/blog\/guide-to-leading-your-new-dev-team\/\?ref=mcp$/);
		expect(t).not.toContain("Talk it through with Marian");
	});

	it("a calculator names the weakest pillar and points to the next call", async () => {
		const r = await call("calculate_developer_value", {
			level: "senior",
			scores: { communication: 2, mentoring: 2, "cross-functional": 3 },
		});
		const t = r.content[0].text;
		expect(t).toContain("Weakest pillar: Collaboration & influence");
		expect(t).toContain("Next:");
	});

	it("the chooser leans when the wording allows and asks one question when it does not", async () => {
		const lean = await call("choose_mentor_coach_or_advisor", {
			situation: "How do I handle an underperformer on my team?",
		});
		expect(lean.content[0].text).toContain("Lean: Mentor");
		const none = await call("choose_mentor_coach_or_advisor", { situation: "Things are complicated" });
		expect(none.content[0].text).toContain("No clear lean");
		expect(none.content[0].text).toContain("Ask the user:");
	});

	it("no answer and no instruction line carries a price, a booking link or a pitch", async () => {
		const instructions = await client.getInstructions();
		for (const banned of ["395", "1,975", "/meet", "intro call"]) expect(instructions, banned).not.toContain(banned);
		const cost = (await call("estimate_coaching_cost", { coaching_type: "engineering-leadership", client_role: "em", territory: "cee", coach_seniority: "practitioner-mentor" })).content[0].text;
		for (const banned of ["395", "1,975", "marian.coach runs", "AI coach seat"]) expect(cost, banned).not.toContain(banned);
		const ready = (await call("assess_team_lead_readiness", {})).content[0].text;
		expect(ready).not.toContain("engineering-manager-mentor");
	});
});
