import { describe, expect, it } from "vitest";
import { dispatch } from "../src/core/dispatch";

// Regressions from the blind quality test of 2026-12-20 (mc-content ai-marian-coach/eval-2026-12-20).
const run = async (id: string, args: Record<string, unknown>) => (await dispatch(id, args)).report as string;

describe("tools do not conclude before they have facts", () => {
	it("no skill scored: no personal salary in the first line", async () => {
		const r = await run("calculate_engineering_manager_value", { level: "em" });
		expect(r.split("\n")[0]).toMatch(/^No personal estimate yet/);
		expect(r.split("\n")[0]).toContain("Central and Eastern Europe usually pays less");
	});
	it("with scores the estimate still leads", async () => {
		const r = await run("calculate_engineering_manager_value", { level: "em", scores: { hiring: 7 } });
		expect(r).not.toContain("No personal estimate yet");
	});
	it("the readiness test tells the agent not to paste 17 questions", async () => {
		expect(await run("assess_team_lead_readiness", {})).toContain("Do not paste this list");
	});
	it("one answer is not a Go", async () => {
		const r = await run("evaluate_next_em_role", { reason_to_leave: "blocked-growth" });
		expect(r).toMatch(/^No verdict yet/);
		expect(r).not.toContain("Score:");
	});
});
