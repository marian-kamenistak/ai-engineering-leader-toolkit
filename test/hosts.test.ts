/** The host layout: mcp.marian.coach index and 404, server card, A2A card, aliases. */
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/mcp-usage", async (orig) => ({
	...(await orig<typeof import("../src/mcp-usage")>()),
	instrumentMcpUsage: () => {},
}));
const worker = (await import("../src/index")).default;
const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext;
const get = (url: string, headers: Record<string, string> = {}, method = "GET") =>
	worker.fetch(new Request(url, { method, headers }), {} as Env, ctx);

describe("mcp host", () => {
	it("serves an index of all three servers, HTML and JSON", async () => {
		const html = await get("https://mcp.marian.coach/", { accept: "*/*" });
		expect(html.status).toBe(200);
		expect(await html.text()).toContain("https://mcp.marian.coach/intro");
		const json = await get("https://mcp.marian.coach/", { accept: "application/json" });
		const body = (await json.json()) as { servers: { url: string }[]; docs: string };
		expect(body.servers.map((s) => s.url)).toEqual(["https://mcp.marian.coach/engineering-leadership-toolkit", "https://mcp.marian.coach/intro", "https://mcp.marian.coach/ai-companion"]);
		expect(body.docs).toBe("https://www.marian.coach/developers/");
	});

	it("serves the OpenAI domain challenge as one plain-text line, only when the var is set", async () => {
		const url = "https://mcp.marian.coach/.well-known/openai-apps-challenge";
		const r = await worker.fetch(new Request(url), { OPENAI_APPS_CHALLENGE: "tok_123" } as unknown as Env, ctx);
		expect(r.status).toBe(200);
		expect(r.headers.get("content-type")).toBe("text/plain; charset=utf-8");
		expect(await r.text()).toBe("tok_123");
		expect((await get(url)).status).toBe(404);
		const www = await worker.fetch(new Request("https://www.marian.coach/.well-known/openai-apps-challenge"), { OPENAI_APPS_CHALLENGE: "tok_123" } as unknown as Env, ctx);
		expect(www.status).toBe(404);
	});

	it("unknown paths are a 404 JSON pointing at the index", async () => {
		const r = await get("https://mcp.marian.coach/nope");
		expect(r.status).toBe(404);
		expect(r.headers.get("content-type")).toBe("application/json");
		expect(((await r.json()) as { index: string }).index).toBe("https://mcp.marian.coach/");
	});

	it("the docs page on the canonical path and on the /mcp alias names the canonical URL", async () => {
		for (const url of ["https://mcp.marian.coach/engineering-leadership-toolkit", "https://mcp.marian.coach/mcp", "https://www.marian.coach/mcp"]) {
			for (const accept of ["*/*", "text/html", ""]) {
				const r = await get(url, accept ? { accept } : {});
				expect(r.status).toBe(200);
				expect(r.headers.get("link")).toBe('<https://mcp.marian.coach/engineering-leadership-toolkit>; rel="canonical"');
			}
		}
	});

	it("the server card is served under the canonical path too", async () => {
		const r = await get("https://mcp.marian.coach/engineering-leadership-toolkit/server-card");
		expect(r.status).toBe(200);
		expect(((await r.json()) as any).name).toBe("coach.marian/eng-leadership-toolkit");
	});

	it("business-case stays on the new host", async () => {
		const r = await get("https://mcp.marian.coach/mcp/business-case?lang=en");
		expect(r.status).toBe(200);
	});
});

describe("server card", () => {
	it("has the registry name, canonical remote, hub URL, headers and 304", async () => {
		const r = await get("https://mcp.marian.coach/mcp/server-card", { accept: "application/mcp-server-card+json" });
		expect(r.status).toBe(200);
		expect(r.headers.get("content-type")).toBe("application/mcp-server-card+json");
		expect(r.headers.get("access-control-allow-origin")).toBe("*");
		expect(r.headers.get("cache-control")).toBe("public, max-age=3600");
		const card = (await r.json()) as any;
		expect(card.name).toBe("coach.marian/eng-leadership-toolkit");
		expect(card.remotes).toEqual([{ type: "streamable-http", url: "https://mcp.marian.coach/engineering-leadership-toolkit" }]);
		expect(card.websiteUrl).toBe("https://www.marian.coach/developers/");
		expect(card.description.length).toBeLessThanOrEqual(100);
		const etag = r.headers.get("etag")!;
		const again = await get("https://mcp.marian.coach/mcp/server-card", { "if-none-match": etag });
		expect(again.status).toBe(304);
		const legacy = await get("https://mcp.marian.coach/.well-known/mcp/server-card.json");
		expect(legacy.status).toBe(200);
	});

	it("matches server.json", async () => {
		const sj = (await import("../server.json")).default as any;
		const card = (await (await get("https://mcp.marian.coach/mcp/server-card")).json()) as any;
		expect(card.name).toBe(sj.name);
		expect(card.version).toBe(sj.version);
		expect(card.remotes[0].url).toBe(sj.remotes[0].url);
		expect(card.websiteUrl).toBe(sj.websiteUrl);
		expect(card.description).toBe(sj.description);
	});
});

describe("A2A", () => {
	it("the agent card lists the canonical URL and no surname", async () => {
		const r = await get("https://api.marian.coach/a2a/toolkit/agent-card.json");
		const text = await r.text();
		const card = JSON.parse(text);
		expect(card.supportedInterfaces[0].url).toBe("https://api.marian.coach/a2a/toolkit");
		expect(text).not.toContain("Kamenistak");
	});

	it("SendMessage on the canonical and alias paths returns a task", async () => {
		for (const url of ["https://api.marian.coach/a2a/toolkit", "https://www.marian.coach/a2a/v1"]) {
			const r = await worker.fetch(
				new Request(url, {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						jsonrpc: "2.0",
						id: 1,
						method: "SendMessage",
						params: { message: { messageId: "1", role: "ROLE_USER", parts: [{ text: '{"skill":"assess_team_lead_readiness","args":{}}' }] } },
					}),
				}),
				{} as Env,
				ctx,
			);
			const body = (await r.json()) as any;
			expect(JSON.stringify(body)).toContain("task");
		}
	});
});
