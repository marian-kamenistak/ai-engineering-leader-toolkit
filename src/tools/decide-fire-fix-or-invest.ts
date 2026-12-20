/**
 * decide_fire_fix_or_invest: the three performance criteria, as a verdict.
 *
 * Source: /blog/3-performance-criteria-every-leader-needs/ (mc-web
 * src/content/blog/3-performance-criteria-every-leader-needs.mdx). Numbers used: 60% of your
 * time, 70% of improvement plans fail, 80% of underperformance is communication and culture,
 * 70% capacity bouncing back at 120% after a life event, 10-15 minute check-ins every other day,
 * three more months as the default delay, six months as the wait to avoid. All are the post's
 * own words and are labelled as Marian's experience in the output, not as a study.
 */

import { z } from "zod";
import { askUser, bullets, FREE, next, num, postPath, sections, type ToolModule } from "./shared";

const SLUG = "3-performance-criteria-every-leader-needs";
const GAPS = ["communication-or-fit", "technical-eager-to-learn", "unclear"] as const;

const SUCCESS_EXAMPLES = [
	"high-quality pull requests every two weeks",
	"mentoring a junior developer through probation",
	"leading a decision-making meeting",
	"owning new functionality end to end",
	"better code quality and deployment speed",
];

export const decideFireFixOrInvest: ToolModule = {
	service: {
		id: "decide_fire_fix_or_invest",
		title: "Fire, fix or invest: a decision aid for one hard case",
		description:
			"Answers 'should I fire, fix or invest in this person?' with Marian's three performance criteria: is the person toxic, do they take 60%+ of your time, and is it a fixable communication or technical gap. Returns a verdict (fire, lean fire, fix, invest), warns when an improvement plan is the wrong tool (about 70% fail, in Marian's experience), and gives either exit steps or a written definition of success to hand over. A one-off decision aid from the manager's own answers: it takes no name, keeps no score and compares nobody. Computed from your inputs, no model call.",
		tags: ["performance", "management", "underperformance", "firing"],
		examples: [
			"Should I let someone go or give them another three months?",
			"One engineer takes most of my week and the team is slipping. What now?",
			"Is a performance improvement plan worth it for someone who resists feedback?",
		],
		question: "Should I fire, fix or invest in this person?",
		summary:
			"Three criteria (toxic, 60%+ of your time, fixable gap) become a fire / fix / invest verdict, with exit steps or a written success definition",
		kind: "judgment",
		price: FREE,
		fulfilment: "immediate",
		sourcePath: postPath(SLUG),
		inputSchema: {
			toxic: z
				.boolean()
				.describe(
					"Is the person toxic: gossip, conflict, undermining others? Behaviour that spreads, not a skills gap. Set it only from what the user said; if they did not say, ask.",
				),
			time_share_pct: z
				.number()
				.min(0)
				.max(100)
				.optional()
				.describe(
					"Share of your working time this one person takes, 0-100. 60 or more means the fit is wrong.",
				),
			gap: z
				.enum(GAPS)
				.optional()
				.describe(
					"Nature of the gap. communication-or-fit: avoids asking for help, shies from communication, resists feedback. technical-eager-to-learn: struggles technically but wants to learn. unclear: you do not know yet.",
				),
			in_probation: z
				.boolean()
				.optional()
				.describe("Is the person still in their probation period?"),
			life_event: z
				.boolean()
				.optional()
				.describe(
					"Is a major life event (childbirth, health, personal struggle) behind the drop?",
				),
			on_improvement_plan: z
				.boolean()
				.optional()
				.describe("Is the person already on a performance improvement plan?"),
			months_since_first_concern: z
				.number()
				.min(0)
				.max(60)
				.optional()
				.describe("Months since you first had the concern."),
		},
	},

	handler: (a) => {
		const toxic = a.toxic as boolean;
		const share = num(a.time_share_pct);
		const gap = a.gap as (typeof GAPS)[number] | undefined;
		const probation = a.in_probation as boolean | undefined;
		const lifeEvent = a.life_event as boolean | undefined;
		const onPlan = a.on_improvement_plan as boolean | undefined;
		const months = num(a.months_since_first_concern);

		const heavy = share !== undefined && share >= 60;
		type Verdict = "fire" | "lean-fire" | "fix" | "invest";
		let verdict: Verdict;
		let headline: string;
		if (lifeEvent && !toxic) {
			verdict = "invest";
			headline =
				"Invest, with a time box. A life event is the one exception: accommodate them at 70% capacity, knowing they can bounce back at 120%.";
		} else if (toxic) {
			verdict = "fire";
			headline =
				"Fire. Act now. An improvement plan won't fix a toxic attitude, and keeping the person lowers the bar for everyone else.";
		} else if (heavy) {
			verdict = "lean-fire";
			headline = `Lean fire. One person takes ${share}% of your time, and past 60% the fit is wrong. Your job is the whole team.`;
		} else if (gap === "technical-eager-to-learn") {
			verdict = "invest";
			headline =
				"Invest. A technical gap with a willing learner is the cheap case: mentorship, training and structured guidance, then they improve or they don't.";
		} else if (gap === "communication-or-fit") {
			verdict = "fix";
			headline =
				"Fix, with a written deadline. This is a communication or fit gap (80% of underperformance, in Marian's experience), so a technical plan will miss it.";
		} else {
			verdict = "fix";
			headline =
				"Fix, once you know the gap. Name it first, then write the definition of success.";
		}

		const table = [
			"| Criterion | Your answer | Line |",
			"|---|---|---|",
			`| Toxic | ${toxic ? "yes" : "no"} | any yes means act now |`,
			`| Share of your time | ${share === undefined ? "not given" : `${share}%`} | 60%+ means the fit is wrong |`,
			`| Fixable gap | ${gap ?? "not given"} | communication or fit vs technical |`,
		].join("\n");

		const exiting = verdict === "fire" || verdict === "lean-fire";
		const exitSteps = exiting
			? `Exit steps:\n${bullets([
					'Ask the team before the probation review: "How do you want me to end the meeting? Are we satisfied or not?" Then handle the exit yourself.',
					'Stay high level: "I trust my team, I trust their decision, and here\'s the result." No debate over small details.',
					"End well: honest feedback, a referral if they fit elsewhere, welcome back in a year if they improve.",
					"Team undecided? Ask the product manager, QA or peers outside the hierarchy.",
				])}`
			: false;

		const successDef = !exiting
			? `Write the definition of success down, with a date. Pick what fits: ${SUCCESS_EXAMPLES.join("; ")}. Miss it in a reasonable time and you have a clear reason to act.${
					gap === "communication-or-fit"
						? " Add 10-15 minute check-ins every other day with senior engineers, so they have a safe place to speak up."
						: ""
				}`
			: false;

		const heads: string[] = [];
		if (onPlan) {
			heads.push(
				exiting
					? "they are on an improvement plan: stop extending it, the plan was never going to fix this"
					: "about 70% of improvement plans fail and mostly drag the problem out, so give this one a hard end date and the written success definition above",
			);
		}
		if (months !== undefined && months >= 6) {
			heads.push(
				`you have waited ${months} months, and Marian's line is not to wait six months to see if things improve`,
			);
		} else if (months !== undefined && months >= 3) {
			heads.push(
				"three more months is the default delay when firing gets delegated, so do not extend the deadline again",
			);
		}
		if (probation === true) heads.push("in probation, doubts mean replace immediately");
		if (probation === false)
			heads.push(
				"past probation you need stronger evidence than a feeling before you decide",
			);
		if (heavy && lifeEvent)
			heads.push("a life event explains a dip, not 60%+ of your time for months");

		const missing: [string, string][] = [];
		if (share === undefined && !toxic)
			missing.push(["time_share_pct", "60%+ of your week flips this to lean fire"]);
		if (gap === undefined && !toxic && !heavy)
			missing.push([
				"gap",
				"communication or fit gaps and technical gaps need different plans",
			]);

		const nextLine =
			verdict === "fire" || verdict === "lean-fire"
				? next(
						"get_one_on_one_playbook",
						{ situation: "underperformance" },
						"for the conversation itself, then tell the team the same day.",
					)
				: next(
						"plan_performance_review",
						{ goals_status: "none" },
						"to turn the written success definition into a six-month contract and monthly check-ins.",
					);

		return {
			report: sections([
				headline,
				table,
				exitSteps,
				successDef,
				heads.length ? `Heads-up: ${heads.join("; ")}.` : false,
				"Where this sits: in Marian's experience about 70% of improvement plans fail and 80% of underperformance is communication and culture. That is experience from coaching leaders, not a study. Employment law and HR process are not covered, so check them before you act.",
				askUser(missing),
				nextLine,
			]),
			data: { verdict },
		};
	},
};
