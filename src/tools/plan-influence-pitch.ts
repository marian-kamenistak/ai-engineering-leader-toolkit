/**
 * plan_influence_pitch: where an ask sits on the six levels of influence, and what to add.
 *
 * Source: /blog/how-to-influence-my-manager/ (mc-web src/content/blog/how-to-influence-my-manager.mdx).
 * Used from the post: the six levels (problem; + solution; + data; + metrics; + ROI; "I fixed
 * it, this is the impact"), what each level earns, the worked example (42% of 14 releases failed
 * in six months, one sprint to automate, change failure rate to 10%, churn down 15% worth about
 * 200k a month), ROI within 3 to 6 months, shuttle diplomacy before a meeting of 6+ people, and
 * picking a moment when the manager has headspace. The level is computed as the longest
 * unbroken chain of what the user already has.
 */

import { z } from "zod";
import { askUser, bool, FREE, next, num, postPath, sections, type ToolModule } from "./shared";

const SLUG = "how-to-influence-my-manager";

const LEVELS = [
	{
		name: "Problem",
		earns: "Complaints without constructive input harm your reputation, and no one listens.",
	},
	{ name: "Problem + solution", earns: "You start to catch your manager's attention." },
	{
		name: "Problem + data + solution",
		earns: "You win an extra two minutes of their time, and a dedicated meeting.",
	},
	{
		name: "Problem + data + solution + metrics",
		earns: "You have your manager's undivided attention.",
	},
	{
		name: "Problem + data + solution + ROI",
		earns: "Your manager can decide without extra meetings: the definition of success is clear and the value is shown.",
	},
	{
		name: '"I fixed it, this is the impact"',
		earns: "The #1 way to influence: results without asking permission.",
	},
] as const;

const ADD: Record<number, string> = {
	1: "Add a solution: say what you would do, not only what is wrong.",
	2: 'Add data: a count and a time window ("42% of 14 releases failed in the last six months").',
	3: 'Add success metrics: effort and the number you expect to move ("one sprint of my team, change failure rate down to 10%").',
	4: 'Add ROI: compare cost with return in money ("churn down 15%, about 200k a month"), and show it within 3 to 6 months.',
	5: "do it. Fix the issue in your own scope, then tell your manager what changed, informally, with the data.",
};

export const planInfluencePitch: ToolModule = {
	service: {
		id: "plan_influence_pitch",
		title: "Plan the pitch that gets your manager to say yes",
		description:
			"Places your ask on Marian's six levels of influence (problem; plus solution; plus data; plus metrics; plus ROI; already fixed) from what you already have, says what the manager will do at that level, names the one thing to add to climb a level, and flags pitching mistakes: ROI without data, a first pitch in a big meeting, a busy manager, payback beyond 3 to 6 months. Computed from your inputs, no model call.",
		tags: ["influence", "managing-up", "career", "communication"],
		examples: [
			"How do I get my manager to say yes to test automation?",
			"My manager keeps ignoring my ideas. What am I missing?",
			"I have the data and a proposal. Is that enough to get budget?",
		],
		question: "How do I get my manager to say yes?",
		summary:
			"Places your ask on the six influence levels, says what to add to reach ROI level, flags pitching mistakes",
		kind: "judgment",
		price: FREE,
		fulfilment: "immediate",
		sourcePath: postPath(SLUG),
		inputSchema: {
			has_solution: z
				.boolean()
				.describe("Do you bring a concrete proposal, not just the problem?"),
			has_data: z
				.boolean()
				.optional()
				.describe("Is the problem backed by numbers over a time window?"),
			has_success_metrics: z
				.boolean()
				.optional()
				.describe("Do you state the effort and the number the fix will move?"),
			has_roi: z.boolean().optional().describe("Do you compare cost and return in money?"),
			already_fixed: z
				.boolean()
				.optional()
				.describe(
					"Have you already fixed it in your own scope and have the impact measured?",
				),
			payback_months: z
				.number()
				.min(0)
				.max(120)
				.optional()
				.describe("Months until the return shows. Managers want 3 to 6."),
			first_hearing_is_a_meeting: z
				.boolean()
				.optional()
				.describe("Will the first time decision-makers hear this be in a formal meeting?"),
			manager_is_busy_now: z
				.boolean()
				.optional()
				.describe("Is your manager stretched or unfocused this week?"),
		},
	},

	handler: (a) => {
		const sol = a.has_solution as boolean;
		const data = bool(a.has_data) ?? false;
		const metrics = bool(a.has_success_metrics) ?? false;
		const roi = bool(a.has_roi) ?? false;
		const fixed = bool(a.already_fixed) ?? false;
		const payback = num(a.payback_months);
		const meeting = bool(a.first_hearing_is_a_meeting);
		const busy = bool(a.manager_is_busy_now);

		// Longest unbroken chain: problem, solution, data, metrics, ROI.
		const chain = [true, sol, data, metrics, roi];
		let level = 0;
		while (level < 5 && chain[level]) level++;
		if (fixed) level = 6;

		const heads: string[] = [];
		if (!fixed) {
			if (roi && !data)
				heads.push(
					"you have ROI but no data under it, and ROI without data won't survive the first question",
				);
			if (metrics && !data)
				heads.push("metrics without the data that shows the problem read as a guess");
			if (roi && !sol) heads.push("ROI needs a proposal to price");
		}
		if (payback !== undefined && payback > 6) {
			heads.push(
				`payback in ${payback} months is beyond the 3 to 6 months managers expect, so shrink the first step`,
			);
		}
		if (meeting) {
			heads.push(
				"do not present it first in a meeting. Use shuttle diplomacy: informal talks with the key decision-makers, materials sent ahead, then the formal meeting once the feedback is positive. Starting with a 6+ person meeting is the usual mistake",
			);
		}
		if (busy) heads.push("a busy manager has no headspace for it, so wait a few days");
		if (level === 1) {
			heads.push(
				"do not make raising problems a habit, or you become known as an unhappy employee",
			);
		}

		const missing: [string, string][] = [];
		if (!data && sol) missing.push(["has_data", "level 3 is where you win dedicated time"]);
		if (payback === undefined && roi)
			missing.push(["payback_months", "managers expect 3 to 6"]);

		const nextTool =
			level >= 4
				? next(
						"build_mentoring_business_case",
						{ role: "engineering_manager" },
						"if the ask is a mentoring budget: it builds the ROI math and the manager email.",
					)
				: next(
						"rate_team_delivery_health",
						null,
						"with your team's own sprint_completion_pct and roadmap_pct if the problem is delivery. Use the result as your level 3 data.",
					);

		const L = LEVELS[level - 1];
		return {
			report: sections([
				`You are at level ${level} of 6: ${L.name}. ${L.earns}`,
				level < 6
					? `To reach level ${level + 1}: ${ADD[level]}`
					: "You are at the top of the ladder. Keep the story short: issue, hypothesis, solution, impact in data.",
				level === 5 || level === 4
					? "Check the other side too: if the effort is bigger than the return (half a year of two teams for a feature that adds 20% revenue), the ROI says no. Better to find that out yourself than to have your manager find it."
					: false,
				heads.length ? `Heads-up: ${heads.join("; ")}.` : false,
				askUser(missing),
				"Where this sits: the six levels and the 42%-of-14-releases example are Marian's own, from coaching. Company politics and your manager's style are not covered.",
				nextTool,
			]),
			data: { level },
		};
	},
};
