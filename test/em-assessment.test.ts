import { describe, expect, it } from "vitest";
import { dispatch } from "../src/core/dispatch";
import { DIMENSIONS, FAIR_USE, SAMPLE_SCORES } from "../src/em-assessment";

const ID = "assess_engineering_manager";
const run = (args: Record<string, unknown> = {}) => dispatch(ID, args);
const ids = DIMENSIONS.flatMap((d) => d.questions.map((q) => q.id));
const all = (v: number) => Object.fromEntries(ids.map((id) => [id, v]));

describe("content mirror", () => {
	it("has 27 questions in 9 areas, each with options scored 1 to 4", () => {
		expect(DIMENSIONS.length).toBe(9);
		expect(ids.length).toBe(27);
		for (const q of DIMENSIONS.flatMap((d) => d.questions))
			expect(q.options.map((o) => o.score)).toEqual([1, 2, 3, 4]);
	});
});

describe("scoring", () => {
	it("all 1 = junior", async () => {
		const r = await run({ answers: all(1) });
		expect(r.report).toMatch(/^Junior engineering manager: overall 1\.0 of 4\.0\./);
	});

	it("all 4 = senior", async () => {
		const r = await run({ answers: all(4) });
		expect(r.report).toMatch(/^Senior engineering manager: overall 4\.0 of 4\.0\./);
		expect(r.data?.held_at_mid).toBe(false);
	});

	it("all 3 = 3.0 mid", async () => {
		const r = await run({ answers: all(3) });
		expect(r.report).toMatch(/^Mid-level engineering manager: overall 3\.0 of 4\.0\./);
	});

	it("a high average with one area below 2.3 is held at mid", async () => {
		const r = await run({ answers: { ...all(4), se1: 2, se2: 2, se3: 2 } });
		expect(r.report).toMatch(/^Mid-level engineering manager: overall 3\.8 of 4\.0\./);
		expect(r.report).toContain("one area is still at junior level");
		expect(r.data?.held_at_mid).toBe(true);
	});

	it("the web sample answers = 2.6 mid, with the two weakest areas in the plan", async () => {
		const sample = Object.fromEntries(
			Object.entries(SAMPLE_SCORES).flatMap(([k, v]) => v.map((s, i) => [`${k}${i + 1}`, s])),
		);
		const r = await run({ answers: sample });
		expect(r.report).toMatch(/^Mid-level engineering manager: overall 2\.6 of 4\.0\./);
		expect(r.report).toContain("Two areas, not nine: Self-management and visibility and Influence: manager, peers, executives.");
		expect(r.report).toContain("/blog/how-to-influence-my-manager/?ref=mcp");
		expect(r.report).toContain("/blog/introverted-engineering-manager/?ref=mcp");
		expect(r.report).toContain(FAIR_USE);
		expect(r.report.trimEnd().split("\n").pop()).toMatch(/^Next: /);
		expect(r.report.length).toBeLessThan(5000);
	});
});

describe("listed numbers", () => {
	it("every option is listed with the number that scores it, in the mixed order", async () => {
		const listed = (await run()).report;
		for (const q of DIMENSIONS.flatMap((d) => d.questions))
			for (const o of q.options) expect(listed).toContain(`[${o.score}] ${o.text}`);
	});

	it("never asks for identity and never passes a result to another tool", async () => {
		for (const args of [{}, { answers: all(2) }]) {
			const r = (await run(args)).report;
			expect(r).not.toMatch(/search_marian_blog|plan_performance_review|plan_influence_pitch/);
			expect(r).not.toMatch(/your (name|email|e-mail|company)/i);
		}
	});
});

describe("questions and incomplete answers", () => {
	it("no answers returns all 27 questions and no level", async () => {
		const r = await run();
		for (const id of ids) expect(r.report).toContain(`${id}. `);
		expect(r.report).not.toContain("of 4.0");
		expect(r.report).toContain(FAIR_USE);
		expect(r.report.length).toBeLessThan(10_000);
	});

	it("area returns that area only", async () => {
		const r = await run({ area: "de" });
		expect(r.report).toContain("de3. ");
		expect(r.report).not.toContain("oo1. ");
		expect(r.report.length).toBeLessThan(2500);
	});

	it("names the missing answers and gives no level", async () => {
		const { se3: _se3, oo1: _oo1, ...answers } = all(4) as Record<string, number>;
		const r = await run({ answers });
		expect(r.report).toContain("Missing: oo1, se3.");
		expect(r.report).not.toContain("of 4.0");
		expect(r.data).toBeUndefined();
	});

	it("rejects anything but known ids and 1 to 4", async () => {
		for (const bad of [{ oo1: 5 }, { oo1: "b" }, { zz9: 1 }, { oo1: "Jane Doe" }])
			await expect(run({ answers: { ...all(3), ...bad } })).rejects.toThrow("Invalid arguments");
		await expect(run({ answers: all(3), name: "Jane" })).rejects.toThrow("Invalid arguments");
	});
});
