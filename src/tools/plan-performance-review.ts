/**
 * plan_performance_review: which of the 11 keys to apply to this review, with flags.
 *
 * Source: /blog/11-keys-to-mastering-performance-reviews/ (mc-web
 * src/content/blog/11-keys-to-mastering-performance-reviews.mdx). Frameworks and numbers used:
 * the 11 tips plus the bonus tip, a written contract of 1-2 objectives for the next six months,
 * five goals the person lists themselves, monthly check-ins inside 1:1s, Gallup's 20%, and the
 * Mews framework scaling from 40 to 200+ developers (the post's own case). Which keys a given
 * situation needs is picked by the rules below, which only select and order the post's tips.
 */

import { z } from "zod";
import { askUser, FREE, next, postPath, sections, type ToolModule } from "./shared";

const SLUG = "11-keys-to-mastering-performance-reviews";
const GOALS = ["none", "set-by-manager", "set-by-person"] as const;
const CADENCE = ["none", "ad-hoc", "monthly"] as const;

interface Key {
	n: number | "bonus";
	title: string;
	line: string;
}

const KEYS: Record<string, Key> = {
	contract: {
		n: 1,
		title: "Skip the monster framework",
		line: "Write a simple contract: 1-2 objectives the person will finish in the next six months. Don't wait for HR. progression.fyi has open-source frameworks to copy.",
	},
	guide: {
		n: 2,
		title: "Guide the goal-setting",
		line: "Give them a list of areas to explore (technical skills, leadership, communication) so a first-timer is not left in the dark.",
	},
	own: {
		n: 3,
		title: "Let them own the goals",
		line: "Pull, don't push: ask for their five things for the next six months, then give them space to propose. Goals you dictate are goals they won't care about.",
	},
	outcomes: {
		n: 4,
		title: "Turn goals into outcomes",
		line: "Define success by impact. Attending a conference is not the outcome, sharing the summary and learnings with the team is.",
	},
	checkins: {
		n: 5,
		title: "Monthly check-ins",
		line: "Add a mini progress check to your existing 1:1s every month. Six months of silence sets people up to fail.",
	},
	fairness: {
		n: 6,
		title: "Fairness: persistent outcomes",
		line: "Demand persistent outcomes: documented, shared in a knowledge session, automated into the process. A surface win that sounds promising but doesn't last should not score the same.",
	},
	expert: {
		n: 7,
		title: "Bring in an expert",
		line: "On a cross-functional team you can't judge every craft. Invite a domain expert for a short talk or a feedback session.",
	},
	praise: {
		n: 8,
		title: "Praise beyond the roadmap",
		line: "No one needs praise for delivering the roadmap, that is expected. Name running decisions in the first meeting, proposing improvements, resolving conflicts, mentoring new starters.",
	},
	noPerf: {
		n: 9,
		title: "No performance, no review",
		line: "Leave them out of the cycle. If they ask why, ask whether they think they earned one.",
	},
	thanks: {
		n: 10,
		title: "Say thank you",
		line: "Don't just hand over scores. Thank them for loyalty and say you are glad to rely on them. It motivates the next half-year.",
	},
	upward: {
		n: 11,
		title: "Inform upper management",
		line: "Send your manager the cycle summary: mutual satisfaction, progress, level transitions, proposed salary changes, loyalty and future potential. Strengths of your best people go on that list.",
	},
	growth: {
		n: "bonus",
		title: "Growth, not just levels",
		line: "A level raise every half-year is unrealistic. Show that the framework builds expertise, with salary following performance.",
	},
};

