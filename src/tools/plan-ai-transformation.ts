/**
 * plan_ai_transformation: where a company sits on Marian's five-level AI adoption ladder, the two
 * KPIs for that level, and what is left of the six-month plan.
 *
 * Source: /blog/head-of-ai-transformation-playbook/ (mc-web
 * src/content/blog/head-of-ai-transformation-playbook.mdx, including the HeadOfAiPlaybook
 * component rendered in it). Used: the five levels and their two KPIs each, the four metrics to
 * stop reporting on their own, the month 1-6 plan, the contract-first rule (goals at 3, 6, 12
 * months, people, budget, finance access), an AI team of 4 to 6, IBM's average of five people,
 * "stop climbing at L3 until finance can see the money", McKinsey 80% vs 37%, DX coding about 16%
 * of a developer's day. The level is the highest one whose checks are all true; the checks are
 * the "what to do" items of each level in the post.
 */

import { z } from "zod";
import { askUser, bool, FREE, next, num, postPath, sections, type ToolModule } from "./shared";

const SLUG = "head-of-ai-transformation-playbook";

const LEVELS = [
	{
		name: "Licences, bought like a fool",
		kpis: [
			"AI spend per weekly active user (monthly AI spend, seats plus tokens, divided by people who used AI that week)",
			"Pilot decision rate (pilots older than 90 days with a written ship or kill decision, divided by all of them)",
		],
		ask: 'Ask your CTO: "What did last month\'s AI bill buy us? One sentence, with a number."',
	},
	{
		name: "Connectors, knowledge base, skills",
		kpis: [
			"Reused skills (shared skills used by at least two teams in the last 30 days)",
			"Agent-mode share in the lowest team (people using agent or chat mode, not only autocomplete, divided by people with a seat; report the lowest team)",
		],
		ask: 'Ask your champions: "Which skill did someone from another team use this week, and what did it save them?"',
	},
	{
		name: "Automation and the first AI team",
		kpis: [
			"Verified hours saved per person per week (from scheduled runs, cross-checked with a survey, never the survey alone)",
			"Net AI return per person per month (half the value of the verified hours, minus AI spend per person)",
		],
		ask: 'Ask your CFO: "Which of these numbers would you sign off in a budget review, and which would you laugh at?"',
	},
	{
		name: "Token telemetry, AI-native delivery",
		kpis: [
			"AI cost per shipped change (a team's AI spend divided by changes deployed that month)",
			"Spec-to-production lead time in median days, counted only if change failure rate did not rise",
		],
		ask: 'Ask the two teams: "Where did last month\'s slowest change wait, and for whom?"',
	},
	{
		name: "Self-running workflows",
		kpis: [
			"Unattended run rate (scheduled runs that finished and passed validation with no human touch, divided by all runs)",
			"Agent-delivered work share (merged PRs or tasks done by agents under a team's ownership, divided by all of them)",
		],
		ask: 'Ask the workflow owner: "When did this last stop itself, and who read why?"',
	},
] as const;

const MONTHS = [
	"M1 sign the contract, take the baseline of the L1 and L2 KPIs. Do not announce a strategy yet",
	"M2 clean up the licence mess: one 30-minute ship, kill or park decision per pilot, connect four tools, publish ten skills",
	"M3 build the first AI team: 4 from inside plus one hire who has done it, a hackathon where only what is in production counts, first scorecard to CTO and CFO",
	"M4 send the team into the business: one member per department, three days a week, each with a customer-touching automation within four weeks; turn on token telemetry by team",
	"M5 prove the money: eight weeks of the two L3 KPIs against the baseline, then a review where the CFO decides if the number is real",
	"M6 decide L4: write the month-6 memo and sign the next contract. If finance saw the money, start AI-native delivery in two teams; if not, stay at L3",
];

const STOP_REPORTING =
	"seat utilisation (90% of DORA 2025 respondents already use AI), suggestion acceptance rate, share of AI-written code, self-reported speed (METR: developers felt 20% faster and were 19% slower)";

