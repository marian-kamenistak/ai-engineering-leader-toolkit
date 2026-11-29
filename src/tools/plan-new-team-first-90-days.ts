/**
 * plan_new_team_first_90_days: the 30-60-90 contract, adapted to the state of the team.
 *
 * Source: /blog/guide-to-leading-your-new-dev-team/ (mc-web
 * src/content/blog/guide-to-leading-your-new-dev-team.mdx). The week-by-week plan, the contract
 * sentence, the five audit areas, the "60% of time on non-roadmap tasks" line and the lessons
 * are the post's. Adaptation rules (audit order, week-7 first improvement, probation squeeze)
 * only reorder and emphasise the post's own items. The 6-8 direct reports line is the existing
 * manager-time threshold in src/mentoring.ts, not from this post.
 */

import { z } from "zod";
import { bool, FREE, next, num, postPath, sections, str, type ToolModule } from "./shared";

const SLUG = "guide-to-leading-your-new-dev-team";
const DAY = 86_400_000;

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const planNewTeamFirst90Days: ToolModule = {
	service: {
		id: "plan_new_team_first_90_days",
		title: "Plan your first 90 days with a new dev team",
		description:
			"Builds Marian's 30-60-90 plan for taking over a dev team: the three-month contract, a week-by-week plan (relationships, territory, expectations, team charter, company workflows, audit, first improvement, audit presentation), dated if you give a start date. Adapts to the state of the team: audit order, what to improve first, an unrealistic roadmap, one communication channel, no mentor, a probation that ends early, too many direct reports. Computed from your inputs, no model call.",
		tags: ["first-90-days", "onboarding", "team-lead", "engineering-management"],
		examples: [
			"I'm taking over a dev team next month. What is my 90-day plan?",
			"I start as engineering manager on 2027-01-11 and probation is 3 months. Plan it.",
			"New team lead, the roadmap is unrealistic and delivery is stalled. Where do I start?",
		],
		question: "I'm taking over a team, what's my 90-day plan?",
		summary:
			"The 30-60-90 contract and week-by-week plan, dated and adapted to the state of the team (audit order, first improvement, probation squeeze)",
		kind: "judgment",
		price: FREE,
		fulfilment: "immediate",
		sourcePath: postPath(SLUG),
		inputSchema: {
			start_date: z
				.string()
				.regex(/^\d{4}-\d{2}-\d{2}$/)
				.optional()
				.describe(
					"Your first day, YYYY-MM-DD. Gives dated milestones and puts day 90 in your calendar.",
				),
			probation_months: z
				.number()
				.min(0)
				.max(12)
				.optional()
				.describe(
					"Length of your probation in months. The audit presentation must land before it ends.",
				),
			direct_reports: z
				.number()
				.int()
				.min(0)
				.max(100)
				.optional()
				.describe("How many people report to you."),
			roadmap_share_pct: z
				.number()
				.min(0)
				.max(100)
				.optional()
				.describe("Your estimate of the team's time spent on roadmap work, 0-100."),
			roadmap_unrealistic: z
				.boolean()
				.optional()
				.describe("Is the committed roadmap timeline unrealistic?"),
			backlog_unreviewed: z
				.boolean()
				.optional()
				.describe("Is the backlog huge and rarely reviewed?"),
			delivery_stalled: z
				.boolean()
				.optional()
				.describe(
					"Does delivery stall: flaky tests, no confidence in releases, old tasks never closed?",
				),
			people_problem: z
				.boolean()
				.optional()
				.describe(
					"Is there an underperformer, weak product management or a strained stakeholder?",
				),
			no_roadmap_visual: z
				.boolean()
				.optional()
				.describe("Does the team lack a roadmap visualisation?"),
			single_comms_channel: z
				.boolean()
				.optional()
				.describe("Does the team have only one communication channel?"),
			no_mentor: z
				.boolean()
				.optional()
				.describe("Do you lack a buddy or mentor for this transition?"),
		},
	},

	handler: (a) => {
		const startIso = str(a.start_date);
		const start = startIso ? Date.parse(`${startIso}T00:00:00Z`) : NaN;
		const hasStart = Number.isFinite(start);
		const probation = num(a.probation_months);
		const reports = num(a.direct_reports);
		const share = num(a.roadmap_share_pct);
		const unrealistic = bool(a.roadmap_unrealistic);
		const backlog = bool(a.backlog_unreviewed);
		const stalled = bool(a.delivery_stalled);
		const people = bool(a.people_problem);
		const noVisual = bool(a.no_roadmap_visual);
		const oneChannel = bool(a.single_comms_channel);
		const noMentor = bool(a.no_mentor);

		const day = (n: number) => (hasStart ? `, ${iso(start + n * DAY)}` : "");
		const roadmapLow = share !== undefined && share <= 40;

		// Audit areas flagged by the caller come first; the post's own order breaks ties.
		const audit = [
			{
				k: "Time on the roadmap",
				flag: roadmapLow,
				how: "pull the last three sprints and check priorities; a 1-5 scheme for tasks if bug fixes dominate",
			},
			{
				k: "Backlog clarity",
				flag: backlog === true,
				how: "review it regularly, nobody should prioritise from personal judgment",
			},
			{
				k: "Stalled delivery",
				flag: stalled === true,
				how: "find the root cause, ask who owns release confidence, close old tasks before starting new ones",
			},
			{
				k: "Roadmap visualisation",
				flag: noVisual === true,
				how: "put it in the team charter so outsiders stop dictating content",
			},
			{
				k: "People",
				flag: people === true,
				how: "underperformers, weak product management, strained stakeholders, tackle directly",
			},
		];
		const ordered = [...audit.filter((x) => x.flag), ...audit.filter((x) => !x.flag)];

		const firstFix = stalled
			? "fix the pipelines"
			: people
				? "address the personnel issue"
				: backlog
					? "review the backlog"
					: "improve the two-level code review";

		const heads: string[] = [];
		if (probation !== undefined && probation > 0 && probation < 3) {
			const end = hasStart
				? ` ${iso(new Date(start).setUTCMonth(new Date(start).getUTCMonth() + probation))}`
				: "";
			heads.push(
				`probation ends${end || ` in ${probation} month(s)`}, before day 90. Present your audit before it ends, so pull weeks 6 and 10 forward`,
			);
		}
		if (reports !== undefined && reports > 8) {
			heads.push(
				`${reports} reports is past the 6-8 a manager can support at 10-15% of their time each, so the week 1 rounds will not fit`,
			);
		}
		if (unrealistic) {
			heads.push(
				'roadmap unrealistic: in week 3 ask "How can we accomplish XYZ within this timeframe? If it\'s not feasible, what alternatives can we explore?" Yes plus a miracle is a losing strategy',
			);
		}
		if (oneChannel)
			heads.push(
				"one comms channel is a mess: split public, private and escalation channels in week 5",
			);
		if (noMentor) heads.push("ask for a buddy or mentor to review your audit findings");
		if (roadmapLow)
			heads.push(
				`${100 - (share as number)}% of the time off-roadmap matches the pattern Marian warns about: teams deliver half of what was planned`,
			);

		const nextLine = people
			? next(
					"decide_fire_fix_or_invest",
					null,
					"for the person problem; give it the three criteria before week 7.",
				)
			: next(
					"rate_team_delivery_health",
					null,
					"with the numbers you pull in week 6; it names the bottleneck to present in week 10.",
				);

		return {
			report: sections([
				`Month 1 listen, month 2 fix, month 3 present. Day 90${day(90)}${hasStart ? "," : ""} is your deadline: mark it in the calendar. Contract: "In three months, I'll embrace the new dev team, complete an internal audit, and present my battle plan."`,
				[
					`Month 1, understand and support (day 30${day(30)}):`,
					`- W1 relationships: two catch-ups a week with your manager, informal face-to-face with${reports !== undefined ? ` your ${reports}` : " peers and"} direct reports, attend every ceremony`,
					"- W2 territory: product strategy, business model, customers",
					"- W3 expectations: question unrealistic timelines with data",
					"- W4 team charter: purpose, communication protocols, roadmap, workload, knowledge base",
					`Month 2, team productivity (day 60${day(60)}):`,
					"- W5 how the company runs: processes, tools, OKRs, idea to customer",
					`- W6 audit, 1-2 days a week: ${ordered.map((x, i) => `${i + 1}) ${x.k}`).join(", ")}`,
					`- W7 first small improvement: ${firstFix}. No drastic change in month 1`,
					"- W8 strengthen relationships: one small improvement per person",
					`Month 3, own the result (day 90${day(90)}):`,
					"- W9 company-wide view: HR protocols, career framework, promotion and layoff criteria, escalation, blocker rules",
					"- W10 present audit findings with two quarters of delivery data; two priority areas",
					"- W11 start one larger systemic issue",
					"- W12 close the loop with your manager: \"Here's what I've discovered, why these priorities matter, and the proposal I recommend. Are you on board?\"",
				].join("\n"),
				`Audit first: ${ordered[0].k} (${ordered[0].how}).`,
				heads.length ? `Heads-up: ${heads.join("; ")}.` : false,
				nextLine,
			]),
			data: { audit_order: ordered.map((x) => x.k), first_improvement: firstFix },
		};
	},
};