export const planPerformanceReview: ToolModule = {
	service: {
		id: "plan_performance_review",
		title: "Plan a performance review that works",
		description:
			"Picks the 4 to 6 of 11 performance-review practices that fit your situation: whether goals exist and who set them, whether the person is new to reviews, whether outcomes and monthly check-ins are in place, cross-functional teams, upward reporting, promotion expectations. Flags what to fix first and says when the answer is no review at all. It plans the process and does not rate a person. Computed from your inputs, no model call.",
		tags: ["performance-review", "management", "career-framework", "one-on-one"],
		examples: [
			"How do I run a performance review for one of my engineers?",
			"My team has no written goals and I do reviews in six weeks. Where do I start?",
			"Should I give a review to someone who is underperforming?",
		],
		question: "How do I run this performance review?",
		summary:
			"Picks the 4-6 keys (cadence, goals, outcomes, praise) that fit your situation, with flags; says when the answer is no review",
		kind: "judgment",
		price: FREE,
		fulfilment: "immediate",
		sourcePath: postPath(SLUG),
		inputSchema: {
			goals_status: z
				.enum(GOALS)
				.describe(
					"State of the person's goals. none: nothing written. set-by-manager: you wrote them. set-by-person: they proposed them.",
				),
			person_is_performing: z
				.boolean()
				.optional()
				.describe(
					"Is the person actually performing? false means there was no performance to review. Default true.",
				),
			person_new_to_reviews: z
				.boolean()
				.optional()
				.describe("Is this their first time setting goals for a review?"),
			outcomes_defined: z
				.boolean()
				.optional()
				.describe("Does each goal name the outcome that proves it, not just the activity?"),
			check_in_cadence: z
				.enum(CADENCE)
				.optional()
				.describe(
					"How often you check goal progress: none, ad-hoc, or monthly inside your 1:1s.",
				),
			cross_functional_team: z
				.boolean()
				.optional()
				.describe(
					"Does the team include crafts you did not come from (backend, frontend, QA, data)?",
				),
			will_report_to_manager: z
				.boolean()
				.optional()
				.describe("Will you send your own manager a summary of the cycle?"),
			promotion_expected: z
				.boolean()
				.optional()
				.describe("Does the person expect a level or salary raise out of this review?"),
		},
	},

	handler: (a) => {
		const goals = a.goals_status as (typeof GOALS)[number];
		const performing = (a.person_is_performing as boolean | undefined) ?? true;
		const newToReviews = a.person_new_to_reviews as boolean | undefined;
		const outcomes = a.outcomes_defined as boolean | undefined;
		const cadence = a.check_in_cadence as (typeof CADENCE)[number] | undefined;
		const cross = a.cross_functional_team as boolean | undefined;
		const upward = a.will_report_to_manager as boolean | undefined;
		const promo = a.promotion_expected as boolean | undefined;

		if (!performing) {
			return {
				report: sections([
					"No review. Leave this person out of the cycle: no performance, no review. This is key 9 of 11, and the other ten are for people who performed.",
					'If they ask why, say: "Why do you ask me to review your performance if there was no performance?" Then ask whether they think they deserve one or find value in discussing their work. That is a wake-up call, which beats giving them another 3-6 months of chances with no real improvement.',
					promo
						? "Heads-up: they expect a raise out of this. Tell them the answer before the cycle opens, not in it."
						: false,
					next(
						"decide_fire_fix_or_invest",
						{ toxic: false },
						"to decide what happens after the no-review conversation (add time_share_pct and gap).",
					),
				]),
				data: { review: false },
			};
		}

		const order: string[] = [];
		if (goals === "none") order.push("contract");
		if (goals !== "set-by-person") order.push("own");
		if (newToReviews || goals === "none") order.push("guide");
		if (outcomes === false) order.push("outcomes");
		if (cadence !== "monthly") order.push("checkins");
		order.push("praise", "thanks");
		if (goals !== "none") order.push("fairness");
		if (upward) order.push("upward");
		if (cross) order.push("expert");
		if (promo) order.push("growth");
		if (order.length < 4) order.push("fairness");
		const picked = [...new Set(order)].slice(0, 6);
		const left = Object.keys(KEYS).filter((k) => !picked.includes(k));

		const flags: string[] = [];
		if (goals === "none") {
			flags.push(
				"There are no goals, so there is nothing to review. Gallup found only 20% of employees strongly agree they discussed the steps to reach their goals with their manager in the past six months, and a manager who can't remember the goals has no right to judge them",
			);
		}
		if (goals === "set-by-manager")
			flags.push("goals you dictated mean the person has lost ownership of their growth");
		if (cadence === "none") flags.push("no check-ins at all");
		if (promo)
			flags.push(
				"a level raise every half-year is unrealistic, so say that before the review",
			);

		const missing: [string, string][] = [];
		if (cadence === undefined)
			missing.push(["check_in_cadence", "monthly check-ins are the cheapest fix"]);
		if (outcomes === undefined)
			missing.push(["outcomes_defined", "activity goals need rewriting as outcomes"]);

		const list = picked
			.map(
				(k, i) =>
					`${i + 1}. ${KEYS[k].n === "bonus" ? "Bonus key" : `Key ${KEYS[k].n}`}, ${KEYS[k].title}: ${KEYS[k].line}`,
			)
			.join("\n");

		return {
			report: sections([
				`Apply ${picked.length} of the 11 keys. Order matters: set-up keys first, review-meeting keys after.`,
				list,
				flags.length ? `Heads-up: ${flags.join("; ")}.` : false,
				left.length
					? `Skipped for your situation: ${left.map((k) => `${KEYS[k].n === "bonus" ? "the bonus key" : `key ${KEYS[k].n}`} (${KEYS[k].title.toLowerCase()})`).join(", ")}. Re-run with different inputs if that changes.`
					: false,
				"Where this sits: Marian ran this lightweight framework at Mews, from 40 to over 200 developers. Salary bands and level definitions are not covered here.",
				"The decision stays with you as the manager. HR and employment law come first, and this is not legal advice.",
				askUser(missing),
				next(
					"get_one_on_one_playbook",
					{ situation: "better-one-on-ones" },
					"to fit the monthly goal check into the 1:1s you already run.",
				),
			]),
			data: { review: true, keys: picked.map((k) => KEYS[k].n) },
		};
	},
};
