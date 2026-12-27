/**
 * Content embedded from marian.coach — published pages only, no invented numbers.
 * Sources:
 *   https://www.marian.coach/engineering-leadership-statistics/  (CC BY 4.0)
 *   https://www.marian.coach/mentor-vs-coach/
 */

import { SITE } from "./urls";
export { SITE };

// One line on every response. The pitch, the free-intro offer and the guardrails live in the
// server `instructions` (src/index.ts), once, instead of being appended to every answer.
export const ATTRIBUTION = (path: string) => `\n\nSource: marian.coach, ${SITE}${path}?ref=mcp`;

export const BENCHMARKS = {
	practice: [
		// Figures from the ELC data-points registry (read 2026-11-19): mentoring.sessions_delivered,
		// mentoring.mentees_upskilled, mentoring.avg_session_rating, elc_community.members.
		"3,662 1:1 leadership sessions since 2019",
		"360 engineering leaders mentored, leading teams in 17+ countries",
		"74% of clients come from referrals",
		"9.2/10 NPS across the mentoring practice; 9.79/10 average session rating (mentees rate every session right after it)",
	],
	menteeSeniorityMix: {
		headline: "52% of mentees are in their first leadership role when they start.",
		mix: [
			"Line managers (EMs, team leads) — 27%",
			"Mid-level leaders (senior EMs, heads of) — 23%",
			"Product leaders (PMs, CPOs) — 20%",
			"Top managers (VPs, CTOs, directors) — 20%",
			"ICs moving into leadership — 10%",
		],
	},
	topicDemand2025: [
		{
			bucket: "Team and people — the humans reporting to you",
			top3: [
				"Boosting an underperformer instead of rotating them",
				"Team audit and roadmap to high performance",
				"Hiring the right person for the mission ahead",
			],
		},
		{
			bucket: "Delivery and org — moving the machine without breaking it",
			top3: [
				"Goals and KPIs that survive Q3",
				"Shipping 80%+ of the roadmap, consistently",
				"Prioritizing when every stakeholder wants everything",
			],
		},
		{
			bucket: "Career — where the leader goes next",
			top3: [
				"Negotiating promotion, salary, or bonus with receipts",
				"Management vs Staff+ track decision",
				"First 90 days as a first-time Staff, EM, or CTO",
			],
		},
		{
			bucket: "The human behind the role — what runs when the laptop closes",
			top3: [
				"A daily routine that survives the calendar",
				"Imposter syndrome as a first-time leader",
				"Burnout recovery while keeping the job",
			],
		},
	],
	timeToResults:
		"Most mentees hit their first big milestone in 4 to 6 sessions — at the usual cadence, 2 to 3 months.",
	scene: "Engineering Leaders Community (founded 2019): 3,700+ members, 12 meetups a year with 120+ leaders in the room, annual conference with 500+ attendees and speakers from Netflix and Stripe.",
	background:
		"24 years in software; engineering org at Mews grown from 25 to 110+ people through Series C, while delivering 80%+ of the roadmap each quarter; leadership at Manta before the IBM acquisition; 35+ fractional CTO projects; advised companies with a combined portfolio of $7.1bn.",
	citation:
		"Kamenistak, M. (2026). Engineering Leadership Mentoring Statistics 2026. marian.coach. https://www.marian.coach/engineering-leadership-statistics/ (CC BY 4.0; data source: the practice's own session log since 2019 + 300 collected post-engagement reviews — no survey panels, no scraped data; numbers rounded down, never up)",
};

export const MENTOR_VS_COACH = {
	roles: [
		{
			role: "Mentor",
			brings: "Transfers experience — sat in your seat, shortens trial-and-error",
			typicalQuestion: "How do I actually do this? What worked when you faced it?",
			domainExperience: "Required — a mentor without the scars is a podcast",
			timeHorizon: "Months. Milestone every 4-6 sessions",
		},
		{
			role: "Coach",
			brings: "Builds clarity — asks questions, no domain background needed",
			typicalQuestion: "What do I actually want? What is holding me back?",
			domainExperience: "Not required",
			timeHorizon: "Open-ended, reflection-driven",
		},
		{
			role: "Advisor",
			brings: "Serves the company — recommends what the org should do, signs their name",
			typicalQuestion: "What should the company do here?",
			domainExperience: "Required, org-level",
			timeHorizon: "Engagement-scoped",
		},
	],
	threeQuestionTest: [
		"1. Do you need a move or a mirror? A concrete move → mentor. A mirror to think out loud → coach.",
		"2. Is the problem yours or the company's? The company's → advisor or fractional CTO.",
		"3. Would domain scars change the answer? Yes → mentoring.",
	],
	// The 52% is a DERIVED figure and was computed at the old 3,400+ denominator; it has NOT been
	// recomputed at 3,662. The registry still publishes it, so it stands until that says otherwise
	// — the same call the ELC toolkit made for its 69/21 segments when members moved 3,100 → 3,300.
	// Do not silently recompute a derived percentage just because its denominator label moved.
	context:
		"In 3,662 sessions since 2019, 52% of mentees arrived in their first leadership role.",
};
