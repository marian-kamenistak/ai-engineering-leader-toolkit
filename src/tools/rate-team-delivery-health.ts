/**
 * rate_team_delivery_health: five team metrics against Marian's thresholds, with the bottleneck.
 *
 * Sources: /blog/better-than-dora-metrics-team-productivity/ (the five metrics, "a fast team
 * building the wrong things is expensive busy work", sprint completion below 80% often signals
 * trust issues) plus the inAgile framework thresholds in LAUNCH-STATUS.md ("Next update":
 * sprint completion 80%+, at most 2 epics in progress per team, lead time 8 days and cycle time
 * 5 days, roadmap contribution 50-75%, adoption 60-80%, Product:Tech 1.9:1).
 *
 * CONFLICTS RESOLVED IN FAVOUR OF THE EXISTING CONSTANTS in src/mentoring.ts
 * (TEAM_HEALTH_THRESHOLDS), as the brief requires:
 *   - roadmap contribution: existing 60%+ ("the 60% rule"). The post says 50-80%, inAgile 50-75%.
 *     50% is treated as the floor below which a team is flagged outright.
 *   - adoption: existing 60-80%, so 60% passes. The post says "min 65%".
 *   - cycle time: existing 5-week median at epic level (the post says 4-5 weeks). The inAgile
 *     day-level lead and cycle times are ticket-level, a different unit, so they are optional
 *     extra inputs, scored only when given.
 *   - sprint completion 80%+ and satisfaction 8/10 agree everywhere.
 * The Product:Tech ratio (1.9:1) is not scored: the direction and unit are not stated.
 * test/p1-tools.test.ts pins these constants to the strings in TEAM_HEALTH_THRESHOLDS.
 */

import { z } from "zod";
import { askUser, bool, FREE, next, num, postPath, sections, type ToolModule } from "./shared";

const SLUG = "better-than-dora-metrics-team-productivity";

export const DELIVERY_THRESHOLDS = {
	sprintCompletionPct: 80,
	roadmapPct: 60,
	roadmapFloorPct: 50,
	offRoadmapAlarmPct: 60,
	epicCycleWeeks: 5,
	adoptionPct: 60,
	satisfaction: 8,
	epicsInProgress: 2,
	leadTimeDays: 8,
	cycleTimeDays: 5,
} as const;
const T = DELIVERY_THRESHOLDS;

type Status = "on target" | "watch" | "off";
interface Row {
	metric: string;
	value: string;
	line: string;
	status: Status;
}

