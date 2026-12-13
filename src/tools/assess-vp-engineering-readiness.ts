/**
 * assess_vp_engineering_readiness: the three gaps, and the five conversations before yes.
 *
 * Sources: /blog/engineering-manager-to-vp-of-engineering/ (the three gaps and the self-test) and
 * /blog/engineering-director-to-vp-engineering/ (the five conversations in order, who should not
 * take the role, the three final questions) in mc-web src/content/blog/. Numbers used: 44 directors
 * who brought Marian this decision, roughly seven in ten took the role, about three in four of those
 * were still in the seat a year later (his count, no control group, all had a mentor), the 240,000
 * to 280,000 CZK a month read for a standard Czech company going into 2027 (his read, not a
 * survey). The scoring (gaps closed of 3, conversations done of 5) counts the posts' own checks.
 */

import { z } from "zod";
import { askUser, bool, FREE, next, postPath, sections, type ToolModule } from "./shared";

const SLUG_EM = "engineering-manager-to-vp-of-engineering";
const SLUG_DIR = "engineering-director-to-vp-engineering";
const COMP = ["not-discussed", "discussed-last", "discussed-first"] as const;

export const assessVpEngineeringReadiness: ToolModule = {
	service: {
		id: "assess_vp_engineering_readiness",
		title: "Am I ready for VP of Engineering?",
		description:
			"Scores Marian's three EM-to-VPE gaps (argue for the department, propose direction, mine feedback) from three yes/no questions, and, if you hold an offer, the five conversations to finish before saying yes (strategy, your own KPIs, resources, an explicit mandate, compensation last). Returns a verdict (not yet, close, ready, or do not say yes yet), what to do next, and a sanity line on who should not take the seat. Computed from your inputs, no model call.",
		tags: ["career", "vp-engineering", "director", "decision"],
		examples: [
			"Am I ready to become a VP of Engineering?",
			"I'm an engineering director with a VPE offer. What should I negotiate before I accept?",
			"Why do strong engineering managers get stuck below VP?",
		],
		question: "Am I ready for VP Engineering?",
		summary:
			"Scores the three EM-to-VPE gaps and the five pre-yes conversations into a verdict with the next move",
		kind: "judgment",
		price: FREE,
		fulfilment: "immediate",
		sourcePath: postPath(SLUG_EM),
		inputSchema: {
			argued_position_costing_my_team: z
				.boolean()
				.optional()
				.describe(
					"In your last cross-team forum, did you argue a position that cost your own team something and helped the department?",
				),
			brought_proposal_not_on_roadmap: z
				.boolean()
				.optional()
				.describe(
					"Did you bring something to leadership that was not already on the agenda or roadmap?",
				),
			acted_on_feedback_visibly: z
				.boolean()
				.optional()
				.describe(
					"Did you act on your last piece of hard feedback in a way other people could see?",
				),
			offer_in_hand: z
				.boolean()
				.optional()
				.describe("Do you hold a VP of Engineering offer right now?"),
			strategy_understood: z
				.boolean()
				.optional()
				.describe(
					"Have you sat with the board and your direct manager and understood next year's strategy end to end?",
				),
			own_kpis_agreed: z
				.boolean()
				.optional()
				.describe(
					"Did you propose your own KPIs and definition of success, and get them agreed?",
				),
			resources_agreed: z
				.boolean()
				.optional()
				.describe(
					"Are the resources those KPIs need (people, tooling, finance, licences) agreed in advance?",
				),
			mandate_said_out_loud: z
				.boolean()
				.optional()
				.describe(
					"Was your mandate stated explicitly: your territory, org structure, processes, communication?",
				),
			compensation: z
				.enum(COMP)
				.optional()
				.describe(
					"When compensation was or will be discussed: not-discussed, discussed-last, or discussed-first.",
				),
			leader_worth_following: z
				.boolean()
				.optional()
				.describe("Would you take the CEO's or CTO's side in a hard quarter?"),
			mission_attractive: z
				.boolean()
				.optional()
				.describe(
					"Is the mission attractive enough to spend your credibility on in rooms that push back?",
				),
		},
	},

	handler: (a) => {
		const gapAnswers = [
			bool(a.argued_position_costing_my_team),
			bool(a.brought_proposal_not_on_roadmap),
			bool(a.acted_on_feedback_visibly),
		];
		const gapsGiven = gapAnswers.filter((v) => v !== undefined).length;
		const gapsClosed = gapAnswers.filter((v) => v === true).length;

		const offer = bool(a.offer_in_hand) ?? false;
		const comp = a.compensation as (typeof COMP)[number] | undefined;
		const first4 = [
			bool(a.strategy_understood),
			bool(a.own_kpis_agreed),
			bool(a.resources_agreed),
			bool(a.mandate_said_out_loud),
		];
		const convDone = first4.filter((v) => v === true).length;
		const convGiven = first4.filter((v) => v !== undefined).length;
		const compOk = comp === "discussed-last" && convDone === 4;
		const leader = bool(a.leader_worth_following);
		const mission = bool(a.mission_attractive);

		const mandateMissing = bool(a.mandate_said_out_loud) === false;
		const stalled = bool(a.resources_agreed) === false || mandateMissing;

		const GAP_NAMES = [
			"argue for the department, even against your old team",
			"bring a proposal the roadmap misses",
			"change one behaviour visibly after hard feedback",
		];
		const openGaps = GAP_NAMES.filter((_, i) => gapAnswers[i] === false);

		let verdict: string;
		let key: string;
		if (
			offer &&
			(mandateMissing || comp === "discussed-first" || (convDone < 4 && convGiven > 0))
		) {
			key = "not-yet";
			verdict = mandateMissing
				? "Do not say yes yet. Without an explicit mandate, other people interfere for historical reasons and you cannot execute. One director took a VP role on a handshake, no mandate, and was laid off."
				: `Do not say yes yet. ${convDone} of the 4 conversations before compensation are done, and once you say yes you have nothing left to trade.`;
		} else if (offer && compOk && leader !== false && mission !== false) {
			key = "ready";
			verdict =
				"Ready to say yes: the four conversations are done and compensation came last. Check the three final questions below one more time.";
		} else if (!offer && gapsGiven === 3) {
			key = gapsClosed === 3 ? "ready" : gapsClosed === 0 ? "not-yet" : "close";
			verdict =
				gapsClosed === 3
					? "Ready to behave like a VP: all three gaps closed. Companies promote the person who already behaves one level up, so the title is a lagging indicator."
					: gapsClosed === 0
						? "Strong EM, not yet VP. Three noes means the great-EM habits (fight for your team, flawless delivery, thick skin) are what cap you. Close one gap this quarter, in meetings you already attend."
						: `Close. ${gapsClosed} of 3 gaps closed. Fix ${openGaps.length === 1 ? "this one" : "these"} before anyone writes the email about you.`;
		} else {
			key = "incomplete";
			verdict =
				"Not enough to score. Answer the three gap questions, or say offer_in_hand and answer the conversations.";
		}

		const gapLines =
			gapsGiven > 0 && openGaps.length
				? `Open gaps: ${openGaps.join("; ")}.${gapsClosed === 0 && gapsGiven === 3 ? " Three noes three meetings in a row means the email about you is probably already drafted." : ""}`
				: false;

		const convLine = offer
			? `Conversations: ${convDone} of 4 before compensation. Order: strategy, your KPIs, resources, mandate, then compensation last.${comp === "discussed-first" ? " You discussed compensation first: reopen it after the other four, because scope should price the package." : ""}${stalled ? " Stalling on resources and mandate is itself the answer." : ""}`
			: false;

		const sits = offer
			? "Where this sits: of 44 directors who brought Marian this decision, roughly 7 in 10 took the role and about 3 in 4 of those were still in the seat a year later. His count, no control group, and all had a mentor. Going into 2027 he reads a VP of Engineering at a standard Czech company at 240,000 to 280,000 CZK a month plus bonus or options, his own read and not a survey."
			: false;

		const selfTest =
			"Self-test after your next exec meeting: did I argue a position that cost my team something; did I bring anything that was not already on the agenda or roadmap; what did I do with my last piece of hard feedback, and who saw me do it.";

		const should =
			"Who should decline: the VP seat is not for teddy-bear types. Answer with real situations: the last time you took headcount from a team that needed it, how many days between deciding and telling them; the last person you should have let go, how many months between knowing and acting. The question is whether the delays are getting shorter.";

		const missing: [string, string][] = [];
		if (gapsGiven < 3 && !offer)
			missing.push(["the three gap questions", "they are the whole score without an offer"]);
		if (offer && convGiven < 4)
			missing.push([
				"strategy_understood, own_kpis_agreed, resources_agreed, mandate_said_out_loud",
				"an unanswered conversation counts as not done",
			]);
		if (offer && comp === undefined) missing.push(["compensation", "it must come last"]);

		const tail = offer
			? next(
					"calculate_engineering_manager_value",
					{ level: "director" },
					"to price the offer against your skill scores before the compensation conversation.",
				)
			: next(
					"assess_vp_engineering_readiness",
					null,
					"again after your next exec meeting with the three gap answers filled in, or with offer_in_hand and the conversations if an offer arrives.",
				);

		return {
			report: sections([
				verdict,
				gapLines,
				convLine,
				offer && (leader === undefined || mission === undefined)
					? "Final questions to settle: is the leader worth following, is the mission attractive enough to spend your credibility on, will you get the resources and the mandate. Most people answer the first two quickly and stall on the third."
					: false,
				sits,
				offer ? should : key === "ready" ? false : selfTest,
				askUser(missing),
				`Not covered: your company's board dynamics, and compensation markets outside Czechia. The five conversations in full: https://www.marian.coach${postPath(SLUG_DIR)}`,
				tail,
			]),
			data: { verdict: key, gaps_closed: gapsClosed, conversations_done: convDone },
		};
	},
};
