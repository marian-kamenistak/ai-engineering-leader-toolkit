/**
 * Wave-1 tools (src/tools/*): one test per tool with two contrasting inputs that must produce
 * visibly different briefings, plus the invariants every briefing shares (size, Next line, no
 * surname) and the entry-tolerance pin for the permissive schema.
 *
 * Driven through dispatch(), the same entry point MCP, REST and A2A call.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { dispatch } from "../src/core/dispatch";
import { SERVICES } from "../src/core/services";
import { permissiveShape } from "../src/mcp-tolerant";
import { TEAM_HEALTH_THRESHOLDS } from "../src/mentoring";
import { P1_TOOLS } from "../src/tools";
import { DELIVERY_THRESHOLDS } from "../src/tools/rate-team-delivery-health";
import { searchPassages, tokenize } from "../src/tools/search-marian-blog";

const run = async (tool: string, args: Record<string, unknown>) =>
	(await dispatch(tool, args)).report;

describe("every wave-1 briefing", () => {
	const samples: [string, Record<string, unknown>][] = [
		["decide_fire_fix_or_invest", { toxic: false, gap: "unclear" }],
		["plan_performance_review", { goals_status: "none" }],
		["plan_influence_pitch", { has_solution: true }],
		["evaluate_next_em_role", { reason_to_leave: "burnout", still_sure_tomorrow: true }],
		[
			"plan_new_team_first_90_days",
			{ people_problem: true, delivery_stalled: true, no_mentor: true },
		],
		["assess_vp_engineering_readiness", { offer_in_hand: true, strategy_understood: true }],
		[
			"rate_team_delivery_health",
			{ roadmap_pct: 40, sprint_completion_pct: 60, epic_cycle_weeks: 9 },
		],
		[
			"sort_team_ai_adoption",
			{ team: [["rumors", "invisible-work"], ["not-there-yet"]] },
		],
		["plan_ai_transformation", { reports_vanity_metrics: true, has_contract: false }],
		["search_marian_blog", { query: "fire underperformer" }],
	];

	it("covers all ten tools", () => {
		expect(P1_TOOLS.map((t) => t.service.id).sort()).toEqual(samples.map(([t]) => t).sort());
		for (const t of P1_TOOLS) expect(SERVICES.map((s) => s.id)).toContain(t.service.id);
	});

	for (const [tool, args] of samples) {
		it(`${tool}: under 2,500 chars, ends in a Next line, no surname, source is a blog path`, async () => {
			const r = await run(tool, args);
			expect(r.length).toBeLessThan(2500);
			expect(r).toContain("Next:");
			expect(r.trimEnd().split("\n").pop()).toMatch(/^Next: /);
			expect(r).not.toContain("Kamenistak");
			expect(r).not.toContain("—");
			const s = SERVICES.find((x) => x.id === tool)!;
			expect(s.sourcePath).toMatch(/^\/blog\//);
		});
	}

	it("every wave-1 schema is admitted by the permissive mirror, including string numbers and booleans", () => {
		for (const t of P1_TOOLS) {
			const mirror = z.object(permissiveShape(t.service.inputSchema));
			const sample: Record<string, unknown> = {};
			for (const [k, f] of Object.entries(t.service.inputSchema)) {
				const d = (
					f as unknown as { def: { type: string; innerType?: { def: { type: string } } } }
				).def;
				const type = d.type === "optional" ? d.innerType!.def.type : d.type;
				if (type === "number") sample[k] = "12";
				else if (type === "boolean") sample[k] = "true";
				else if (type === "enum") sample[k] = "anything";
			}
			expect(mirror.safeParse(sample).success, t.service.id).toBe(true);
		}
	});
});

describe("decide_fire_fix_or_invest", () => {
	it("toxic gets a fire verdict with exit steps; a technical gap gets invest with a success definition", async () => {
		const fire = await run("decide_fire_fix_or_invest", {
			toxic: true,
			on_improvement_plan: true,
		});
		expect(fire).toMatch(/^Fire\./);
		expect(fire).toContain("Exit steps:");
		expect(fire).not.toContain("Write the definition of success");
		const invest = await run("decide_fire_fix_or_invest", {
			toxic: false,
			time_share_pct: 20,
			gap: "technical-eager-to-learn",
		});
		expect(invest).toMatch(/^Invest\./);
		expect(invest).toContain("Write the definition of success");
		expect(invest).not.toContain("Exit steps:");
	});

	it("60% of your time flips a non-toxic case to lean fire, a life event to invest", async () => {
		expect(
			await run("decide_fire_fix_or_invest", { toxic: false, time_share_pct: 60 }),
		).toMatch(/^Lean fire/);
		expect(
			await run("decide_fire_fix_or_invest", { toxic: false, life_event: true }),
		).toContain("70% capacity");
	});
});

describe("plan_performance_review", () => {
	it("a performing person gets 4-6 keys; no performance gets a different, shorter answer", async () => {
		const many = await run("plan_performance_review", {
			goals_status: "set-by-manager",
			check_in_cadence: "ad-hoc",
		});
		const keys = many.match(/^\d\. /gm) ?? [];
		expect(keys.length).toBeGreaterThanOrEqual(4);
		expect(keys.length).toBeLessThanOrEqual(6);
		expect(many).toContain("Key 3");
		const none = await run("plan_performance_review", {
			goals_status: "none",
			person_is_performing: false,
		});
		expect(none).toMatch(/^No review\./);
		expect(none).not.toMatch(/^1\. /m);
	});
});

describe("plan_influence_pitch", () => {
	it("places the ask by the longest unbroken chain and flags ROI without data", async () => {
		expect(await run("plan_influence_pitch", { has_solution: false })).toContain(
			"level 1 of 6",
		);
		const gap = await run("plan_influence_pitch", { has_solution: true, has_roi: true });
		expect(gap).toContain("level 2 of 6");
		expect(gap).toContain("ROI without data");
		expect(
			await run("plan_influence_pitch", {
				has_solution: true,
				has_data: true,
				has_success_metrics: true,
				has_roi: true,
			}),
		).toContain("level 5 of 6");
		expect(
			await run("plan_influence_pitch", { has_solution: true, already_fixed: true }),
		).toContain("level 6 of 6");
	});
});

describe("evaluate_next_em_role", () => {
	it("two fit mismatches mean do not sign; a clean fit with a 90-day plan means go", async () => {
		const bad = await run("evaluate_next_em_role", {
			reason_to_leave: "misalignment",
			my_mode: "hands-on-technical",
			role_mode: "org-builder",
			my_focus: "product",
			role_focus: "project",
			still_sure_tomorrow: true,
		});
		expect(bad).toMatch(/^Do not sign/);
		expect(bad).toContain("Ask before you sign:");
		const good = await run("evaluate_next_em_role", {
			reason_to_leave: "pulled-toward-something",
			my_mode: "org-builder",
			role_mode: "org-builder",
			have_one_minute_story: true,
			have_90_day_plan: true,
			still_sure_tomorrow: true,
		});
		expect(good).toMatch(/^Go/);
		expect(good).not.toContain("Red flags:");
	});

	it("'I've had enough' or not being sure tomorrow means wait", async () => {
		expect(await run("evaluate_next_em_role", { reason_to_leave: "had-enough" })).toMatch(
			/^Wait\./,
		);
		expect(
			await run("evaluate_next_em_role", {
				reason_to_leave: "burnout",
				still_sure_tomorrow: false,
			}),
		).toMatch(/^Wait\./);
	});
});

describe("plan_new_team_first_90_days", () => {
	it("dates the milestones and orders the audit by what is flagged", async () => {
		const dated = await run("plan_new_team_first_90_days", {
			start_date: "2027-01-11",
			probation_months: 2,
			delivery_stalled: true,
		});
		expect(dated).toContain("2027-04-11");
		expect(dated).toContain("probation ends 2027-03-11");
		expect(dated).toContain("1) Stalled delivery");
		expect(dated).toContain("fix the pipelines");
		const plain = await run("plan_new_team_first_90_days", {});
		expect(plain).not.toMatch(/20\d\d-\d\d-\d\d/);
		expect(plain).toContain("1) Time on the roadmap");
		expect(plain).not.toContain("Heads-up");
	});
});

describe("assess_vp_engineering_readiness", () => {
	it("an offer without a mandate is 'do not say yes yet'; three closed gaps is ready", async () => {
		const offer = await run("assess_vp_engineering_readiness", {
			offer_in_hand: true,
			mandate_said_out_loud: false,
			compensation: "discussed-first",
		});
		expect(offer).toMatch(/^Do not say yes yet/);
		expect(offer).toContain("44 directors");
		const em = await run("assess_vp_engineering_readiness", {
			argued_position_costing_my_team: true,
			brought_proposal_not_on_roadmap: true,
			acted_on_feedback_visibly: true,
		});
		expect(em).toMatch(/^Ready/);
		expect(em).not.toContain("44 directors");
	});
});

describe("rate_team_delivery_health", () => {
	it("uses the existing team-health constants", () => {
		const text = TEAM_HEALTH_THRESHOLDS.join(" ");
		expect(text).toContain(`${DELIVERY_THRESHOLDS.sprintCompletionPct}%+`);
		expect(text).toContain(`${DELIVERY_THRESHOLDS.roadmapPct}%+`);
		expect(text).toContain(`${DELIVERY_THRESHOLDS.epicCycleWeeks}-week median`);
		expect(text).toContain(`${DELIVERY_THRESHOLDS.adoptionPct}–80%`);
		expect(text).toContain(`${DELIVERY_THRESHOLDS.satisfaction}/10`);
	});

	it("a busy-on-the-wrong-work team reads differently from a healthy one", async () => {
		const wrong = await run("rate_team_delivery_health", {
			roadmap_pct: 35,
			sprint_completion_pct: 90,
		});
		expect(wrong).toMatch(/^Busy on the wrong work/);
		expect(wrong).toContain("65% of the time is off-roadmap");
		const fine = await run("rate_team_delivery_health", {
			roadmap_pct: 65,
			sprint_completion_pct: 85,
			epics_in_progress: 2,
		});
		expect(fine).toMatch(/^Healthy/);
		expect(fine).not.toContain("Bottleneck");
		expect(await run("rate_team_delivery_health", { roadmap_pct: 50 })).toContain(
			"Not enough to rate",
		);
	});
});

describe("sort_team_ai_adoption", () => {
	it("counts by behaviour, without names: two red signs is red, one is orange on watch, arguing openly is a skeptic", async () => {
		const r = await run("sort_team_ai_adoption", {
			team: [["uses-tools-and-delivers"], ["rumors", "invisible-work"], ["fear-as-weapon"], ["argues-openly"]],
		});
		expect(r).toContain("- Red (1 person)");
		expect(r).toContain("- Orange (1 person)");
		expect(r).toContain("On watch for one red sign: 1 for fear as a weapon.");
		expect(r).toContain("- Skeptics (1 person)");
		expect(r).toContain("- Green (1 person)");
		const calm = await run("sort_team_ai_adoption", {
			team: [["uses-tools-and-delivers"], ["uses-tools-and-delivers"]],
		});
		expect(calm).not.toContain("- Red");
		expect(calm).toMatch(/^No reds and no oranges/);
	});

	it("takes no names: the schema has no per-person key and the old named input is refused", async () => {
		const { sortTeamAiAdoption } = await import("../src/tools/sort-team-ai-adoption");
		expect(Object.keys(sortTeamAiAdoption.service.inputSchema)).toContain("team");
		expect(Object.keys(sortTeamAiAdoption.service.inputSchema)).not.toContain("people");
		await expect(run("sort_team_ai_adoption", { people: { Bo: ["rumors", "invisible-work"] } })).rejects.toThrow(/team/);
	});

	it("adds the Czech Labour Code steps only for czechia", async () => {
		const team = [["rumors", "invisible-work"]];
		expect(await run("sort_team_ai_adoption", { team, country: "czechia" })).toContain("§ 52 f");
		expect(await run("sort_team_ai_adoption", { team })).not.toContain("§ 52 f");
	});
});

describe("plan_ai_transformation", () => {
	it("level 1 with no contract shows the whole plan; level 3 shows the brake and only months 4-6", async () => {
		const l1 = await run("plan_ai_transformation", { has_contract: false });
		expect(l1).toContain("Level 1 of 5");
		expect(l1).toContain("- M1 ");
		expect(l1).toContain("sign the contract before you write any strategy");
		const l3 = await run("plan_ai_transformation", {
			has_contract: true,
			tools_and_pilots_on_one_sheet: true,
			pilots_decided_in_90_days: true,
			connectors_and_knowledge_base: true,
			skills_reused_by_two_teams: true,
			scheduled_automations_by_ai_team: true,
			ai_team_size: 1,
		});
		expect(l3).toContain("Level 3 of 5");
		expect(l3).toContain("L3 brake");
		expect(l3).toContain("solo seat");
		expect(l3).not.toContain("- M1 ");
		expect(l3).toContain("- M4 ");
	});
});

describe("search_marian_blog", () => {
	const idx = JSON.parse(readFileSync("src/generated/blog-index.json", "utf8")) as {
		posts: { slug: string; url: string }[];
		passages: [number, string, string][];
	};

	it("the generated index stays small and respects the URL and exclusion rules", () => {
		expect(readFileSync("src/generated/blog-index.json").length).toBeLessThan(420 * 1024);
		for (const [, , text] of idx.passages) expect(text.length).toBeLessThanOrEqual(541);
		const slugs = idx.posts.map((p) => p.slug);
		expect(slugs).not.toContain("build-500k-business-in-3-years");
		expect(slugs).not.toContain("engineering-leaders-conference-elc-2025-recap");
		const promoted = idx.posts.find((p) => p.slug === "mentoring-vs-coaching");
		if (promoted) expect(promoted.url).toBe("https://www.marian.coach/mentoring-vs-coaching/");
		const normal = idx.posts.find((p) => p.slug === "ai-resistance")!;
		expect(normal.url).toBe("https://www.marian.coach/blog/ai-resistance/");
	});

	it("ranks the matching post first and steers to the tool built on it", async () => {
		const r = await run("search_marian_blog", {
			query: "how to let a red employee go who resists AI",
		});
		expect(r).toContain("https://www.marian.coach/blog/ai-resistance/");
		expect(r).toContain("`sort_team_ai_adoption`");
		expect(searchPassages("performance improvement plan", 5).length).toBeLessThanOrEqual(5);
		const perPost = new Map<number, number>();
		for (const h of searchPassages("performance", 5))
			perPost.set(h.post, (perPost.get(h.post) ?? 0) + 1);
		for (const n of perPost.values()) expect(n).toBeLessThanOrEqual(2);
	});

	it("a topic Marian has not written about gets its own shape, and a one-word query a warning", async () => {
		const none = await run("search_marian_blog", { query: "quantum computing qubits" });
		expect(none).toContain("No passage matches");
		expect(none).toContain("`get_started`");
		const broad = await run("search_marian_blog", { query: "roadmap" });
		expect(broad).toContain("one word is broad");
		expect(tokenize("The Roadmaps")).toEqual(["roadmap"]);
	});
});