export const planAiTransformation: ToolModule = {
	service: {
		id: "plan_ai_transformation",
		title: "Where is your company on AI, and what is next?",
		description:
			"Finds a company's level (1-5) on Marian's AI adoption ladder from yes/no checks, gives the two KPIs to measure at that level, what is missing for the next one, and the part of his six-month plan that is still ahead: contract, licence clean-up, first AI team, sending it into the business, proving the money, deciding L4. Flags the L3 brake (do not climb until finance sees the money), a solo seat with no team, and vanity metrics. Computed from your inputs, no model call.",
		tags: ["ai-transformation", "chief-ai-officer", "maturity-model", "kpi", "ai-adoption"],
		examples: [
			"Where is my company on AI maturity, and what do I do next?",
			"I just became Head of AI Transformation. What is my six-month plan?",
			"Which KPIs should I track for our AI rollout?",
		],
		question: "Where is my org on AI maturity, and what's next?",
		summary:
			"Finds the maturity level (1-5) with its two KPIs and builds what is left of the six-month plan",
		kind: "judgment",
		price: FREE,
		fulfilment: "immediate",
		sourcePath: postPath(SLUG),
		inputSchema: {
			has_contract: z
				.boolean()
				.optional()
				.describe(
					"Is there a written contract with the CTO or CEO: goals at 3, 6 and 12 months, named people, budget, access to finance data?",
				),
			tools_and_pilots_on_one_sheet: z
				.boolean()
				.optional()
				.describe(
					"Is every AI tool, seat, key and pilot on one sheet with cost, owner and the number it should move?",
				),
			pilots_decided_in_90_days: z
				.boolean()
				.optional()
				.describe("Does every pilot get a written ship or kill decision within 90 days?"),
			connectors_and_knowledge_base: z
				.boolean()
				.optional()
				.describe(
					"Is AI connected to the code host, ticket tracker, wiki and support desk, with one knowledge base?",
				),
			skills_reused_by_two_teams: z
				.boolean()
				.optional()
				.describe("Are shared skills used by at least two teams in the last 30 days?"),
			scheduled_automations_by_ai_team: z
				.boolean()
				.optional()
				.describe("Do scheduled, logged, owned automations run, built by a small AI team?"),
			finance_signed_off_savings: z
				.boolean()
				.optional()
				.describe("Has finance reviewed and accepted the verified hours and net return?"),
			token_telemetry_by_team: z
				.boolean()
				.optional()
				.describe("Do you see token spend per person and per team?"),
			spec_driven_delivery: z
				.boolean()
				.optional()
				.describe(
					"Do teams build spec-first, with AI writing, reviewing, testing and shipping against the spec?",
				),
			self_running_validated_workflows: z
				.boolean()
				.optional()
				.describe(
					"Do multi-step workflows run unattended, each with a validation step that can stop it and an audit log?",
				),
			ai_team_size: z
				.number()
				.int()
				.min(0)
				.max(200)
				.optional()
				.describe("People on the AI team, not counting you. The playbook says 4 to 6."),
			reports_vanity_metrics: z
				.boolean()
				.optional()
				.describe(
					"Do you report seat counts, suggestion acceptance, AI-written code share or self-reported speed as success?",
				),
		},
	},

	handler: (a) => {
		const t = (k: string) => bool(a[k]) === true;
		const contract = t("has_contract");
		const l2 =
			t("tools_and_pilots_on_one_sheet") &&
			t("pilots_decided_in_90_days") &&
			t("connectors_and_knowledge_base") &&
			t("skills_reused_by_two_teams");
		const l3 = l2 && t("scheduled_automations_by_ai_team");
		const money = t("finance_signed_off_savings");
		const l4 = l3 && money && t("token_telemetry_by_team") && t("spec_driven_delivery");
		const l5 = l4 && t("self_running_validated_workflows");
		const level = l5 ? 5 : l4 ? 4 : l3 ? 3 : l2 ? 2 : 1;
		const team = num(a.ai_team_size);

		const L = LEVELS[level - 1];
		const missingForNext: string[] = [];
		if (level === 1) {
			if (!t("tools_and_pilots_on_one_sheet"))
				missingForNext.push("every tool, seat, key and pilot on one sheet");
			if (!t("pilots_decided_in_90_days"))
				missingForNext.push("a ship or kill decision on every pilot within 90 days");
			if (!t("connectors_and_knowledge_base"))
				missingForNext.push("connectors and one knowledge base");
			if (!t("skills_reused_by_two_teams")) missingForNext.push("skills reused by two teams");
		} else if (level === 2) {
			missingForNext.push("an AI team of 4 to 6 running scheduled, logged automations");
		} else if (level === 3) {
			if (!money) missingForNext.push("finance signing off the numbers");
			if (!t("token_telemetry_by_team")) missingForNext.push("token telemetry by team");
			if (!t("spec_driven_delivery"))
				missingForNext.push("spec-driven delivery in two teams");
		} else if (level === 4) {
			missingForNext.push(
				"workflows promoted only after a quarter at L3 with a stable owner, each with a validation step that can stop it",
			);
		}

		// Where the six-month plan resumes.
		let start = 1;
		if (level === 1 && contract && t("tools_and_pilots_on_one_sheet")) start = 2;
		if (level === 2) start = contract ? 3 : 1;
		if (level === 3) start = contract ? (money ? 6 : 4) : 1;
		const plan = level >= 4 ? [] : MONTHS.slice(start - 1);

		const heads: string[] = [];
		if (bool(a.has_contract) === false) {
			heads.push(
				"sign the contract before you write any strategy: goals at 3, 6 and 12 months, named people, a budget and access to finance data. A seat with no people and no budget is a strategy you will present for a year",
			);
		}
		if (level === 3 && !money) {
			heads.push(
				"this is the L3 brake: stop climbing until finance can see the money, because the rest of the ladder costs more and only pays off if L3 does",
			);
		}
		if (team !== undefined && team <= 1) {
			heads.push(
				`an AI team of ${team} is a solo seat. IBM's study of 600+ Chief AI Officers found the average team has five people, and smaller teams are less successful`,
			);
		} else if (team !== undefined && team < 4 && level >= 2) {
			heads.push(
				`${team} people is under the 4 to 6 the playbook builds the first AI team from`,
			);
		}
		if (t("reports_vanity_metrics"))
			heads.push(`stop reporting these on their own: ${STOP_REPORTING}`);

		const where =
			level === 3 || level === 2
				? "Where this sits: Marian's ladder, not a benchmark of other companies. For the money question, McKinsey's 2026 survey found 80% of companies report individual productivity gains and 37% see any EBIT impact, and DX estimates coding is about 16% of a developer's day."
				: "Where this sits: Marian's ladder, not a benchmark of other companies. The six-month plan covers L1 to the L4 decision only.";

		const missing: [string, string][] = [];
		if (team === undefined && level >= 2)
			missing.push(["ai_team_size", "4 to 6 is the target, a solo seat fails"]);
		if (bool(a.has_contract) === undefined)
			missing.push(["has_contract", "no contract means month 1 first, whatever the level"]);

		return {
			report: sections([
				`Level ${level} of 5: ${L.name}. Measure only these two KPIs; the next level's KPIs are noise until you get there:\n- ${L.kpis.join("\n- ")}`,
				missingForNext.length
					? `To reach level ${level + 1}: ${missingForNext.join("; ")}.`
					: level === 5
						? "Top of the ladder. Keep the validation steps honest: agent washing is real, and a cron job with a prompt in it is not L5."
						: false,
				plan.length ? `Plan still ahead:\n${plan.map((m) => `- ${m}`).join("\n")}` : false,
				heads.length ? `Heads-up: ${heads.join("; ")}.` : false,
				L.ask,
				where,
				askUser(missing),
				next(
					"sort_team_ai_adoption",
					null,
					"with the people on your team: the plan fails if you ignore who will not make it, and month 3 ends with that scorecard.",
				),
			]),
			data: { level, plan_start_month: plan.length ? start : null },
		};
	},
};
