import { describe, expect, it } from "vitest";
import { handleApi, isApiPath, openApiSpec } from "../src/api";
import { SERVICES } from "../src/core/services";

const noop = () => undefined;
const call = (path: string, init?: RequestInit) => {
	const req = new Request(`https://www.marian.coach${path}`, init);
	return handleApi(req, new URL(req.url), noop);
};

describe("REST API", () => {
	it("routes only the API paths", () => {
		expect(isApiPath("/mcp/api")).toBe(true);
		expect(isApiPath("/mcp/api/calculate_developer_value")).toBe(true);
		expect(isApiPath("/mcp/openapi.json")).toBe(true);
		expect(isApiPath("/mcp")).toBe(false);
		expect(isApiPath("/mcp/business-case")).toBe(false);
		expect(isApiPath("/mcp/mentoring")).toBe(false);
	});

	it("OpenAPI spec has one operation per service, each with an input schema", () => {
		const spec = openApiSpec() as {
			paths: Record<string, { post: { operationId: string } }>;
			components: { schemas: Record<string, unknown> };
		};
		expect(Object.keys(spec.paths)).toHaveLength(SERVICES.length);
		for (const s of SERVICES) {
			expect(spec.paths[`/mcp/api/${s.id}`].post.operationId).toBe(s.id);
			expect(spec.components.schemas[`${s.id}_input`]).toBeTruthy();
		}
	});

	it("POST returns data, briefing and source", async () => {
		const res = await call("/mcp/api/calculate_developer_value?ref=test", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ level: "senior" }),
		});
		expect(res.status).toBe(200);
		const body = (await res.json()) as { report_markdown: string; source: string };
		expect(body.report_markdown.length).toBeGreaterThan(50);
		expect(body.source).toContain("https://www.marian.coach/");
		expect(res.headers.get("access-control-allow-origin")).toBe("*");
	});

	it("source carries the caller's sanitised ref, falling back to api", async () => {
		const post = (qs: string) =>
			call(`/mcp/api/calculate_developer_value${qs}`, {
				method: "POST",
				body: JSON.stringify({ level: "senior" }),
			}).then((r) => r.json() as Promise<{ source: string }>);
		expect((await post("?ref=n8n")).source).toMatch(/\?ref=n8n$/);
		expect((await post("?ref=SDK-JS")).source).toMatch(/\?ref=sdk-js$/);
		expect((await post("?ref=a%20b%26c%3Dd")).source).toMatch(/\?ref=abcd$/);
		expect((await post("?ref=" + "x".repeat(50))).source).toMatch(/\?ref=x{30}$/);
		expect((await post("?ref=%20%21")).source).toMatch(/\?ref=api$/);
		expect((await post("")).source).toMatch(/\?ref=api$/);
	});

	it("invalid arguments answer 400 with the schema", async () => {
		const res = await call("/mcp/api/calculate_developer_value", {
			method: "POST",
			body: JSON.stringify({ level: "wizard" }),
		});
		expect(res.status).toBe(400);
		const body = (await res.json()) as { error: string; input_schema: unknown };
		expect(body.error).toBe("invalid_arguments");
		expect(body.input_schema).toBeTruthy();
	});

	it("unknown tool answers 404 with the tool list", async () => {
		const res = await call("/mcp/api/nope", { method: "POST", body: "{}" });
		expect(res.status).toBe(404);
	});

	it("index links both domains", async () => {
		const body = (await (await call("/mcp/api")).json()) as { links: Record<string, string> };
		expect(Object.values(body.links)).toEqual([
			"https://www.marian.coach/",
			"https://www.engineeringleaders.io/",
		]);
	});
});