export const rateTeamDeliveryHealth: ToolModule = {
	service: {
		id: "rate_team_delivery_health",
		title: "Rate your team's delivery health",
		description:
			"Rates a team's delivery, not its people, on five metrics that come before DORA (roadmap contribution, sprint completion, epic cycle time, team satisfaction, adoption rate) plus optional flow checks (epics in progress per team, lead time, cycle time) against fixed thresholds. Returns a verdict, the one bottleneck to work on first and a flag for a team that spends 60% or more off-roadmap. Give at least two metrics. Computed from your inputs, no model call.",
		tags: ["delivery", "metrics", "team-health", "engineering-management"],
		examples: [
			"Is my team healthy? Sprint completion is 72% and about half our time goes to the roadmap.",
			"We rolled out AI coding tools. Is delivery actually better?",
			"What should I measure before DORA metrics?",
		],
		question: "Is my team healthy, and is AI helping delivery?",
		summary:
			"Five metrics against Marian's thresholds, the bottleneck named, off-roadmap work flagged",
		kind: "judgment",
		price: FREE,
		fulfilment: "immediate",
		sourcePath: postPath(SLUG),
		inputSchema: {
			roadmap_pct: z
				.number()
				.min(0)
				.max(100)
				.optional()
				.describe(
					"Share of the team's time on key roadmap items, 0-100. Threshold: 60 or more.",
				),
			sprint_completion_pct: z
				.number()
				.min(0)
				.max(100)
				.optional()
				.describe("Share of committed sprint scope delivered, 0-100. Target: 80 or more."),
			epic_cycle_weeks: z
				.number()
				.min(0)
				.max(104)
				.optional()
				.describe("Median epic cycle time in weeks. Target: 5 or less."),
			satisfaction: z
				.number()
				.min(0)
				.max(10)
				.optional()
				.describe("Team satisfaction on a 0-10 survey. Target: about 8."),
			adoption_pct: z
				.number()
				.min(0)
				.max(100)
				.optional()
				.describe(
					"Share of shipped increments the customer accepted and adopted, 0-100. Target: 60 or more.",
				),
			epics_in_progress: z
				.number()
				.min(0)
				.max(50)
				.optional()
				.describe("Epics in progress at once, per team. Target: 2 or fewer."),
			lead_time_days: z
				.number()
				.min(0)
				.max(365)
				.optional()
				.describe("Median ticket lead time in days. Target: 8 or less."),
			cycle_time_days: z
				.number()
				.min(0)
				.max(365)
				.optional()
				.describe("Median ticket cycle time in days. Target: 5 or less."),
			ai_tools_rolled_out: z
				.boolean()
				.optional()
				.describe("Did you roll out AI tools to this team recently?"),
		},
	},

	handler: (a) => {
		const roadmap = num(a.roadmap_pct);
		const sprint = num(a.sprint_completion_pct);
		const epic = num(a.epic_cycle_weeks);
		const sat = num(a.satisfaction);
		const adopt = num(a.adoption_pct);
		const epics = num(a.epics_in_progress);
		const lead = num(a.lead_time_days);
		const cyc = num(a.cycle_time_days);
		const ai = bool(a.ai_tools_rolled_out);

		const rows: Row[] = [];
		if (roadmap !== undefined) {
			rows.push({
				metric: "Roadmap contribution",
				value: `${roadmap}%`,
				line: `${T.roadmapPct}%+`,
				status:
					roadmap >= T.roadmapPct
						? "on target"
						: roadmap >= T.roadmapFloorPct
							? "watch"
							: "off",
			});
		}
		if (adopt !== undefined) {
			rows.push({
				metric: "Adoption rate",
				value: `${adopt}%`,
				line: `${T.adoptionPct}%+`,
				status: adopt >= T.adoptionPct ? "on target" : "off",
			});
		}
		if (sprint !== undefined) {
			rows.push({
				metric: "Sprint completion",
				value: `${sprint}%`,
				line: `${T.sprintCompletionPct}%+`,
				status: sprint >= T.sprintCompletionPct ? "on target" : "off",
			});
		}
		if (epic !== undefined) {
			rows.push({
				metric: "Epic cycle time",
				value: `${epic} wk`,
				line: `${T.epicCycleWeeks} wk median or less`,
				status: epic <= T.epicCycleWeeks ? "on target" : "off",
			});
		}
		if (sat !== undefined) {
			rows.push({
				metric: "Team satisfaction",
				value: `${sat}/10`,
				line: `about ${T.satisfaction}/10`,
				status: sat >= T.satisfaction ? "on target" : "off",
			});
		}
		if (epics !== undefined) {
			rows.push({
				metric: "Epics in progress",
				value: `${epics}`,
				line: `${T.epicsInProgress} or fewer per team`,
				status: epics <= T.epicsInProgress ? "on target" : "off",
			});
		}
		if (lead !== undefined) {
			rows.push({
				metric: "Lead time",
				value: `${lead} d`,
				line: `${T.leadTimeDays} d or less`,
				status: lead <= T.leadTimeDays ? "on target" : "off",
			});
		}
		if (cyc !== undefined) {
			rows.push({
				metric: "Cycle time",
				value: `${cyc} d`,
				line: `${T.cycleTimeDays} d or less`,
				status: cyc <= T.cycleTimeDays ? "on target" : "off",
			});
		}

		const core = [roadmap, sprint, epic, sat, adopt].filter((v) => v !== undefined).length;
		if (rows.length < 2) {
			return {
				report: sections([
					"Not enough to rate. Give at least two metrics. Start with roadmap_pct (it is the first number Marian checks) and sprint_completion_pct.",
					`Thresholds: roadmap ${T.roadmapPct}%+, sprint completion ${T.sprintCompletionPct}%+, epic cycle time ${T.epicCycleWeeks} weeks median or less, satisfaction about ${T.satisfaction}/10, adoption ${T.adoptionPct}%+. Optional: epics in progress ${T.epicsInProgress} or fewer per team, lead time ${T.leadTimeDays} days, cycle time ${T.cycleTimeDays} days.`,
					"Epic cycle time and ticket data come out of Jira. Marian has a free open-source lead and cycle time extractor on GitHub (marian-kamenistak/jira-lead-cycle-time-duration-extractor).",
				]),
				data: { rated: false },
			};
		}

		const off = rows.filter((r) => r.status === "off");
		const watch = rows.filter((r) => r.status === "watch");
		const onTarget = rows.length - off.length - watch.length;
		const offRoadmap = roadmap !== undefined ? 100 - roadmap : undefined;
		const alarm = offRoadmap !== undefined && offRoadmap >= T.offRoadmapAlarmPct;

		// Priority: roadmap first (first number Marian checks), then adoption, sprint, cycle, satisfaction.
		const priority = [
			"Roadmap contribution",
			"Adoption rate",
			"Sprint completion",
			"Epic cycle time",
			"Team satisfaction",
			"Epics in progress",
			"Lead time",
			"Cycle time",
		];
		const bottleneck = [...off, ...watch].sort(
			(x, y) => priority.indexOf(x.metric) - priority.indexOf(y.metric),
		)[0];

		let verdict: string;
		if (!off.length && !watch.length) {
			verdict = `Healthy: all ${rows.length} metrics are on target.`;
		} else if (
			roadmap !== undefined &&
			roadmap < T.roadmapFloorPct &&
			sprint !== undefined &&
			sprint >= T.sprintCompletionPct
		) {
			verdict = `Busy on the wrong work: the team delivers what it plans (${sprint}% sprint completion) but only ${roadmap}% of its time goes to the roadmap. A fast team building the wrong things is expensive busy work.`;
		} else if (
			sprint !== undefined &&
			sprint < T.sprintCompletionPct &&
			!off.some((r) => r.metric === "Roadmap contribution")
		) {
			verdict = `Planning trust problem first: sprint completion ${sprint}% is under ${T.sprintCompletionPct}%, and a lower rate often signals underlying trust issues that bleed into productivity and morale.`;
		} else {
			verdict = `${onTarget} of ${rows.length} on target, ${off.length + watch.length} to fix. Start with ${bottleneck.metric.toLowerCase()}.`;
		}

		const table = [
			"| Metric | Yours | Line | Status |",
			"|---|---|---|---|",
			...rows.map((r) => `| ${r.metric} | ${r.value} | ${r.line} | ${r.status} |`),
		].join("\n");

		const heads: string[] = [];
		if (alarm)
			heads.push(
				`${offRoadmap}% of the time is off-roadmap, past the ${T.offRoadmapAlarmPct}% alarm. That is the whole problem before any speed metric`,
			);
		if (sprint !== undefined && sprint < T.sprintCompletionPct) {
			heads.push(
				"Marian's cost line: a team delivering at 55% instead of 80% wastes 30k EUR or more per engineer per year",
			);
		}
		if (sat !== undefined && sat < T.satisfaction)
			heads.push(
				"a sudden satisfaction drop is a red flag, so check the trend, not only the level",
			);
		if (ai && roadmap !== undefined && roadmap < T.roadmapPct) {
			heads.push(
				"AI tools speed up the work you give them, including the wrong work, so fix roadmap contribution before crediting the rollout",
			);
		} else if (ai) {
			heads.push(
				"to judge the AI rollout, take these numbers before and after, not activity counts",
			);
		}

		const missing: [string, string][] = [];
		if (core < 5)
			missing.push([
				"the remaining core metrics",
				"five give the full picture, and roadmap contribution is checked first",
			]);

		return {
			report: sections([
				verdict,
				table,
				bottleneck
					? `Bottleneck: ${bottleneck.metric.toLowerCase()} (${bottleneck.value} against ${bottleneck.line}).`
					: false,
				heads.length ? `Heads-up: ${heads.join("; ")}.` : false,
				"Not covered: the four DORA numbers (add them later, if you still need them) and the Product:Tech ratio. Where Marian's sources differ, the team-health thresholds this server already publishes win: roadmap 60%+ (the DORA post says 50-80%) and adoption 60%+ (the post says 65% minimum).",
				askUser(missing),
				!bottleneck
					? next(
							"plan_ai_transformation",
							null,
							"to see which AI adoption level these numbers should be measured against.",
						)
					: bottleneck.metric === "Roadmap contribution" || alarm
						? next(
								"get_engineering_leadership_benchmarks",
								{ topic: "team-health-thresholds" },
								"for the full list of team-health lines, then plan the roadmap conversation with plan_influence_pitch.",
							)
						: next(
								"plan_new_team_first_90_days",
								null,
								"if you just took over this team: the week 6 audit is built around these numbers.",
							),
			]),
			data: { rated: true, on_target: onTarget, off: off.length + watch.length },
		};
	},
};
