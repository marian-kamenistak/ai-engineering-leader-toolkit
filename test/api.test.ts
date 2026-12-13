import { describe, expect, it } from "vitest";
import { handleApi, isApiPath, openApiSpec, resolveApiPath } from "../src/api";
import { SERVICES } from "../src/core/services";

const noop = () => undefined;
const call = (path: string, init?: RequestInit, host = "api.marian.coach") => {
	const req = new Request(`https://${host}${path}`, init);
	return handleApi(req, new URL(req.url), noop, {
		API_RATE: { limit: async () => ({ success: true }) },
	});
};

describe("REST API", () => {
	it("routes the canonical and the alias API paths only", () => {
		expect(isApiPath("/v1/toolkit")).toBe(true);
		expect(isApiPath("/v1/toolkit/tools/calculate_developer_value")).toBe(true);
		expect(isApiPath("/mcp/api")).toBe(true);
		expect(isApiPath("/mcp/api/calculate_developer_value")).toBe(true);
		expect(isApiPath("/mcp/openapi.json")).toBe(true);
		expect(isApiPath("/v1/mentoring/price")).toBe(false);
		expect(isApiPath("/mcp")).toBe(false);
		expect(isApiPath("/mcp/business-case")).toBe(false);
		expect(isApiPath("/mcp/mentoring")).toBe(false);
		expect(resolveApiPath("/mcp/api/x")).toEqual({ sub: "/tools/x", legacy: true });
	});

	it("OpenAPI 3.1.1 has one verb_noun operation per service, typed schemas and examples", async () => {
		const spec = (await openApiSpec()) as any;
		expect(spec.openapi).toBe("3.1.1");
		expect(spec.servers).toEqual([{ url: "https://api.marian.coach/v1/toolkit" }]);
		expect(spec.info.contact.name).toBe("marian.coach");
		expect(JSON.stringify(spec)).not.toContain("Kamenistak");
		for (const s of SERVICES) {
			const op = spec.paths[`/tools/${s.id}`].post;
			expect(op.operationId).toBe(s.id);
			expect(op.description.length).toBeLessThanOrEqual(300);
			expect(op.summary.length).toBeLessThanOrEqual(60);
			expect(op.requestBody.content["application/json"].examples.typical).toBeTruthy();
			expect(op.responses["200"].content["application/json"].example.tool).toBe(s.id);
			expect(op.responses["400"].content["application/problem+json"]).toBeTruthy();
			expect(spec.components.schemas[`${s.id}_input`]).toBeTruthy();
		}
		expect(spec.paths["/tools"].get.operationId).toBe("list_tools");
	});

	it("POST returns data, briefing and a typed source, with rate-limit and request-id headers", async () => {
		const res = await call("/v1/toolkit/tools/calculate_developer_value?ref=test", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ level: "senior" }),
		});
		expect(res.status).toBe(200);
		const body = (await res.json()) as { report_markdown: string; source: { name: string; url: string } };
		expect(body.report_markdown.length).toBeGreaterThan(50);
		expect(body.source.url).toContain("https://www.marian.coach/");
		expect(res.headers.get("access-control-allow-origin")).toBe("*");
		expect(res.headers.get("x-request-id")).toMatch(/^req_/);
		expect(res.headers.get("ratelimit")).toContain("r=");
		expect(res.headers.get("x-ratelimit-remaining")).toBeTruthy();
	});

	it("source carries the caller's sanitised ref, falling back to api", async () => {
		const post = (qs: string) =>
			call(`/v1/toolkit/tools/calculate_developer_value${qs}`, {
				method: "POST",
				body: JSON.stringify({ level: "senior" }),
			}).then((r) => r.json() as Promise<{ source: { url: string } }>).then((b) => b.source.url);
		expect(await post("?ref=n8n")).toMatch(/\?ref=n8n$/);
		expect(await post("?ref=SDK-JS")).toMatch(/\?ref=sdk-js$/);
		expect(await post("?ref=a%20b%26c%3Dd")).toMatch(/\?ref=abcd$/);
		expect(await post("?ref=" + "x".repeat(50))).toMatch(/\?ref=x{30}$/);
		expect(await post("?ref=%20%21")).toMatch(/\?ref=api$/);
		expect(await post("")).toMatch(/\?ref=api$/);
	});

	it("the alias path keeps the old response and error shape", async () => {
		const ok = await call("/mcp/api/calculate_developer_value", {
			method: "POST",
			body: JSON.stringify({ level: "senior" }),
		}, "www.marian.coach");
		expect(typeof ((await ok.json()) as { source: unknown }).source).toBe("string");
		const bad = await call("/mcp/api/calculate_developer_value", {
			method: "POST",
			body: JSON.stringify({ level: "wizard" }),
		}, "www.marian.coach");
		const body = (await bad.json()) as { error: string; message: string };
		expect(bad.status).toBe(400);
		expect(body.error).toBe("invalid_arguments");
		expect(body.message).toContain("Accepted arguments");
	});

	it("invalid arguments answer 400 problem+json with the schema", async () => {
		const res = await call("/v1/toolkit/tools/calculate_developer_value", {
			method: "POST",
			body: JSON.stringify({ level: "wizard" }),
		});
		expect(res.status).toBe(400);
		expect(res.headers.get("content-type")).toBe("application/problem+json");
		const body = (await res.json()) as any;
		expect(body.type).toContain("/errors/invalid-arguments");
		expect(body.instance).toBe(res.headers.get("x-request-id"));
		expect(body.detail).toContain("Accepted arguments");
		expect(body.input_schema).toBeTruthy();
	});

	it("unknown tool answers 404 problem+json", async () => {
		const res = await call("/v1/toolkit/tools/nope", { method: "POST", body: "{}" });
		expect(res.status).toBe(404);
		expect(res.headers.get("content-type")).toBe("application/problem+json");
	});

	it("429 with Retry-After when the limiter denies", async () => {
		const req = new Request("https://api.marian.coach/v1/toolkit/tools");
		const res = await handleApi(req, new URL(req.url), noop, { API_RATE: { limit: async () => ({ success: false }) } });
		expect(res.status).toBe(429);
		expect(res.headers.get("retry-after")).toBe("60");
	});

	it("preflight answers 204 with the allowed methods", async () => {
		const res = await call("/v1/toolkit/tools", { method: "OPTIONS" });
		expect(res.status).toBe(204);
		expect(res.headers.get("access-control-allow-methods")).toContain("POST");
	});

	it("index links both domains", async () => {
		const body = (await (await call("/v1/toolkit")).json()) as { links: Record<string, string>; openapi: string };
		expect(body.openapi).toBe("https://api.marian.coach/v1/toolkit/openapi.json");
		expect(Object.values(body.links)).toEqual(["https://www.marian.coach/", "https://www.engineeringleaders.io/"]);
	});
});

describe("undeclared methods", () => {
	it("a PUT on a read-only path is a 405 problem, not the GET answer", async () => {
		const res = await call("/v1/toolkit/tools", { method: "PUT" });
		expect(res.status).toBe(405);
		expect(res.headers.get("allow")).toContain("GET");
		expect((await call("/v1/toolkit/health", { method: "POST" })).status).toBe(405);
	});
});
