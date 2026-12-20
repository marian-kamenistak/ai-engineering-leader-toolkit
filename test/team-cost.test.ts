import { describe, expect, it } from "vitest";
import { estimateCoachingCost, teamCost } from "../src/coaching-cost";

describe("team cost", () => {
	it("18 leaders, 30% human: the numbers on /pricing/", () => {
		const t = teamCost(18, 30);
		for (const n of ["35,550 EUR", "13,614 EUR", "21,936 EUR (62%)", "36 sessions"]) expect(t).toContain(n);
	});
	it("100% human costs the same as all face to face", () => expect(teamCost(18, 100)).toContain("Difference: 0 EUR (0%)"));
	it("is added only when a team size is given", () => {
		const base = { coaching_type: "engineering-leadership", client_role: "em", territory: "cee", coach_seniority: "practitioner-mentor" } as const;
		expect(estimateCoachingCost(base)).not.toContain("A team of");
		expect(estimateCoachingCost({ ...base, team_size: 18 })).toContain("A team of 18");
	});
});
